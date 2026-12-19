/**
 * DealDesk Context Engine - Custom UI Resolver
 * Bridges Forge Custom UI (React) with backend services, Teamwork Graph, and Rovo Actions.
 */

import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { extractDealTerms, parsePolicyTable } from '../utils/parser.js';
import { calculateDealScorecard, simulateCounterOffer } from '../services/riskScoringEngine.js';
import { getCustomerGraphContext } from '../services/teamworkGraphService.js';
import { seedJudgeDemoEnvironment, isDemoSeeded, SAMPLE_PRECEDENTS } from '../services/demoSeedService.js';
import { postDecisionHandler, getIssueAuditTrail } from '../actions/postDecision.js';
import { fetchLivePolicies } from '../actions/fetchPolicy.js';

const ResolverClass = typeof Resolver === 'function'
  ? Resolver
  : (typeof Resolver?.default === 'function'
      ? Resolver.default
      : (typeof Resolver?.default?.default === 'function'
          ? Resolver.default.default
          : (Resolver?.Resolver || Resolver)));
const resolver = new ResolverClass();

/**
 * Resolver: getDealScorecard
 * Gathers complete context for the current Jira issue view:
 * 1. Current deal terms from ticket
 * 2. Confluence policy guardrails
 * 3. Teamwork Graph precedent (past deals & incidents)
 * 4. Deterministic Compliance Score & Margin Impact
 */
resolver.define('getDealScorecard', async (req) => {
  const issueKey = req.payload?.issueKey || req.context?.extension?.issue?.key || 'CLSD-6';
  let issueData = null;
  let dealTerms = null;

  try {
    if (issueKey && /^[A-Z][A-Z0-9]+-\d+$/.test(issueKey)) {
      const issueRes = await api.asUser().requestJira(
        route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,assignee,priority,reporter,created,issuetype,project`
      );
      if (issueRes.status === 200) {
        issueData = await issueRes.json();
        dealTerms = extractDealTerms(issueData);
      }
    }
  } catch (err) {
    console.info('Using fallback issue parsing for scorecard:', err.message);
  }

  // Fallback to high-fidelity sample terms if empty sandbox or simulated view
  if (!dealTerms) {
    dealTerms = {
      customerName: SAMPLE_PRECEDENTS.customerName,
      requestedDiscount: SAMPLE_PRECEDENTS.currentDeal.requestedDiscount,
      paymentTerms: SAMPLE_PRECEDENTS.currentDeal.paymentTerms,
      dealTier: SAMPLE_PRECEDENTS.currentDeal.dealTier,
      annualContractValue: SAMPLE_PRECEDENTS.currentDeal.annualContractValue,
      customSla: SAMPLE_PRECEDENTS.currentDeal.requestedSla,
      requesterName: null,
      requesterAccountId: null,
      createdAt: null,
      statusName: null
    };
  }

  // Fetch Confluence policy, Teamwork Graph context, and KVS demo state in parallel
  const graphOptions = {
    cloudId: req.context?.cloudId || null,
    accountId: req.context?.accountId || issueData?.fields?.assignee?.accountId || issueData?.fields?.reporter?.accountId || null,
    issueId: issueData?.id || null,
    projectId: issueData?.fields?.project?.id || null,
    policyDomain: dealTerms.policyDomain
  };

  const [policySettled, graphSettled, seededSettled, auditSettled] = await Promise.allSettled([
    fetchLivePolicies({ domain: dealTerms.policyDomain }),
    getCustomerGraphContext(dealTerms.customerName, issueKey, graphOptions),
    isDemoSeeded(),
    getIssueAuditTrail(issueKey)
  ]);

  const policyMeta = policySettled.status === 'fulfilled'
    ? policySettled.value
    : { policies: parsePolicyTable(null), pageTitle: 'FY26 Global Deal Desk & Pricing Guardrails', pageUrl: null, source: 'BASELINE_POLICY_MATRIX' };

  const policies = policyMeta.policies;
  const matchedPolicy = policies.find(p => p.tier.toLowerCase() === dealTerms.dealTier.toLowerCase()) || policies[0];
  const activePolicy = {
    ...matchedPolicy,
    _confluencePageTitle: policyMeta.pageTitle,
    _confluencePageUrl: policyMeta.pageUrl,
    _policySource: policyMeta.source
  };

  const graphContext = graphSettled.status === 'fulfilled'
    ? graphSettled.value
    : {
        customerName: dealTerms.customerName,
        graphSource: 'DEMO_PRECEDENTS_ENGINE',
        historicalDeals: SAMPLE_PRECEDENTS.historicalDeals,
        linkedIncidents: SAMPLE_PRECEDENTS.linkedIncidents,
        linkedPolicies: [],
        accountOwner: SAMPLE_PRECEDENTS.accountOwner
      };

  const demoSeeded = seededSettled.status === 'fulfilled' ? seededSettled.value : false;
  const auditTrail = auditSettled.status === 'fulfilled' ? auditSettled.value : [];

  // Calculate deterministic scorecard with explainable breakdown, routing & financial delta
  const scorecard = calculateDealScorecard({
    requestedDiscount: dealTerms.requestedDiscount,
    paymentTerms: dealTerms.paymentTerms,
    customSla: dealTerms.customSla,
    policyRule: activePolicy,
    linkedIncidents: graphContext.linkedIncidents,
    historicalDeals: graphContext.historicalDeals,
    annualContractValue: dealTerms.annualContractValue
  });

  return {
    issueKey,
    dealTerms,
    policyRule: activePolicy,
    confluencePolicyUrl: policyMeta.pageUrl || graphContext.linkedPolicies?.[0]?.url || null,
    allPolicies: policies,
    graphContext,
    scorecard,
    auditTrail,
    demoSeeded,
    loadedAt: new Date().toISOString()
  };
});

/**
 * Resolver: simulateCounterOffer
 * Recalculates risk score, breakdown, routing & financial impact in real time
 */
resolver.define('simulateCounterOffer', async (req) => {
  const {
    discount,
    terms,
    policyTier,
    policyDomain,
    acv,
    openIncidentsCount,
    customSla,
    historicalDeals,
    baselineDiscount,
    baselineTerms
  } = req.payload || {};
  const { policies } = await fetchLivePolicies({ domain: policyDomain || 'Deal Desk' });
  const activePolicy = policies.find(p => p.tier.toLowerCase() === (policyTier || 'enterprise').toLowerCase()) || policies[0];

  const simulated = simulateCounterOffer(discount, terms, activePolicy, acv || 250000, openIncidentsCount || 0, {
    customSla,
    historicalDeals,
    baselineDiscount,
    baselineTerms
  });
  return {
    success: true,
    simulated
  };
});

/**
 * Resolver: getAuditTrail
 * Returns persisted KVS decision provenance entries for the current ticket
 */
resolver.define('getAuditTrail', async (req) => {
  const issueKey = req.payload?.issueKey || req.context?.extension?.issue?.key || 'CLSD-6';
  const trail = await getIssueAuditTrail(issueKey);
  return { success: true, issueKey, auditTrail: trail };
});

/**
 * Resolver: seedDemoData
 * 1-Click Judge Seeder trigger from UI banner
 */
resolver.define('seedDemoData', async (req) => {
  try {
    const seedResult = await seedJudgeDemoEnvironment();
    return {
      success: true,
      result: seedResult
    };
  } catch (err) {
    return {
      success: false,
      error: err.message
    };
  }
});

/**
 * Resolver: postCounterOfferDecision
 * Approves deal with counter-offer and logs audit table to Jira issue
 */
resolver.define('postCounterOfferDecision', async (req) => {
  const {
    issueKey,
    discount,
    terms,
    rationale,
    policyTier,
    policyDomain,
    acv,
    openIncidentsCount,
    provenance,
    applyWorkflowActions = true,
    approverHint
  } = req.payload || {};
  const targetIssueKey = (issueKey && issueKey !== 'DEAL-105')
    ? issueKey
    : (req.context?.extension?.issue?.key || 'CLSD-6');

  const { policies } = await fetchLivePolicies({ domain: policyDomain || 'Deal Desk' });
  const activePolicy = policies.find(p => p.tier.toLowerCase() === (policyTier || 'enterprise').toLowerCase()) || policies[0];
  const simulated = simulateCounterOffer(discount, terms, activePolicy, acv || 250000, openIncidentsCount || 0);

  const result = await postDecisionHandler({
    inputs: {
      issueKey: targetIssueKey,
      riskLevel: simulated.riskLevel,
      actorAccountId: req.context?.accountId || null,
      approverHint,
      applyWorkflowActions,
      allowTerminalTransitions: false, // Explicit trust boundary: engine recommends and records; humans approve
      rationaleMarkdown: rationale || `Approved counter-offer with ${discount}% discount and ${terms} terms following DealDesk Context Engine analysis (${simulated.score}/100, ${simulated.riskLevel} RISK).`,
      provenance: {
        ...(provenance || {}),
        source: provenance?.source || 'DealDesk What-If Simulator',
        decisionTerms: `${discount}% Discount, ${terms} (${simulated.score}/100)`,
        approvalRoute: provenance?.approvalRoute || simulated.approvalRouting?.routeSummary
      }
    }
  });

  return result;
});

export const uiResolver = resolver.getDefinitions();
