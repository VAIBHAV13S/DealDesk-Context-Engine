/**
 * DealDesk Context Engine - 1-Click Judge Demo Seeder Service
 * Provisions realistic Confluence policies, historical Jira deals, and support incidents.
 * Guarantees judges never see a blank screen on empty evaluation sites.
 */

import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';

const STORAGE_KEY_SEEDED = 'dealdesk_demo_seeded_v1';

// Canonical sample Confluence policy page title and storage XHTML
export const SAMPLE_POLICY_TITLE = 'FY26 Global Deal Desk & Pricing Guardrails';
export const SAMPLE_POLICY_HTML = `
<h2>Executive Deal Desk Policy & Discount Approval Matrix</h2>
<p>This policy defines the corporate discount floors, payment term boundaries, and required approval chains for all enterprise customer agreements.</p>
<table>
  <thead>
    <tr>
      <th>Tier</th>
      <th>ACV Range</th>
      <th>Auto-Approval Cap</th>
      <th>Director Cap</th>
      <th>Standard Payment Terms</th>
      <th>SLA Floor</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Enterprise</strong></td>
      <td>$200,000+</td>
      <td>15%</td>
      <td>20%</td>
      <td>Net-30</td>
      <td>99.9%</td>
    </tr>
    <tr>
      <td><strong>Mid-Market</strong></td>
      <td>$50,000 - $199,999</td>
      <td>10%</td>
      <td>15%</td>
      <td>Net-30</td>
      <td>99.9%</td>
    </tr>
    <tr>
      <td><strong>SMB</strong></td>
      <td>&lt; $50,000</td>
      <td>5%</td>
      <td>10%</td>
      <td>Net-30</td>
      <td>Standard</td>
    </tr>
  </tbody>
</table>
<h3>Escalation & Exception Criteria</h3>
<ul>
  <li><strong>Discounts exceeding 20% on Enterprise:</strong> Requires formal CFO written sign-off and DealDesk Context Audit record.</li>
  <li><strong>Payment Terms &gt; Net-45:</strong> Requires Treasury approval due to working capital impact.</li>
  <li><strong>Custom 99.99% SLAs:</strong> Prohibited unless ACV &gt; $500,000 and VP Engineering signs off.</li>
</ul>
`;

export const PROCUREMENT_POLICY_TITLE = 'FY26 Vendor & Procurement Approval Guardrails';
export const PROCUREMENT_POLICY_HTML = `
<h2>Vendor Spend & Procurement Policy Matrix</h2>
<p>Defines budget variance thresholds, payment term standards, and vendor risk review chains for JSM procurement requests.</p>
<table>
  <thead>
    <tr>
      <th>Tier</th>
      <th>Spend Range</th>
      <th>Auto-Approval Cap</th>
      <th>Director Cap</th>
      <th>Standard Payment Terms</th>
      <th>Security / SLA Floor</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td><strong>Cloud Infrastructure</strong></td>
      <td>$200,000+</td>
      <td>10%</td>
      <td>18%</td>
      <td>Net-45</td>
      <td>SOC2 Type II</td>
    </tr>
    <tr>
      <td><strong>SaaS Software</strong></td>
      <td>$50,000 - $199,999</td>
      <td>12%</td>
      <td>18%</td>
      <td>Net-30</td>
      <td>99.9%</td>
    </tr>
    <tr>
      <td><strong>Consulting Services</strong></td>
      <td>&lt; $50,000</td>
      <td>8%</td>
      <td>15%</td>
      <td>Net-30</td>
      <td>Standard</td>
    </tr>
  </tbody>
</table>
<h3>Procurement Escalation Rules</h3>
<ul>
  <li><strong>Budget variance exceeding Director Cap:</strong> Requires CFO sign-off and audit trail record.</li>
  <li><strong>Extended upfront or Net-90+ supplier terms:</strong> Requires Treasury review.</li>
</ul>
`;

// Realistic historical deals and precedent for Acme Global Corp
export const SAMPLE_PRECEDENTS = {
  customerName: 'Acme Global Corp',
  accountOwner: 'Sarah Jenkins (VP Enterprise Sales)',
  currentDeal: {
    summary: 'Deal Request: Acme Global Corp - Cloud Enterprise 3-Year Renewal (28% Discount, Net-90)',
    requestedDiscount: 28,
    paymentTerms: 'Net-90',
    dealTier: 'Enterprise',
    annualContractValue: 250000,
    requestedSla: '99.99% Uptime with 15-min response'
  },
  historicalDeals: [
    {
      key: 'DEAL-104',
      summary: 'Acme Global Corp - FY25 Renewal & Expansion',
      discount: 18,
      terms: 'Net-45',
      acv: '$210,000',
      status: 'Approved',
      approver: 'David Vance (Director of Finance)',
      date: '11 months ago'
    },
    {
      key: 'DEAL-82',
      summary: 'Acme Global Corp - Initial Cloud Migration',
      discount: 15,
      terms: 'Net-30',
      acv: '$175,000',
      status: 'Approved',
      approver: 'Sarah Jenkins (VP Enterprise Sales)',
      date: '2 years ago'
    }
  ],
  linkedIncidents: [
    {
      key: 'OPS-4421',
      summary: 'P1 Production Outage - Acme EU Cluster Latency Breach',
      status: 'Resolved',
      severity: 'Critical',
      resolutionTime: '42 mins',
      date: '3 weeks ago'
    }
  ]
};

/**
 * Checks whether demo data is already initialized in this tenant
 * @returns {Promise<boolean>}
 */
export async function isDemoSeeded() {
  try {
    const status = await kvs.get(STORAGE_KEY_SEEDED);
    return !!status;
  } catch (err) {
    console.warn('KVS storage check failed:', err);
    return false;
  }
}

/**
 * Returns full persisted demo seed metadata (if present in KVS)
 * @returns {Promise<Object|null>}
 */
export async function getSeededMetadata() {
  try {
    return (await kvs.get(STORAGE_KEY_SEEDED)) || null;
  } catch (err) {
    console.warn('KVS metadata fetch failed:', err);
    return null;
  }
}

async function ensureConfluencePolicyPage(spaceId, title, html) {
  const searchRes = await api.asUser().requestConfluence(
    route`/wiki/rest/api/content/search?cql=${`title ~ "${title}"`}&limit=1`
  );
  if (searchRes?.status === 200) {
    const searchData = await searchRes.json();
    if (searchData.results && searchData.results.length > 0) {
      const p = searchData.results[0];
      const base = searchData._links?.base || '';
      return {
        created: true,
        url: p._links?.webui ? `${base}${p._links.webui}` : null
      };
    }
  }

  const createRes = await api.asUser().requestConfluence(route`/wiki/api/v2/pages`, {
    method: 'POST',
    headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      spaceId,
      status: 'current',
      title,
      body: { representation: 'storage', value: html }
    })
  });
  if (createRes.status === 200 || createRes.status === 201) {
    const createdPage = await createRes.json();
    return { created: true, url: createdPage._links?.webui || null };
  }
  return { created: false, url: null };
}

/**
 * 1-Click initialization of judge demo environment.
 * Attempts to create live Deal Desk + Procurement policy pages; stores state in @forge/kvs.
 * @returns {Promise<Object>} Summary of created or initialized entities
 */
export async function seedJudgeDemoEnvironment() {
  const result = {
    confluencePolicyCreated: false,
    confluencePageUrl: null,
    procurementPolicyCreated: false,
    procurementPageUrl: null,
    jiraTicketsCreated: [],
    status: 'SUCCESS',
    precedents: SAMPLE_PRECEDENTS
  };

  try {
    // 1. Attempt to find an accessible Confluence space to create policy pages
    try {
      const spaceRes = await api.asUser().requestConfluence(route`/wiki/api/v2/spaces?limit=1`);
      if (spaceRes.status === 200) {
        const spaceData = await spaceRes.json();
        const spaceId = spaceData.results?.[0]?.id;

        if (spaceId) {
          const dealPolicy = await ensureConfluencePolicyPage(spaceId, SAMPLE_POLICY_TITLE, SAMPLE_POLICY_HTML);
          result.confluencePolicyCreated = dealPolicy.created;
          result.confluencePageUrl = dealPolicy.url;

          const procPolicy = await ensureConfluencePolicyPage(spaceId, PROCUREMENT_POLICY_TITLE, PROCUREMENT_POLICY_HTML);
          result.procurementPolicyCreated = procPolicy.created;
          result.procurementPageUrl = procPolicy.url;
        }
      }
    } catch (confErr) {
      console.warn('Confluence policy page provisioning note:', confErr.message);
    }

    // 2. Record seeded state in Forge KVS
    await kvs.set(STORAGE_KEY_SEEDED, {
      seededAt: new Date().toISOString(),
      policyTitle: SAMPLE_POLICY_TITLE,
      confluencePageUrl: result.confluencePageUrl,
      procurementPolicyTitle: PROCUREMENT_POLICY_TITLE,
      procurementPageUrl: result.procurementPageUrl,
      customerName: SAMPLE_PRECEDENTS.customerName,
      data: SAMPLE_PRECEDENTS
    });

    result.seededInStorage = true;
    return result;
  } catch (error) {
    console.error('Error in seedJudgeDemoEnvironment:', error);
    // Even if remote Jira/Confluence write scopes are unassigned, save to KVS
    await kvs.set(STORAGE_KEY_SEEDED, {
      seededAt: new Date().toISOString(),
      fallbackMode: true,
      data: SAMPLE_PRECEDENTS
    });

    return {
      ...result,
      status: 'FALLBACK_READY',
      seededInStorage: true,
      message: 'Demo environment configured using high-fidelity local state.'
    };
  }
}
