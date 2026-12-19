import assert from 'node:assert/strict';
import { extractDealTerms, extractAdfPlainText, parsePolicyTable } from '../src/utils/parser.js';
import { calculateDealScorecard, simulateCounterOffer, computeApprovalRouting, calculateFinancialComparison, computeTermsPenalty } from '../src/services/riskScoringEngine.js';
import { summarizeGraphPrecedent } from '../src/actions/queryGraph.js';
import { buildAtlassianAris, extractTwgMatches, buildRelationshipGraph } from '../src/services/teamworkGraphService.js';
import { PROCUREMENT_POLICY_HTML } from '../src/services/demoSeedService.js';
import { isPolicyApprovalIssue, hasExistingTriage } from '../src/triggers/autoTriage.js';
import { selectTargetTransition, TERMINAL_TRANSITION_RE } from '../src/actions/postDecision.js';

console.log('--- TEST 1: Policy Parser (Defaults & Live Confluence HTML) ---');
const policies = parsePolicyTable(null);
assert.equal(policies.length, 3);
assert.equal(policies[0].tier, 'Enterprise');
assert.equal(policies[0].cfoEscalationDiscount, policies[0].maxDirectorCapDiscount);

const sampleHtml = `
<table>
  <tr data-table-row-id="hdr"><th data-colwidth="120">Tier</th><th>ACV</th><th>Auto</th><th>Director</th><th>Terms</th><th>SLA</th></tr>
  <tr data-table-row-id="ent"><td><p><strong>Enterprise</strong></p></td><td><p>$200k+</p></td><td><p>&le; 15%</p></td><td><p>≤ 20%</p></td><td><p>Net-30</p></td><td><p>99.9%</p></td></tr>
</table>`;
const parsedHtml = parsePolicyTable(sampleHtml);
assert.equal(parsedHtml[0].maxAutoApprovalDiscount, 15);
assert.equal(parsedHtml[0].maxDirectorCapDiscount, 20);
assert.equal(parsedHtml[0].cfoEscalationDiscount, 20);
console.log('Parsed Enterprise policy verified:', parsedHtml[0]);

console.log('\n--- TEST 2: Multi-Scenario Deal Terms Extractor ---');
// Scenario A: Standard High-Risk Enterprise (CLSD-6)
const mockHigh = {
  fields: {
    summary: 'Deal Request: Acme Global Corp - Cloud Enterprise 3-Year Renewal (28% Discount, Net-90)',
    description: 'Customer requests 28% discount and Net-90 terms on $250k ACV enterprise contract with 99.99% uptime.',
    reporter: { displayName: 'Alex Rivera', accountId: 'acc-123' },
    status: { name: 'Open' }
  }
};
const termsHigh = extractDealTerms(mockHigh);
assert.equal(termsHigh.customerName, 'Acme Global Corp');
assert.equal(termsHigh.requestedDiscount, 28);
assert.equal(termsHigh.paymentTerms, 'Net-90');
assert.equal(termsHigh.dealTier, 'Enterprise');
assert.equal(termsHigh.annualContractValue, 250000);
assert.equal(termsHigh.requesterName, 'Alex Rivera');

// Scenario B: Label-first discount + ADF description + $1.5M ACV
const mockAdfLow = {
  fields: {
    summary: 'BetaCorp Inc - Annual Renewal',
    description: {
      type: 'doc',
      version: 1,
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Requested Discount: 12%, Payment terms: Net-30 on ' },
            { type: 'text', text: '$1.5M ACV' }
          ]
        }
      ]
    }
  }
};
assert.ok(extractAdfPlainText(mockAdfLow.fields.description).includes('12%'));
const termsLow = extractDealTerms(mockAdfLow);
assert.equal(termsLow.customerName, 'BetaCorp Inc');
assert.equal(termsLow.requestedDiscount, 12);
assert.equal(termsLow.paymentTerms, 'Net-30');
assert.equal(termsLow.dealTier, 'Enterprise');
assert.equal(termsLow.annualContractValue, 1500000);

// Scenario C: Mid-Market with Net-45
const mockMid = {
  fields: {
    summary: 'Renewal for Globex LLC (Discount: 14%, Net-45, $120k ARR)',
    description: ''
  }
};
const termsMid = extractDealTerms(mockMid);
assert.equal(termsMid.customerName, 'Globex LLC');
assert.equal(termsMid.requestedDiscount, 14);
assert.equal(termsMid.paymentTerms, 'Net-45');
assert.equal(termsMid.dealTier, 'Mid-Market');
assert.equal(termsMid.annualContractValue, 120000);
console.log('Multi-scenario extraction verified (High / ADF Low / Mid-Market).');

console.log('\n--- TEST 3: Deterministic Scorecard & Counter-Offer Consistency ---');
const scorecard = calculateDealScorecard({
  requestedDiscount: termsHigh.requestedDiscount,
  paymentTerms: termsHigh.paymentTerms,
  policyRule: policies[0],
  linkedIncidents: [{ key: 'OPS-1', status: 'Resolved' }],
  annualContractValue: termsHigh.annualContractValue
});
assert.equal(scorecard.score, 46);
assert.equal(scorecard.riskLevel, 'HIGH');
assert.equal(scorecard.metrics.netGrossMarginPct, 69.4);

// Counter-offer consistency check: calculateDealScorecard vs simulateCounterOffer
const simDirector = simulateCounterOffer(
  scorecard.counterOffer.recommendedDiscount,
  scorecard.counterOffer.recommendedTerms,
  policies[0],
  termsHigh.annualContractValue
);
assert.equal(scorecard.counterOffer.simulatedScore, simDirector.score);
assert.equal(scorecard.counterOffer.simulatedRisk, simDirector.riskLevel);
assert.equal(simDirector.score, 88);
assert.equal(simDirector.riskLevel, 'MEDIUM');

// Fast-track option check (15% / Net-30)
const simFastTrack = simulateCounterOffer(
  scorecard.counterOffer.fastTrackDiscount,
  scorecard.counterOffer.fastTrackTerms,
  policies[0],
  termsHigh.annualContractValue
);
assert.equal(simFastTrack.score, 100);
assert.equal(simFastTrack.riskLevel, 'LOW');

// Open-incident propagation check
const simWithOpenIncident = simulateCounterOffer(15, 'Net-30', policies[0], 250000, 1);
assert.equal(simWithOpenIncident.score, 88);
console.log('Scorecard & simulator consistency verified.');

console.log('\n--- TEST 4: Dynamic QueryGraph Precedent Calculation ---');
const betaStats = summarizeGraphPrecedent(
  {
    historicalDeals: [
      { key: 'DEAL-201', discount: 10, terms: 'Net-30', approver: 'Nina Patel' },
      { key: 'DEAL-202', discount: 14, terms: 'Net-30', approver: 'Nina Patel' }
    ],
    linkedIncidents: []
  },
  'BetaCorp Inc',
  12
);
assert.equal(betaStats.averageHistoricalDiscount, '12%');
assert.equal(betaStats.maxApprovedPrecedent, '14%');
assert.ok(betaStats.precedentVarianceAnalysis.includes('below BetaCorp Inc'));

const acmeStats = summarizeGraphPrecedent(
  {
    historicalDeals: [
      { key: 'DEAL-104', discount: 18, terms: 'Net-45', approver: 'David Vance' },
      { key: 'DEAL-82', discount: 15, terms: 'Net-30', approver: 'Sarah Jenkins' }
    ],
    linkedIncidents: []
  },
  'Acme Global Corp',
  28
);
assert.equal(acmeStats.averageHistoricalDiscount, '16.5%');
assert.equal(acmeStats.maxApprovedPrecedent, '18%');
assert.ok(acmeStats.precedentVarianceAnalysis.includes('+10% deviation'));
console.log('Dynamic precedent stats verified.');

console.log('\n--- TEST 5: Multi-Scenario Scoring & Teamwork Graph ARI Helpers ---');
const lowRiskScorecard = calculateDealScorecard({
  requestedDiscount: termsLow.requestedDiscount,
  paymentTerms: termsLow.paymentTerms,
  policyRule: policies[0],
  linkedIncidents: [],
  annualContractValue: termsLow.annualContractValue
});
assert.equal(lowRiskScorecard.score, 100);
assert.equal(lowRiskScorecard.riskLevel, 'LOW');

const midMarketScorecard = calculateDealScorecard({
  requestedDiscount: termsMid.requestedDiscount,
  paymentTerms: termsMid.paymentTerms,
  policyRule: policies[1],
  linkedIncidents: [],
  annualContractValue: termsMid.annualContractValue
});
assert.equal(midMarketScorecard.score, 85);
assert.equal(midMarketScorecard.riskLevel, 'MEDIUM');

const aris = buildAtlassianAris({
  cloudId: 'site-123',
  issueId: '66400',
  projectId: '10001',
  accountId: 'user-999',
  pageId: '7777'
});
assert.equal(aris.issueAri, 'ari:cloud:jira:site-123:issue/66400');
assert.equal(aris.spaceAri, 'ari:cloud:jira:site-123:project/10001');
assert.equal(aris.userAri, 'ari:cloud:identity::user/user-999');
assert.equal(aris.pageAri, 'ari:cloud:confluence:site-123:page/7777');

const twgNodes = [
  { id: 'ari:cloud:jira:site-123:issue/66400', key: 'CLSD-6', summary: 'Deal Request: Acme Global Corp - 28% Discount', status: { name: 'Open' } },
  { id: 'ari:cloud:jira:site-123:issue/66350', key: 'DEAL-104', summary: 'Acme Global Corp - FY25 Renewal (18% discount, Net-45)', webUrl: 'https://example.atlassian.net/browse/DEAL-104', status: { name: 'Approved' }, assignee: { name: 'David Vance' } },
  { id: 'ari:cloud:jira:site-123:issue/66310', key: 'OPS-4421', summary: 'P1 Outage - Acme EU Latency Incident', status: { name: 'Resolved' } },
  { id: 'ari:cloud:jira:site-123:issue/66200', key: 'DEAL-99', summary: 'Unrelated BetaCorp Renewal (10% discount)', status: { name: 'Closed' } }
];
const twgMatches = extractTwgMatches(twgNodes, 'Acme Global Corp', '66400');
assert.equal(twgMatches.historicalDeals.length, 1);
assert.equal(twgMatches.historicalDeals[0].key, 'DEAL-104');
assert.equal(twgMatches.historicalDeals[0].discount, 18);
assert.equal(twgMatches.historicalDeals[0].terms, 'Net-45');
assert.equal(twgMatches.historicalDeals[0].webUrl, 'https://example.atlassian.net/browse/DEAL-104');
assert.equal(twgMatches.linkedIncidents.length, 1);
assert.equal(twgMatches.linkedIncidents[0].key, 'OPS-4421');
console.log('Multi-scenario scoring & TWG ARI helpers verified.');

console.log('\n--- TEST 6: Stage 3 Explainability, Routing, Financial Impact & Relationship Graph ---');
const acmeHistory = [
  { key: 'DEAL-104', discount: 18, terms: 'Net-45', approver: 'David Vance (Director of Finance)' },
  { key: 'DEAL-82', discount: 15, terms: 'Net-30', approver: 'Sarah Jenkins (VP Enterprise Sales)' }
];
const fullScorecard = calculateDealScorecard({
  requestedDiscount: 28,
  paymentTerms: 'Net-90',
  customSla: '99.99% Uptime SLA',
  policyRule: policies[0],
  linkedIncidents: [{ key: 'OPS-4421', status: 'Resolved', severity: 'Critical' }],
  historicalDeals: acmeHistory,
  annualContractValue: 250000
});
assert.equal(fullScorecard.penalties.discountPenalty, 32.5);
assert.equal(fullScorecard.penalties.termsPenalty, 22);
assert.equal(fullScorecard.penalties.incidentsPenalty, 0);
assert.equal(fullScorecard.riskBreakdown.length, 4);
assert.ok(fullScorecard.riskBreakdown.find(b => b.id === 'precedent').detail.includes('+10% above 18%'));
assert.ok(fullScorecard.formulaSummary.includes('= 46/100'));

assert.equal(fullScorecard.approvalRouting.fastTrackEligible, false);
assert.equal(fullScorecard.approvalRouting.primaryApprover, 'CFO & VP Finance');
assert.ok(fullScorecard.approvalRouting.routeSummary.includes('Treasury & VP Legal'));
assert.ok(fullScorecard.approvalRouting.routeSummary.includes('VP Engineering'));

const fastRoute = computeApprovalRouting({
  requestedDiscount: 12,
  paymentTerms: 'Net-30',
  customSla: 'Standard 99.9% SLA',
  policyRule: policies[0]
});
assert.equal(fastRoute.fastTrackEligible, true);
assert.equal(fastRoute.primaryApprover, 'RevOps Auto-Approve');

const fin = calculateFinancialComparison({
  requestedDiscount: 28,
  counterDiscount: 20,
  requestedTerms: 'Net-90',
  counterTerms: 'Net-30',
  annualContractValue: 250000
});
assert.equal(fin.listPrice, 347222);
assert.equal(fin.delta.annualRevenueSaved, 27778);
assert.equal(fin.delta.cashFlowDaysAccelerated, 60);
assert.ok(fin.delta.marginPctGain > 3.0);

const relGraph = buildRelationshipGraph({
  customerName: 'Acme Global Corp',
  currentIssueKey: 'CLSD-6',
  historicalDeals: acmeHistory,
  linkedIncidents: [{ key: 'OPS-4421', status: 'Resolved', severity: 'Critical' }],
  linkedPolicies: [{ id: '123', title: 'FY26 Guardrails', space: 'Finance' }],
  policyContributors: [{ name: 'Alex Morgan', accountId: 'u-1' }]
});
assert.ok(relGraph.nodes.some(n => n.type === 'customer'));
assert.ok(relGraph.nodes.some(n => n.type === 'historical_deal' && n.label === 'DEAL-104'));
assert.ok(relGraph.nodes.some(n => n.type === 'approver'));
assert.ok(relGraph.nodes.some(n => n.type === 'policy'));
assert.ok(relGraph.nodes.some(n => n.type === 'contributor'));
assert.ok(relGraph.nodes.some(n => n.type === 'incident'));
assert.ok(relGraph.edges.some(e => e.relation === 'APPROVED_BY'));
assert.ok(relGraph.edges.some(e => e.relation === 'GOVERNED_BY'));
console.log('Stage 3 explainability, routing, financial math & relationship graph verified.');

console.log('\n--- TEST 7: Proactive Trigger, Workflow Transitions, Live Policy Terms & Procurement Template ---');
assert.equal(isPolicyApprovalIssue({ summary: 'Deal Request: Acme Corp - 28% Discount, Net-90' }), true);
assert.equal(isPolicyApprovalIssue({ summary: 'Vendor Procurement Request: Datadog SaaS Renewal (18% uplift, Net-45, $120k)' }), true);
assert.equal(isPolicyApprovalIssue({ summary: 'Acme renewal — 18% discount, Net-45' }), true);
assert.equal(isPolicyApprovalIssue({ summary: 'Fix CSS alignment on login button' }), false);
assert.equal(isPolicyApprovalIssue({ summary: 'Add contract tests for billing webhook' }), false);
assert.equal(isPolicyApprovalIssue({ summary: 'Fix SLA monitoring alert threshold' }), false);
assert.equal(isPolicyApprovalIssue({ summary: 'Update vendor SDK dependency to v4.2' }), false);
assert.equal(isPolicyApprovalIssue({ summary: 'Renew SSL certificate before Friday' }), false);

// Idempotency guard tests
assert.equal(hasExistingTriage([], []), false);
assert.equal(hasExistingTriage(['bug', 'dealdesk-high-risk'], []), true);
assert.equal(hasExistingTriage(['dealdesk-low-risk'], []), true);
assert.equal(hasExistingTriage([], [{ id: '84947', riskLevel: 'HIGH' }]), true);

const procTerms = extractDealTerms({
  fields: {
    summary: 'Vendor Procurement Request: Snowflake - Cloud Infrastructure Renewal (15% variance, Net-45)',
    description: 'Annual spend $220k for EU cluster'
  }
});
assert.equal(procTerms.policyDomain, 'Procurement');
assert.equal(procTerms.dealTier, 'Cloud Infrastructure');
assert.equal(procTerms.requestedDiscount, 15);
assert.equal(procTerms.paymentTerms, 'Net-45');

const procPolicies = parsePolicyTable(PROCUREMENT_POLICY_HTML);
assert.equal(procPolicies.length, 3);
assert.equal(procPolicies[0].tier, 'Cloud Infrastructure');
assert.equal(procPolicies[0].standardPaymentTerms, 'Net-45');

// Live policy standard payment terms respected in scoring
assert.equal(computeTermsPenalty('Net-45', 'Net-45'), 0);
assert.equal(computeTermsPenalty('Net-45', 'Net-30'), 5);
const liveProcScorecard = calculateDealScorecard({
  requestedDiscount: 15,
  paymentTerms: 'Net-45',
  policyRule: procPolicies[0],
  annualContractValue: 220000
});
assert.equal(liveProcScorecard.penalties.termsPenalty, 0);
assert.equal(liveProcScorecard.riskLevel, 'MEDIUM'); // 15% > 10% auto-cap, <= 18% director cap

const transitions = [
  { id: '11', name: 'In Progress', to: { name: 'In Progress' } },
  { id: '21', name: 'Escalate to Finance', to: { name: 'Escalated' } },
  { id: '31', name: 'Approve Request', to: { name: 'Done' } }
];
assert.equal(selectTargetTransition(transitions, 'HIGH', 'Open').id, '21');
assert.equal(selectTargetTransition(transitions, 'LOW', 'Open').id, '31');
assert.equal(selectTargetTransition(transitions, 'HIGH', 'Escalated'), null);

// Trust boundary assertions: trigger/agent paths (allowTerminal: false) NEVER pick Approve/Done/Resolved/Close/Complete
const triggerLowChoice = selectTargetTransition(transitions, 'LOW', 'Open', { allowTerminal: false });
assert.equal(triggerLowChoice.id, '11');
assert.equal(TERMINAL_TRANSITION_RE.test(triggerLowChoice.name), false);
assert.equal(TERMINAL_TRANSITION_RE.test(triggerLowChoice.to.name), false);

const reviewTransitions = [
  { id: '41', name: 'Move to Ready for approval', to: { name: 'Ready for approval' } },
  { id: '42', name: 'Approve', to: { name: 'Approved' } },
  { id: '43', name: 'Close', to: { name: 'Closed' } }
];
assert.equal(selectTargetTransition(reviewTransitions, 'LOW', 'Open', { allowTerminal: false }).id, '41');

const terminalOnly = [
  { id: '51', name: 'Approve', to: { name: 'Approved' } },
  { id: '52', name: 'Resolve', to: { name: 'Resolved' } },
  { id: '53', name: 'Mark Done', to: { name: 'Done' } },
  { id: '54', name: 'Close Issue', to: { name: 'Closed' } },
  { id: '55', name: 'Complete', to: { name: 'Completed' } }
];
assert.equal(selectTargetTransition(terminalOnly, 'LOW', 'Open', { allowTerminal: false }), null);
assert.equal(selectTargetTransition(terminalOnly, 'MEDIUM', 'Open', { allowTerminal: false }), null);
assert.equal(selectTargetTransition(terminalOnly, 'HIGH', 'Open', { allowTerminal: false }), null);
console.log('Proactive trigger filter, idempotency, trust boundary, workflow transitions, live policy terms & procurement template verified.');

console.log('\n✅ All Stage 3 backend logic & assertion tests passed successfully!');
