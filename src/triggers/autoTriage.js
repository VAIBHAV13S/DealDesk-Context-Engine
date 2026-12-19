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
import { postDecisionHandler, getIssueAuditTrail } from '../actions/postDecision.js';

const STRONG_SUMMARY_PREFIX_RE = /^\s*(deal\s*request|vendor\s*procurement\s*request|procurement\s*request|supplier\s*purchase\s*order|pricing\s*exception|discount\s*approval)\b/i;

/**
 * Checks whether a newly created Jira issue represents a policy-governed deal or procurement approval.
 * Requires either an explicit approval summary prefix OR at least two distinct commercial signals
 * so unrelated tickets mentioning "SLA", "contract tests", or "vendor SDK" are never triaged.
 */
export function isPolicyApprovalIssue(fields = {}) {
  const summary = String(fields.summary || '');
  const desc = extractAdfPlainText(fields.description);
  const text = `${summary} ${desc}`.trim();
  if (!text) return false;

  if (STRONG_SUMMARY_PREFIX_RE.test(summary)) {
    return true;
  }

  let signals = 0;
  if (
    /\b\d{1,2}(?:\.\d+)?\s*%\s*(?:discount|off|concession|reduction|variance|uplift|overrun)\b/i.test(text) ||
    /\b(?:discount|concession|rebate|variance|uplift)\s*[:=\-]?\s*\d{1,2}(?:\.\d+)?\s*%/i.test(text)
  ) {
    signals++;
  }
  if (/\bnet[- ]?(?:15|30|45|60|90|120)\b/i.test(text)) {
    signals++;
  }
  if (
    /\$\s?\d{1,3}(?:,\d{3})*(?:\.\d+)?\s*[kKmM]?\b/.test(text) ||
    /\b\d+(?:\.\d+)?\s*[kKmM]\s*(?:acv|arr|spend)\b/i.test(text) ||
    /\b\d{4,}\s*(?:usd|acv|arr)\b/i.test(text)
  ) {
    signals++;
  }
  if (/\b(?:deal\s*desk|approval\s*request|pricing\s*exception|procurement\s*approval|purchase\s*order|contract\s*renewal|vendor\s*renewal|saas\s*renewal|annual\s*spend|custom\s*sla)\b/i.test(text)) {
    signals++;
  }

  return signals >= 2;
}

/**
 * Checks whether an issue has already been triaged by DealDesk (idempotency guard for Forge retries).
 */
export function hasExistingTriage(labels = [], auditTrail = []) {
  const hasRiskLabel = Array.isArray(labels) && labels.some(l => /^dealdesk-(?:low|medium|high)-risk$/i.test(l));
  const hasTriageAudit = Array.isArray(auditTrail) && auditTrail.length > 0;
  return hasRiskLabel || hasTriageAudit;
}

export async function autoTriageHandler(event) {
  const issueKey = event?.issue?.key;
  if (!issueKey || !/^[A-Z][A-Z0-9]+-\d+$/.test(issueKey)) {
    return { skipped: true, reason: 'Invalid or missing issue key' };
  }

  let issueData = event.issue;
  try {
    const res = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,status,assignee,reporter,created,project,labels`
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

  // Idempotency guard: prevent duplicate triage comments on Forge event retries
  const existingTrail = await getIssueAuditTrail(issueKey);
  if (hasExistingTriage(issueData?.fields?.labels, existingTrail)) {
    console.info(`Auto-triage skipped (already triaged): ${issueKey}`);
    return { skipped: true, issueKey, reason: 'Already triaged' };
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
      allowTerminalTransitions: false, // Trust boundary: triggers never approve, resolve, or close tickets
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
