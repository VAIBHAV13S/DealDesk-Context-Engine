/**
 * DealDesk Context Engine - Proactive Forge Event Trigger (`avi:jira:created:issue`)
 * Automatically triages incoming deal & procurement requests before a human opens the ticket:
 * scores against live Confluence policy, labels risk tier, routes workflow, and posts an internal scorecard note.
 */

import api, { route } from '@forge/api';
import { extractDealTerms, extractAdfPlainText } from '../utils/parser.js';
import { fetchLivePolicies } from '../actions/fetchPolicy.js';
import { getCustomerGraphContext } from '../services/teamworkGraphService.js';
import { calculateDealScorecard } from '../services/riskScoringEngine.js';
import { postDecisionHandler } from '../actions/postDecision.js';

/**
 * Checks whether a newly created Jira issue represents a policy-governed deal or procurement approval.
 */
export function isPolicyApprovalIssue(fields = {}) {
  const summary = String(fields.summary || '');
  const desc = extractAdfPlainText(fields.description);
  const text = `${summary} ${desc}`.toLowerCase();
  if (!text.trim()) return false;
  return /\b(deal\s*request|discount|renewal|contract|net-\d+|acv|arr|sla|vendor|procurement|supplier|purchase\s*order|saas\s*renewal|spend\s*exception)\b/i.test(text);
}

export async function autoTriageHandler(event) {
  const issueKey = event?.issue?.key;
  if (!issueKey || !/^[A-Z][A-Z0-9]+-\d+$/.test(issueKey)) {
    return { skipped: true, reason: 'Invalid or missing issue key' };
  }

  let issueData = event.issue;
  try {
    const res = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,assignee,reporter,created,project`
    );
    if (res?.status === 200) {
      issueData = await res.json();
    }
  } catch (err) {
    console.warn(`Auto-triage fetch note for ${issueKey}:`, err.message);
  }

  if (!isPolicyApprovalIssue(issueData?.fields)) {
    console.info(`Auto-triage skipped non-policy issue: ${issueKey}`);
    return { skipped: true, issueKey, reason: 'Not a policy/deal request' };
  }

  const dealTerms = extractDealTerms(issueData);
  const policyMeta = await fetchLivePolicies({ domain: dealTerms.policyDomain, asApp: true });
  const matchedPolicy = policyMeta.policies.find(p => p.tier.toLowerCase() === dealTerms.dealTier.toLowerCase()) || policyMeta.policies[0];

  const graphContext = await getCustomerGraphContext(dealTerms.customerName, issueKey, {
    asApp: true,
    policyPageId: policyMeta.pageId,
    projectId: issueData?.fields?.project?.id || null
  });

  const scorecard = calculateDealScorecard({
    requestedDiscount: dealTerms.requestedDiscount,
    paymentTerms: dealTerms.paymentTerms,
    customSla: dealTerms.customSla,
    policyRule: matchedPolicy,
    linkedIncidents: graphContext.linkedIncidents,
    historicalDeals: graphContext.historicalDeals,
    annualContractValue: dealTerms.annualContractValue
  });

  const rationale = [
    `Automated Pre-Triage (${dealTerms.policyDomain} · ${dealTerms.dealTier} Tier):`,
    `• Customer / Vendor: ${dealTerms.customerName}`,
    `• Requested Terms: ${dealTerms.requestedDiscount}% concession, ${dealTerms.paymentTerms}, $${dealTerms.annualContractValue.toLocaleString('en-US')} ACV`,
    `• Policy Compliance Score: ${scorecard.score}/100 (${scorecard.riskBadge}) — ${scorecard.formulaSummary}`,
    `• Escalation Route: ${scorecard.approvalRouting?.routeSummary || scorecard.approvalTier}`,
    `• Recommended Counter-Offer: ${scorecard.counterOffer.recommendedDiscount}% with ${scorecard.counterOffer.recommendedTerms} (Score ${scorecard.counterOffer.simulatedScore}/100)`
  ].join('\n');

  const precedentsConsidered = [
    ...(graphContext.historicalDeals || []).map(d => `${d.key} (${d.discount ?? '?'}%)`),
    ...(graphContext.linkedIncidents || []).map(i => `${i.key} (${i.status})`)
  ];

  const pastApprover = graphContext.historicalDeals?.find(d => d.approver)?.approver || graphContext.accountOwner;

  const result = await postDecisionHandler({
    inputs: {
      issueKey,
      riskLevel: scorecard.riskLevel,
      actorAccountId: issueData?.fields?.reporter?.accountId || null,
      actorName: 'DealDesk Auto-Triage Trigger',
      approverHint: pastApprover,
      preferAppAuth: true,
      applyWorkflowActions: true,
      assignApprover: false, // keep initial triage non-intrusive on assignee until human submits counter-offer
      rationaleMarkdown: rationale,
      provenance: {
        source: 'Automated Issue Trigger (avi:jira:created:issue)',
        requesterName: dealTerms.requesterName || 'Jira Requester',
        policyTitle: policyMeta.pageTitle,
        precedentsConsidered,
        recommendationSummary: `Auto-triaged ${scorecard.riskLevel} RISK (${scorecard.score}/100) → ${scorecard.approvalRouting?.primaryApprover}`,
        approvalRoute: scorecard.approvalRouting?.routeSummary,
        decisionTerms: `Auto-Triage: ${dealTerms.requestedDiscount}%, ${dealTerms.paymentTerms} (${scorecard.score}/100)`
      }
    }
  });

  console.log(`Auto-triage completed for ${issueKey}:`, JSON.stringify({ score: scorecard.score, risk: scorecard.riskLevel, commentId: result?.commentId }));
  return result;
}
