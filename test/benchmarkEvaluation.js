/**
 * DealDesk Context Engine - 20-Case Deterministic Evaluation & Benchmark Suite
 * Measures domain/tier extraction, scoring consistency, expected approver routing accuracy,
 * trigger filter precision, and sub-millisecond evaluation latency.
 */

import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { extractDealTerms, parsePolicyTable } from '../src/utils/parser.js';
import { calculateDealScorecard } from '../src/services/riskScoringEngine.js';
import { SAMPLE_POLICY_HTML, PROCUREMENT_POLICY_HTML } from '../src/services/demoSeedService.js';
import { isPolicyApprovalIssue } from '../src/triggers/autoTriage.js';

const dealPolicies = parsePolicyTable(SAMPLE_POLICY_HTML);
const procPolicies = parsePolicyTable(PROCUREMENT_POLICY_HTML);

const BENCHMARK_CASES = [
  // --- Enterprise Deal Desk (8 cases) ---
  {
    id: 'BENCH-01',
    category: 'Enterprise Deal',
    issue: { fields: { summary: 'Deal Request: Acme Global Corp - 3-Year Renewal (28% Discount, Net-90)', description: '$250k ACV, 99.99% uptime SLA' } },
    incidents: [{ key: 'OPS-4421', status: 'Resolved' }],
    history: [{ discount: 18 }, { discount: 15 }],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Enterprise', expectedRisk: 'HIGH', expectedPrimaryRoute: 'CFO & VP Finance'
  },
  {
    id: 'BENCH-02',
    category: 'Enterprise Deal',
    issue: { fields: { summary: 'Deal Request: Globex Corporation - Enterprise Expansion (12% Discount, Net-30)', description: '$240k ACV, standard 99.9% SLA' } },
    incidents: [], history: [{ discount: 15 }],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Enterprise', expectedRisk: 'LOW', expectedPrimaryRoute: 'RevOps Auto-Approve'
  },
  {
    id: 'BENCH-03',
    category: 'Enterprise Deal',
    issue: { fields: { summary: 'Deal Request: Stark Industries - Multi-Region Renewal (18% Discount, Net-30)', description: '$420k ACV' } },
    incidents: [], history: [{ discount: 18 }],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Enterprise', expectedRisk: 'MEDIUM', expectedPrimaryRoute: 'VP / Sales Director'
  },
  {
    id: 'BENCH-04',
    category: 'Enterprise Deal',
    issue: { fields: { summary: 'Deal Request: Wayne Enterprises - Renewal (14% Discount, Net-60)', description: '$310,000 ARR' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Enterprise', expectedRisk: 'LOW', expectedPrimaryRoute: 'Treasury & VP Legal'
  },
  {
    id: 'BENCH-05',
    category: 'Enterprise Deal',
    issue: { fields: { summary: 'Deal Request: Umbrella Corp - Global Platform ($1.2M ACV, 24% Discount, Net-45)', description: 'Enterprise deployment' } },
    incidents: [], history: [{ discount: 20 }],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Enterprise', expectedRisk: 'HIGH', expectedPrimaryRoute: 'CFO & VP Finance'
  },
  {
    id: 'BENCH-06',
    category: 'Enterprise Deal',
    issue: { fields: { summary: 'Deal Request: Massive Dynamic - Renewal (15% Discount, Net-30)', description: '$210k ACV with 99.99% SLA' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Enterprise', expectedRisk: 'LOW', expectedPrimaryRoute: 'VP Engineering'
  },
  {
    id: 'BENCH-07',
    category: 'Enterprise Deal',
    issue: { fields: { summary: 'Deal Request: Cyberdyne Systems - Renewal (15% Discount, Net-30)', description: '$260k ACV, 2 open P1 outages' } },
    incidents: [{ key: 'OPS-91', status: 'Open' }, { key: 'OPS-92', status: 'In Progress' }],
    history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Enterprise', expectedRisk: 'MEDIUM', expectedPrimaryRoute: 'RevOps Auto-Approve'
  },
  {
    id: 'BENCH-08',
    category: 'Enterprise Deal',
    issue: { fields: { summary: 'Deal Request: Hooli Cloud - Renewal (10% Discount, Net-120)', description: '$205k ACV' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Enterprise', expectedRisk: 'HIGH', expectedPrimaryRoute: 'Treasury & VP Legal'
  },

  // --- Mid-Market & SMB Deals (6 cases) ---
  {
    id: 'BENCH-09',
    category: 'Mid-Market Deal',
    issue: { fields: { summary: 'Deal Request: Initech Labs - Cloud Renewal (14% Discount, Net-45)', description: '$120k ACV' } },
    incidents: [], history: [{ discount: 10 }],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Mid-Market', expectedRisk: 'MEDIUM', expectedPrimaryRoute: 'VP / Sales Director'
  },
  {
    id: 'BENCH-10',
    category: 'Mid-Market Deal',
    issue: { fields: { summary: 'Deal Request: Soylent Digital - Expansion (8% Discount, Net-30)', description: '$95k ACV' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Mid-Market', expectedRisk: 'LOW', expectedPrimaryRoute: 'RevOps Auto-Approve'
  },
  {
    id: 'BENCH-11',
    category: 'Mid-Market Deal',
    issue: { fields: { summary: 'Deal Request: Wonka Analytics - Renewal (22% Discount, Net-60)', description: '$150k ACV' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'Mid-Market', expectedRisk: 'HIGH', expectedPrimaryRoute: 'CFO & VP Finance'
  },
  {
    id: 'BENCH-12',
    category: 'SMB Deal',
    issue: { fields: { summary: 'Deal Request: Pied Piper - Annual Plan (5% Discount, Net-30)', description: '$28k ACV' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'SMB', expectedRisk: 'LOW', expectedPrimaryRoute: 'RevOps Auto-Approve'
  },
  {
    id: 'BENCH-13',
    category: 'SMB Deal',
    issue: { fields: { summary: 'Deal Request: Dunder Mifflin - SMB Subscription (9% Discount, Net-30)', description: '$36,000 ACV' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'SMB', expectedRisk: 'MEDIUM', expectedPrimaryRoute: 'VP / Sales Director'
  },
  {
    id: 'BENCH-14',
    category: 'SMB Deal',
    issue: { fields: { summary: 'Deal Request: Bluth Homes - SMB Contract (18% Discount, Net-90)', description: '$24k ACV' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Deal Desk', expectedTier: 'SMB', expectedRisk: 'HIGH', expectedPrimaryRoute: 'CFO & VP Finance'
  },

  // --- Procurement & Vendor Approvals (4 cases) ---
  {
    id: 'BENCH-15',
    category: 'Procurement',
    issue: { fields: { summary: 'Vendor Procurement Request: Snowflake - Cloud Infrastructure Renewal (15% variance, Net-45)', description: '$220k annual spend' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Procurement', expectedTier: 'Cloud Infrastructure', expectedRisk: 'MEDIUM', expectedPrimaryRoute: 'VP / Procurement Director'
  },
  {
    id: 'BENCH-16',
    category: 'Procurement',
    issue: { fields: { summary: 'Vendor Procurement Request: Datadog - SaaS Software Renewal (8% uplift, Net-30)', description: '$95k annual spend' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Procurement', expectedTier: 'SaaS Software', expectedRisk: 'LOW', expectedPrimaryRoute: 'RevOps Auto-Approve'
  },
  {
    id: 'BENCH-17',
    category: 'Procurement',
    issue: { fields: { summary: 'Supplier Purchase Order: Acme Advisory - Consulting Services (22% variance, Net-90)', description: '$40k spend' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Procurement', expectedTier: 'Consulting Services', expectedRisk: 'HIGH', expectedPrimaryRoute: 'CFO & VP Procurement'
  },
  {
    id: 'BENCH-18',
    category: 'Procurement',
    issue: { fields: { summary: 'Vendor Procurement Request: AWS EU - Cloud Infrastructure (10% variance, Net-45)', description: '$350k annual spend' } },
    incidents: [], history: [],
    expectedTrigger: true, expectedDomain: 'Procurement', expectedTier: 'Cloud Infrastructure', expectedRisk: 'LOW', expectedPrimaryRoute: 'RevOps Auto-Approve'
  },

  // --- Realistic Non-Policy Control Issues (8 harder false-positive traps — must be skipped) ---
  {
    id: 'BENCH-19',
    category: 'Non-Policy Control',
    issue: { fields: { summary: 'Fix CSS alignment on mobile sidebar navigation', description: 'Button padding off by 4px' } },
    expectedTrigger: false
  },
  {
    id: 'BENCH-20',
    category: 'Non-Policy Control',
    issue: { fields: { summary: 'Provision staging PostgreSQL read replica', description: 'Add monitoring alert for disk usage' } },
    expectedTrigger: false
  },
  {
    id: 'BENCH-21',
    category: 'Non-Policy Control',
    issue: { fields: { summary: 'Add contract tests for billing webhook endpoint', description: 'Verify payload schema stays backwards-compatible' } },
    expectedTrigger: false
  },
  {
    id: 'BENCH-22',
    category: 'Non-Policy Control',
    issue: { fields: { summary: 'Investigate SLA monitoring alert breach on EU API', description: 'P95 latency spiked above SLA threshold for 2 minutes' } },
    expectedTrigger: false
  },
  {
    id: 'BENCH-23',
    category: 'Non-Policy Control',
    issue: { fields: { summary: 'Update third-party vendor SDK dependency to v4.2', description: 'Patch CVE warning reported by Dependabot' } },
    expectedTrigger: false
  },
  {
    id: 'BENCH-24',
    category: 'Non-Policy Control',
    issue: { fields: { summary: 'Renew TLS/SSL certificate before Friday', description: 'Automated cert renewal failed on ingress controller' } },
    expectedTrigger: false
  },
  {
    id: 'BENCH-25',
    category: 'Non-Policy Control',
    issue: { fields: { summary: 'ARR chart displays 15% rounding bug in dashboard', description: 'Frontend formatting issue only' } },
    expectedTrigger: false
  },
  {
    id: 'BENCH-26',
    category: 'Non-Policy Control',
    issue: { fields: { summary: 'Update FAQ copy for 10% referral discount program', description: 'Marketing docs tweak' } },
    expectedTrigger: false
  }
];

const latenciesMs = [];
let triggerCorrect = 0;
let domainTierCorrect = 0;
let riskCorrect = 0;
let routeCorrect = 0;
let policyCases = 0;

const tTotalStart = performance.now();
for (const tc of BENCHMARK_CASES) {
  const t0 = performance.now();
  const shouldTrigger = isPolicyApprovalIssue(tc.issue.fields);
  if (shouldTrigger === tc.expectedTrigger) triggerCorrect++;
  assert.equal(shouldTrigger, tc.expectedTrigger, `${tc.id} trigger mismatch`);

  if (tc.expectedTrigger) {
    policyCases++;
    const terms = extractDealTerms(tc.issue);
    const activeTable = terms.policyDomain === 'Procurement' ? procPolicies : dealPolicies;
    const rule = activeTable.find(p => p.tier.toLowerCase() === terms.dealTier.toLowerCase()) || activeTable[0];

    const scorecard = calculateDealScorecard({
      requestedDiscount: terms.requestedDiscount,
      paymentTerms: terms.paymentTerms,
      customSla: terms.customSla,
      policyRule: rule,
      linkedIncidents: tc.incidents,
      historicalDeals: tc.history,
      annualContractValue: terms.annualContractValue
    });

    if (terms.policyDomain === tc.expectedDomain && terms.dealTier === tc.expectedTier) domainTierCorrect++;
    if (scorecard.riskLevel === tc.expectedRisk) riskCorrect++;
    if (scorecard.approvalRouting.primaryApprover === tc.expectedPrimaryRoute) routeCorrect++;

    assert.equal(terms.policyDomain, tc.expectedDomain, `${tc.id} domain mismatch`);
    assert.equal(terms.dealTier, tc.expectedTier, `${tc.id} tier mismatch`);
    assert.equal(scorecard.riskLevel, tc.expectedRisk, `${tc.id} risk mismatch`);
    assert.equal(scorecard.approvalRouting.primaryApprover, tc.expectedPrimaryRoute, `${tc.id} route mismatch`);
  }

  latenciesMs.push(performance.now() - t0);
}
const totalMs = performance.now() - tTotalStart;

const sortedLatencies = [...latenciesMs].sort((a, b) => a - b);
const avgMs = latenciesMs.reduce((s, v) => s + v, 0) / latenciesMs.length;
const p95Ms = sortedLatencies[Math.min(sortedLatencies.length - 1, Math.floor(sortedLatencies.length * 0.95))];

console.log(`=== DealDesk Context Engine: ${BENCHMARK_CASES.length}-Case Author Sanity Benchmark ===`);
console.log(`Total cases evaluated:    ${BENCHMARK_CASES.length} (${policyCases} policy tickets + ${BENCHMARK_CASES.length - policyCases} negative controls)`);
console.log(`Trigger filter precision: ${triggerCorrect}/${BENCHMARK_CASES.length} (${((triggerCorrect / BENCHMARK_CASES.length) * 100).toFixed(1)}%)`);
console.log(`Domain & tier extraction: ${domainTierCorrect}/${policyCases} (${((domainTierCorrect / policyCases) * 100).toFixed(1)}%)`);
console.log(`Risk classification:      ${riskCorrect}/${policyCases} (${((riskCorrect / policyCases) * 100).toFixed(1)}%)`);
console.log(`Primary routing match:    ${routeCorrect}/${policyCases} (${((routeCorrect / policyCases) * 100).toFixed(1)}%)`);
console.log(`(Local Node 22 sanity timing: ${totalMs.toFixed(2)} ms total, ${avgMs.toFixed(3)} ms avg)`);
