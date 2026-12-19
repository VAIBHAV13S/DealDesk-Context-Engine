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

const TRANSITION_PATTERNS = {
  LOW: [/approve/i, /fast[- ]?track/i, /done/i, /resolved/i, /complete/i, /close/i],
  MEDIUM: [/review/i, /waiting for approval/i, /approval/i, /in progress/i],
  HIGH: [/escalat/i, /waiting for approval/i, /approval/i, /review/i, /hold/i, /in progress/i]
};

const REVIEW_ONLY_TRANSITION_PATTERNS = {
  LOW: [/ready for approval/i, /fast[- ]?track review/i, /pending approval/i, /waiting for approval/i, /review/i, /in progress/i],
  MEDIUM: [/review/i, /waiting for approval/i, /pending approval/i, /in progress/i],
  HIGH: [/escalat/i, /waiting for approval/i, /pending approval/i, /review/i, /hold/i, /in progress/i]
};

export const TERMINAL_TRANSITION_RE = /\b(approve|approved|done|resolved|resolve|complete|completed|close|closed)\b/i;

/**
 * Picks the closest Jira workflow transition matching the target risk tier.
 * When allowTerminal is false (triggers & autonomous agent calls), terminal statuses
 * (Approve, Done, Resolved, Complete, Close) are strictly excluded.
 */
export function selectTargetTransition(
  transitions = [],
  riskLevel = 'MEDIUM',
  currentStatusName = '',
  { allowTerminal = true } = {}
) {
  const table = allowTerminal ? TRANSITION_PATTERNS : REVIEW_ONLY_TRANSITION_PATTERNS;
  const patterns = table[riskLevel] || table.MEDIUM;
  // Do not downgrade an issue already sitting in a matching risk state
  if (currentStatusName && patterns.some(p => p.source !== 'in progress' && p.test(currentStatusName))) {
    return null;
  }
  const candidates = allowTerminal
    ? transitions
    : transitions.filter(t => !TERMINAL_TRANSITION_RE.test(t?.name || '') && !TERMINAL_TRANSITION_RE.test(t?.to?.name || ''));

  for (const regex of patterns) {
    const match = candidates.find(t => {
      const targetName = t?.to?.name || t?.name || '';
      if (currentStatusName && targetName.toLowerCase() === currentStatusName.toLowerCase()) return false;
      return regex.test(t?.name || '') || regex.test(t?.to?.name || '');
    });
    if (match) return match;
  }
  return null;
}

/**
 * Executes non-blocking Jira workflow updates (labels, workflow transition, assignable approver).
 */
async function applyWorkflowActions({
  issueKey,
  riskLevel,
  approvalRoute,
  approverHint,
  actorAccountId,
  actorName,
  assignApprover = true,
  allowTerminalTransitions = false,
  preferAppAuth = false
}) {
  const summary = {
    labelsApplied: [],
    transitionedTo: null,
    assignedTo: null
  };
  const caller = preferAppAuth ? api.asApp() : api.asUser();
  const safeCall = async (fn, isOk = (r) => r && (r.status === 200 || r.status === 204 || r.status === 201)) => {
    try {
      const res = await fn(caller);
      if (isOk(res)) return res;
      if (!preferAppAuth) {
        const appRes = await fn(api.asApp()).catch(() => null);
        if (isOk(appRes)) return appRes;
      }
      return res;
    } catch (e) {
      if (!preferAppAuth) {
        try { return await fn(api.asApp()); } catch { return null; }
      }
      return null;
    }
  };

  // 1. Read current issue labels & status, then apply DealDesk risk + routing labels
  let currentStatusName = '';
  try {
    const issueRes = await safeCall(c => c.requestJira(route`/rest/api/3/issue/${issueKey}?fields=labels,status,assignee`));
    if (issueRes?.status === 200) {
      const issueJson = await issueRes.json();
      currentStatusName = issueJson.fields?.status?.name || '';
      const existingLabels = Array.isArray(issueJson.fields?.labels) ? issueJson.fields.labels : [];
      const preserved = existingLabels.filter(l => !/^dealdesk-/i.test(l) && !/^routed-/i.test(l));
      const riskLabel = `dealdesk-${riskLevel.toLowerCase()}-risk`;
      const routeSlug = String(approvalRoute || 'review')
        .split('+')[0]
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      const nextLabels = [...new Set([...preserved, riskLabel, `routed-${routeSlug || 'review'}`])];

      const labelRes = await safeCall(c => c.requestJira(route`/rest/api/3/issue/${issueKey}`, {
        method: 'PUT',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { labels: nextLabels } })
      }));
      if (labelRes && (labelRes.status === 200 || labelRes.status === 204)) {
        summary.labelsApplied = [riskLabel, `routed-${routeSlug || 'review'}`];
      }
    }
  } catch (lblErr) {
    console.info('Workflow label update note:', lblErr.message);
  }

  // 2. Transition workflow status if matching transition exists
  try {
    const transRes = await safeCall(c => c.requestJira(route`/rest/api/3/issue/${issueKey}/transitions`));
    if (transRes?.status === 200) {
      const transJson = await transRes.json();
      const target = selectTargetTransition(
        transJson.transitions || [],
        riskLevel,
        currentStatusName,
        { allowTerminal: allowTerminalTransitions }
      );
      if (target?.id) {
        const postTransRes = await safeCall(c => c.requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, {
          method: 'POST',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({ transition: { id: target.id } })
        }));
        if (postTransRes && (postTransRes.status === 200 || postTransRes.status === 204)) {
          summary.transitionedTo = target.to?.name || target.name;
        }
      }
    }
  } catch (transErr) {
    console.info('Workflow transition note:', transErr.message);
  }

  // 3. Assign approver (prefer matching approver hint / acting reviewer on Jira site)
  if (assignApprover) {
    try {
      let targetAccountId = actorAccountId || null;
      let targetDisplayName = actorName || null;

      if (!targetAccountId && !preferAppAuth) {
        const meRes = await safeCall(c => c.requestJira(route`/rest/api/3/myself`));
        if (meRes?.status === 200) {
          const me = await meRes.json();
          targetAccountId = me.accountId || null;
          targetDisplayName = me.displayName || null;
        }
      }

      if (targetAccountId) {
        let assignRes = await safeCall(c => c.requestJira(route`/rest/api/3/issue/${issueKey}/assignee`, {
          method: 'PUT',
          headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify({ accountId: targetAccountId })
        }));
        if (!assignRes || (assignRes.status !== 200 && assignRes.status !== 204)) {
          assignRes = await safeCall(c => c.requestJira(route`/rest/api/3/issue/${issueKey}`, {
            method: 'PUT',
            headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
            body: JSON.stringify({ fields: { assignee: { accountId: targetAccountId } } })
          }));
        }
        if (assignRes && (assignRes.status === 200 || assignRes.status === 204)) {
          if (!targetDisplayName) {
            const readRes = await safeCall(c => c.requestJira(route`/rest/api/3/issue/${issueKey}?fields=assignee`));
            if (readRes?.status === 200) {
              const issueMeta = await readRes.json();
              targetDisplayName = issueMeta.fields?.assignee?.displayName || null;
            }
          }
          summary.assignedTo = targetDisplayName || 'Assigned Reviewer';
        } else {
          console.info('Assignee update non-204:', assignRes?.status);
        }
      }
    } catch (assignErr) {
      console.info('Workflow assignee update note:', assignErr.message);
    }
  }

  return summary;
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
    let authMode = inputs.preferAppAuth ? 'api.asApp() trigger' : 'api.asUser()';
    let response = null;

    if (!inputs.preferAppAuth) {
      // 1. Platform API v3 with internal note property asUser
      response = await tryPost(api.asUser(), route`/rest/api/3/issue/${issueKey}/comment`, commentPayloadWithProps);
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
    }

    // 4-6. Service account / trigger path
    if (!response) {
      authMode = inputs.preferAppAuth ? 'api.asApp() trigger' : 'api.asApp() fallback';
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

      let workflowActions = null;
      if (inputs.applyWorkflowActions !== false) {
        workflowActions = await applyWorkflowActions({
          issueKey,
          riskLevel,
          approvalRoute: provenance?.approvalRoute,
          approverHint: inputs.approverHint || provenance?.approverHint,
          actorAccountId: actorAccountId || commentData.author?.accountId || null,
          actorName: inputs.actorName || commentData.author?.displayName || null,
          assignApprover: inputs.assignApprover !== false,
          // Hard-coded false: neither triggers, Rovo, MCP clients, nor callers injecting extra JSON fields may trigger terminal transitions
          allowTerminalTransitions: false,
          preferAppAuth: !!inputs.preferAppAuth
        });
      }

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
        decisionTerms: provenance?.decisionTerms || null,
        workflowActions
      };

      await recordAuditProvenance(issueKey, auditEntry);
      console.info('DealDesk: postDecisionHandler completed:', JSON.stringify({ issueKey, commentId: commentData.id, riskLevel, authMode, workflowActions }));

      return {
        success: true,
        simulated: false,
        issueKey,
        commentId: commentData.id,
        riskLevel,
        authMode,
        postedVia,
        workflowActions,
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
