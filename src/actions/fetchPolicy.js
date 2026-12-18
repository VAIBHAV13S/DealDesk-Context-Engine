/**
 * DealDesk Context Engine - Rovo Action: fetch-confluence-policy
 * Clean, lightweight, JSON-serializable output for Rovo Agents.
 */

import api, { route } from '@forge/api';
import { parsePolicyTable } from '../utils/parser.js';
import {
  SAMPLE_POLICY_TITLE,
  PROCUREMENT_POLICY_TITLE,
  PROCUREMENT_POLICY_HTML,
  getSeededMetadata
} from '../services/demoSeedService.js';

/**
 * Fetches live Confluence pricing or procurement policy table and resolves page URL if present.
 * Supports both user context (UI/Rovo/MCP) and app context (event triggers).
 */
export async function fetchLivePolicies({ domain = 'Deal Desk', asApp = false } = {}) {
  const isProcurement = String(domain || '').toLowerCase() === 'procurement';
  let policies = parsePolicyTable(isProcurement ? PROCUREMENT_POLICY_HTML : null);
  let pageId = null;
  let pageTitle = isProcurement
    ? `${PROCUREMENT_POLICY_TITLE} (Baseline)`
    : `${SAMPLE_POLICY_TITLE} (Active Baseline)`;
  let pageUrl = null;
  let pageVersion = null;
  let source = 'BASELINE_POLICY_MATRIX';

  const targetTitle = isProcurement ? PROCUREMENT_POLICY_TITLE : SAMPLE_POLICY_TITLE;
  const callConf = async (path) => {
    const res = await (asApp ? api.asApp() : api.asUser()).requestConfluence(path).catch(() => null);
    if ((!res || res.status !== 200) && !asApp) {
      return api.asApp().requestConfluence(path).catch(() => null);
    }
    return res;
  };

  try {
    // 1. Direct v2 lookup by exact title (zero search-index lag after Confluence edits)
    const v2Res = await callConf(
      route`/wiki/api/v2/pages?title=${targetTitle}&status=current&body-format=storage`
    );
    if (v2Res && v2Res.status === 200) {
      const v2Data = await v2Res.json();
      const page = v2Data.results?.[0];
      if (page) {
        pageId = page.id || null;
        pageTitle = page.title || pageTitle;
        pageVersion = page.version?.number || null;
        const webui = page._links?.webui;
        const base = v2Data._links?.base;
        if (webui) {
          pageUrl = base
            ? (webui.startsWith('/wiki') && base.endsWith('/wiki') ? `${base}${webui.slice(5)}` : `${base}${webui}`)
            : (webui.startsWith('/wiki') ? webui : `/wiki${webui}`);
        }
        const pageHtml = page.body?.storage?.value || '';
        policies = parsePolicyTable(pageHtml);
        source = 'LIVE_CONFLUENCE_V2';
      }
    }

    // 2. Fallback to CQL search if exact title was renamed or stored elsewhere
    if (!pageId) {
      const cql = isProcurement
        ? `title ~ "${PROCUREMENT_POLICY_TITLE}" OR text ~ "Procurement Approval" OR text ~ "Vendor Spend"`
        : `title ~ "${SAMPLE_POLICY_TITLE}" OR text ~ "Deal Desk" OR text ~ "Discount Approval Matrix"`;
      const searchRes = await callConf(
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
    }
    if (pageId) {
      console.info('Live policy resolved:', JSON.stringify({ pageTitle, pageVersion, source, topTier: policies[0] }));
    }
  } catch (confErr) {
    console.info('Confluence live policy search fallback used:', confErr.message);
  }

  if (!pageUrl) {
    const seededMeta = await getSeededMetadata();
    const rawUrl = isProcurement ? seededMeta?.procurementPageUrl : seededMeta?.confluencePageUrl;
    if (rawUrl) {
      pageUrl = rawUrl.startsWith('http') || rawUrl.startsWith('/wiki') ? rawUrl : `/wiki${rawUrl}`;
    }
  }

  return { policies, pageId, pageTitle, pageUrl, pageVersion, source, domain: isProcurement ? 'Procurement' : 'Deal Desk' };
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
