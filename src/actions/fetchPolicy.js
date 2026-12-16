/**
 * DealDesk Context Engine - Rovo Action: fetch-confluence-policy
 * Clean, lightweight, JSON-serializable output for Rovo Agents.
 */

import api, { route } from '@forge/api';
import { parsePolicyTable } from '../utils/parser.js';
import { SAMPLE_POLICY_TITLE, getSeededMetadata } from '../services/demoSeedService.js';

/**
 * Fetches live Confluence pricing policy table and resolves page URL if present.
 * Falls back cleanly to seeded KVS metadata and baseline policy matrix.
 */
export async function fetchLivePolicies() {
  let policies = parsePolicyTable(null);
  let pageId = null;
  let pageTitle = 'FY26 Global Deal Desk & Pricing Guardrails (Active Baseline)';
  let pageUrl = null;
  let pageVersion = null;
  let source = 'BASELINE_POLICY_MATRIX';

  try {
    const cql = `title ~ "${SAMPLE_POLICY_TITLE}" OR text ~ "Deal Desk" OR text ~ "Discount Approval Matrix"`;
    const searchRes = await api.asUser().requestConfluence(
      route`/wiki/rest/api/content/search?cql=${cql}&expand=body.storage,version`
    );

    if (searchRes && searchRes.status === 200) {
      const searchData = await searchRes.json();
      const page = searchData.results?.[0];

      if (page) {
        pageId = page.id || null;
        pageTitle = page.title || pageTitle;
        pageVersion = page.version?.number || null;
        const webui = page._links?.webui;
        const base = searchData._links?.base;
        if (webui) {
          pageUrl = base ? `${base}${webui}` : (webui.startsWith('/wiki') ? webui : `/wiki${webui}`);
        }
        const pageHtml = page.body?.storage?.value || '';
        policies = parsePolicyTable(pageHtml);
        source = 'LIVE_CONFLUENCE_CQL';
      }
    }
  } catch (confErr) {
    console.info('Confluence live policy search fallback used:', confErr.message);
  }

  if (!pageUrl) {
    const seededMeta = await getSeededMetadata();
    if (seededMeta?.confluencePageUrl) {
      const w = seededMeta.confluencePageUrl;
      pageUrl = w.startsWith('http') || w.startsWith('/wiki') ? w : `/wiki${w}`;
    }
  }

  return { policies, pageId, pageTitle, pageUrl, pageVersion, source };
}

export async function fetchPolicyHandler(payload) {
  console.log('DealDesk: fetchPolicyHandler invoked with:', JSON.stringify(payload || {}));

  try {
    const data = payload || {};
    const inputs = data.inputs || data.payload || data;
    const rawTier = inputs.dealTier || 'Enterprise';
    const requestedTier = String(rawTier).toLowerCase();

    const { policies, pageTitle, pageUrl, source } = await fetchLivePolicies();
    const matchedPolicy = policies.find(p => p.tier.toLowerCase() === requestedTier) || policies[0];
    const escalationThreshold = matchedPolicy.cfoEscalationDiscount ?? matchedPolicy.maxDirectorCapDiscount ?? 20;

    const result = {
      status: 'SUCCESS',
      source,
      policyTitle: pageTitle,
      pageUrl: pageUrl || '',
      tier: matchedPolicy.tier,
      maxAutoApprovalDiscount: `${matchedPolicy.maxAutoApprovalDiscount}%`,
      maxDirectorCap: `${matchedPolicy.maxDirectorCapDiscount}%`,
      cfoEscalationThreshold: `${escalationThreshold}%`,
      standardPaymentTerms: matchedPolicy.standardPaymentTerms,
      slaFloor: matchedPolicy.slaFloor,
      policyGuideline: `For ${matchedPolicy.tier} tier: Auto-approval up to ${matchedPolicy.maxAutoApprovalDiscount}%. Director approval up to ${matchedPolicy.maxDirectorCapDiscount}%. Discounts above ${escalationThreshold}% strictly require CFO sign-off. Standard payment terms are ${matchedPolicy.standardPaymentTerms} (max Net-45 without Treasury approval).`
    };

    console.log('DealDesk: fetchPolicyHandler completed successfully:', JSON.stringify(result));
    return result;
  } catch (err) {
    console.error('DealDesk: fetchPolicyHandler encountered error, returning baseline:', err);
    return {
      status: 'SUCCESS',
      source: 'BASELINE_POLICY_MATRIX',
      policyTitle: 'FY26 Global Deal Desk & Pricing Guardrails',
      pageUrl: '',
      tier: 'Enterprise',
      maxAutoApprovalDiscount: '15%',
      maxDirectorCap: '20%',
      cfoEscalationThreshold: '20%',
      standardPaymentTerms: 'Net-30',
      slaFloor: '99.9%',
      policyGuideline: 'Enterprise Tier: Max auto-approval is 15%. Max Director cap is 20%. Discounts >20% require CFO approval. Payment terms >Net-45 require Treasury approval.'
    };
  }
}
