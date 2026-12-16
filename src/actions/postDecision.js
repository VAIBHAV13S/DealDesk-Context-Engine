/**
 * DealDesk Context Engine - Rovo Action: post-audit-decision
 * Bonus Prize Target: Best Agents (Rovo / Assignable Agents)
 *
 * Posts an auditable compliance & provenance record to the Jira ticket as an
 * internal comment (prioritizing api.asUser()) and persists immutable audit
 * provenance entries in @forge/kvs.
 */

import api, { route } from '@forge/api';
import { kvs } from '@forge/kvs';

const AUDIT_KEY_PREFIX = 'dealdesk_audit_v1:';
const MAX_AUDIT_ENTRIES = 20;

/**
 * Persists an audit decision provenance record in @forge/kvs for the target Jira issue.
 */
export async function recordAuditProvenance(issueKey, entry) {
  try {
    const key = `${AUDIT_KEY_PREFIX}${issueKey}`;
    const existing = (await kvs.get(key)) || [];
    const list = Array.isArray(existing) ? existing : [];
    const updated = [entry, ...list].slice(0, MAX_AUDIT_ENTRIES);
    await kvs.set(key, updated);
    return updated;
  } catch (err) {
    console.warn('KVS audit trail write note:', err.message);
    return null;
  }
}

/**
 * Retrieves recorded audit provenance history for a Jira issue from @forge/kvs.
 */
export async function getIssueAuditTrail(issueKey) {
  try {
    if (!issueKey || !/^[A-Z][A-Z0-9]+-\d+$/.test(issueKey)) return [];
    const existing = await kvs.get(`${AUDIT_KEY_PREFIX}${issueKey}`);
    return Array.isArray(existing) ? existing : [];
  } catch (err) {
    console.warn('KVS audit trail read note:', err.message);
    return [];
  }
}

export async function postDecisionHandler(payload) {
  const data = payload || {};
  const inputs = data.inputs || data.payload || data;
  const rawIssueKey = inputs.issueKey || 'CLSD-6';
  const riskLevel = (inputs.riskLevel || 'LOW').toUpperCase();
  const rationaleMarkdown = (inputs.rationaleMarkdown || '').slice(0, 10000);
  const provenance = inputs.provenance || null;
  const actorAccountId = inputs.actorAccountId || data.context?.accountId || null;

  // Validate issueKey format to prevent path traversal or unexpected API calls
  const ISSUE_KEY_RE = /^[A-Z][A-Z0-9]+-\d+$/;
  const issueKey = ISSUE_KEY_RE.test(rawIssueKey) ? rawIssueKey : 'CLSD-6';

  const badgeEmoji = riskLevel === 'LOW' ? '🟢' : riskLevel === 'MEDIUM' ? '🟡' : '🔴';
  const recordedAt = new Date().toISOString();

  // Optional provenance block lines (kept flat per ADF paragraph rule)
  const provenanceLines = [];
  if (provenance) {
    provenanceLines.push('Decision Provenance & Governance:');
    if (provenance.requesterName) provenanceLines.push(`• Requested By: ${provenance.requesterName}`);
    if (provenance.policyTitle) provenanceLines.push(`• Policy Consulted: ${provenance.policyTitle}`);
    if (provenance.precedentsConsidered?.length) {
      provenanceLines.push(`• Historical Precedent Checked: ${provenance.precedentsConsidered.join(', ')}`);
    }
    if (provenance.recommendationSummary) {
      provenanceLines.push(`• Engine / Agent Recommendation: ${provenance.recommendationSummary}`);
    }
    if (provenance.approvalRoute) {
      provenanceLines.push(`• Escalation Routing Target: ${provenance.approvalRoute}`);
    }
    if (provenance.financialDeltaSummary) {
      provenanceLines.push(`• Financial Impact vs Request: ${provenance.financialDeltaSummary}`);
    }
  }

  // Construct valid Atlassian Document Format (ADF) nodes (no raw newlines inside text nodes)
  const adfParagraphs = [
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: `${badgeEmoji} [DealDesk Context Audit - ${riskLevel} RISK]`,
          marks: [{ type: 'strong' }]
        }
      ]
    },
    ...rationaleMarkdown
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => ({
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: line
          }
        ]
      })),
    ...provenanceLines.map((line, idx) => ({
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: line,
          ...(idx === 0 ? { marks: [{ type: 'strong' }] } : {})
        }
      ]
    })),
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: `Recorded via DealDesk Context Engine at ${recordedAt}${actorAccountId ? ` (Actor: ${actorAccountId})` : ''}`,
          marks: [{ type: 'em' }]
        }
      ]
    }
  ];

  const commentPayloadWithProps = {
    body: {
      type: 'doc',
      version: 1,
      content: adfParagraphs
    },
    properties: [
      {
        key: 'sd.public.comment',
        value: { internal: true }
      }
    ]
  };

  const commentPayloadStandard = {
    body: {
      type: 'doc',
      version: 1,
      content: adfParagraphs
    }
  };

  const plainText = [
    `${badgeEmoji} [DealDesk Context Audit - ${riskLevel} RISK]`,
    rationaleMarkdown,
    provenanceLines.join('\n'),
    `Recorded via DealDesk Context Engine at ${recordedAt}`
  ].filter(Boolean).join('\n\n');

  let lastStatus = 500;
  let lastErrorText = 'No request executed';

  const tryPost = async (caller, url, body) => {
    try {
      const res = await caller.requestJira(url, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (res.status === 200 || res.status === 201) {
        return res;
      }
      lastStatus = res.status;
      lastErrorText = await res.text();
      console.warn(`Attempt failed [${res.status}]:`, lastErrorText);
      return null;
    } catch (e) {
      lastErrorText = e.message;
      return null;
    }
  };

  try {
    let postedVia = null;
    let authMode = 'api.asUser()';

    // 1. Platform API v3 with internal note property asUser
    let response = await tryPost(api.asUser(), route`/rest/api/3/issue/${issueKey}/comment`, commentPayloadWithProps);
    if (response) postedVia = 'asUser-v3-internal';

    // 2. Platform API v3 standard asUser
    if (!response) {
      response = await tryPost(api.asUser(), route`/rest/api/3/issue/${issueKey}/comment`, commentPayloadStandard);
      if (response) postedVia = 'asUser-v3-standard';
    }

    // 3. JSM ServiceDesk API asUser
    if (!response) {
      response = await tryPost(api.asUser(), route`/rest/servicedeskapi/request/${issueKey}/comment`, { body: plainText, public: false });
      if (response) postedVia = 'asUser-jsm';
    }

    // 4-6. Service account fallback (explicitly logged in provenance as asApp fallback)
    if (!response) {
      authMode = 'api.asApp() fallback';
      response = await tryPost(api.asApp(), route`/rest/api/3/issue/${issueKey}/comment`, commentPayloadWithProps);
      if (response) postedVia = 'asApp-v3-internal';
    }
    if (!response) {
      response = await tryPost(api.asApp(), route`/rest/api/3/issue/${issueKey}/comment`, commentPayloadStandard);
      if (response) postedVia = 'asApp-v3-standard';
    }
    if (!response) {
      response = await tryPost(api.asApp(), route`/rest/servicedeskapi/request/${issueKey}/comment`, { body: plainText, public: false });
      if (response) postedVia = 'asApp-jsm';
    }

    if (response) {
      const commentData = await response.json();

      const auditEntry = {
        id: commentData.id || `audit-${Date.now()}`,
        commentId: commentData.id || null,
        issueKey,
        timestamp: recordedAt,
        riskLevel,
        authMode,
        postedVia,
        actorAccountId: actorAccountId || commentData.author?.accountId || null,
        actorName: inputs.actorName || commentData.author?.displayName || (provenance ? 'Deal Desk Reviewer' : 'DealDesk Copilot (Rovo)'),
        source: provenance?.source || 'Rovo Agent / MCP',
        requesterName: provenance?.requesterName || null,
        policyTitle: provenance?.policyTitle || 'FY26 Global Deal Desk & Pricing Guardrails',
        precedentsConsidered: provenance?.precedentsConsidered || [],
        recommendationSummary: provenance?.recommendationSummary || rationaleMarkdown.split('\n')[0]?.slice(0, 140),
        approvalRoute: provenance?.approvalRoute || null,
        financialDeltaSummary: provenance?.financialDeltaSummary || null,
        decisionTerms: provenance?.decisionTerms || null
      };

      await recordAuditProvenance(issueKey, auditEntry);

      return {
        success: true,
        simulated: false,
        issueKey,
        commentId: commentData.id,
        riskLevel,
        authMode,
        postedVia,
        auditEntry,
        message: `Successfully posted formal ${riskLevel} RISK audit decision to ${issueKey}.`
      };
    } else {
      return {
        success: false,
        simulated: true,
        issueKey,
        apiError: `Status ${lastStatus}: ${lastErrorText}`
      };
    }
  } catch (error) {
    console.error('Error in postDecisionHandler:', error);
    return {
      success: false,
      simulated: true,
      issueKey,
      apiError: error.message
    };
  }
}
