import React from 'react';
import { router } from '@forge/bridge';
import { GitBranch, History, AlertOctagon, CheckCircle2, UserCheck, Shield, Network, ExternalLink } from 'lucide-react';

export default function GraphPrecedent({ graphContext, approvalRouting }) {
  if (!graphContext) return null;

  const {
    customerName,
    graphSource,
    historicalDeals = [],
    linkedIncidents = [],
    linkedPolicies = [],
    policyContributors = [],
    relationshipGraph,
    teamworkGraphTelemetry,
    accountOwner
  } = graphContext;

  const getSourceLabel = () => {
    if (graphSource === 'TEAMWORK_GRAPH_GRAPHQL') {
      return 'Atlassian Teamwork Graph';
    } else if (graphSource === 'RELATIONAL_JQL_CQL_FALLBACK') {
      return 'JQL / CQL Stitcher';
    }
    return 'Teamwork Graph Sandbox';
  };

  const openLinkedPage = async (url) => {
    if (!url) return;
    try {
      await router.open(url);
    } catch {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const approverList = [...new Set(historicalDeals.map(d => d.approver).filter(Boolean))];
  const primaryPolicy = linkedPolicies[0] || { title: 'FY26 Deal Desk Policy', url: null };

  const entityNodes = [
    {
      step: '01',
      type: 'Account',
      value: customerName,
      kind: 'customer'
    },
    {
      step: '02',
      type: `Prior Deals (${historicalDeals.length})`,
      value: historicalDeals.map(d => d.key).join(', ') || 'None',
      kind: 'deals'
    },
    {
      step: '03',
      type: 'Past Approvers',
      value: approverList.slice(0, 2).join(', ') || accountOwner || 'Unassigned',
      kind: 'approvers'
    },
    {
      step: '04',
      type: 'Confluence Policy',
      value: primaryPolicy.title,
      kind: `policy ${primaryPolicy.url ? 'clickable' : ''}`,
      url: primaryPolicy.url
    },
    {
      step: '05',
      type: `Incidents (${linkedIncidents.length})`,
      value: linkedIncidents.map(i => `${i.key} (${i.status})`).join(', ') || '0 Linked',
      kind: 'incident'
    },
    {
      step: '06',
      type: 'Escalation Target',
      value: approvalRouting?.primaryApprover || 'Standard Approval',
      kind: 'route'
    }
  ];

  return (
    <div className="scorecard-card">
      <div className="section-header" style={{ marginBottom: '6px' }}>
        <div className="section-title-group">
          <GitBranch size={15} color="#0c66e4" />
          <h4 className="section-title">Teamwork Graph Precedent · {customerName}</h4>
        </div>
        <span className="graph-source-badge">
          <Shield size={10} /> {getSourceLabel()}
        </span>
      </div>

      <div style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)', marginBottom: '10px', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
        <span>
          Account Owner: <strong style={{ color: 'var(--ds-text)' }}>{accountOwner || 'Sarah Jenkins (VP Enterprise Sales)'}</strong>
        </span>
        {(teamworkGraphTelemetry?.twgConnected || linkedPolicies.length > 0 || policyContributors.length > 0) && (
          <span style={{ fontSize: '11px', color: 'var(--ds-text-subtle)' }}>
            {teamworkGraphTelemetry?.twgConnected
              ? `TWG Queries: ${teamworkGraphTelemetry.curatedQueriesExecuted?.join(', ') || 'active'}`
              : `${linkedPolicies.length} linked Confluence policy`}
            {policyContributors.length > 0 ? ` · Contributors: ${policyContributors.map(c => c.name).slice(0, 2).join(', ')}` : ''}
          </span>
        )}
      </div>

      {/* Connected Entities Grid (No ragged arrow wrapping or truncated cards) */}
      <div className="relationship-map">
        <div className="relationship-map-header">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <Network size={12} color="#0c66e4" />
            Relationship Intelligence
          </span>
          <span style={{ fontSize: '10px', color: '#626f86', fontWeight: 500 }}>
            {relationshipGraph?.nodes?.length || entityNodes.length} connected entities
          </span>
        </div>

        <div className="relationship-grid">
          {entityNodes.map((node) => (
            <div
              key={node.step}
              className={`graph-node ${node.kind}`}
              onClick={node.url ? () => openLinkedPage(node.url) : undefined}
              title={node.value}
            >
              <div className="graph-node-top">
                <span className="graph-node-type">{node.type}</span>
                <span className="graph-node-step">{node.step}</span>
              </div>
              <span className="graph-node-value">{node.value}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="precedent-columns">
        {/* Historical Deals Column */}
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ds-text-subtle)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <History size={12} /> Approved Deal Precedent ({historicalDeals.length})
          </div>
          <div className="timeline-list">
            {historicalDeals.length > 0 ? (
              historicalDeals.map((deal, idx) => (
                <div
                  className={`timeline-item ${deal.webUrl ? 'clickable' : ''}`}
                  key={idx}
                  onClick={deal.webUrl ? () => openLinkedPage(deal.webUrl) : undefined}
                  title={deal.webUrl ? `Open ${deal.key} in Jira` : `${deal.key}: ${deal.summary}`}
                >
                  <div className="timeline-info">
                    <span className="timeline-title">
                      {deal.key}: {deal.summary}
                      {deal.webUrl && <ExternalLink size={10} style={{ display: 'inline', marginLeft: '4px', color: 'var(--ds-primary)' }} />}
                    </span>
                    <span className="timeline-meta">
                      <UserCheck size={10} style={{ display: 'inline', marginRight: '3px' }} />
                      {deal.approver} ({deal.date || 'Past Cycle'})
                    </span>
                  </div>
                  <span className="timeline-badge" style={{ backgroundColor: 'var(--ds-success-subtle)', color: 'var(--ds-success-text)' }}>
                    {deal.discount}% · {deal.terms || 'Net-30'}
                  </span>
                </div>
              ))
            ) : (
              <div style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)' }}>No prior deal records discovered.</div>
            )}
          </div>
        </div>

        {/* Linked Support Escalations Column */}
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--ds-text-subtle)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <AlertOctagon size={12} /> Linked Support Incidents ({linkedIncidents.length})
          </div>
          <div className="timeline-list">
            {linkedIncidents.length > 0 ? (
              linkedIncidents.map((inc, idx) => (
                <div
                  className={`timeline-item ${inc.webUrl ? 'clickable' : ''}`}
                  key={idx}
                  onClick={inc.webUrl ? () => openLinkedPage(inc.webUrl) : undefined}
                  title={inc.webUrl ? `Open ${inc.key} in Jira` : `${inc.key}: ${inc.summary}`}
                >
                  <div className="timeline-info">
                    <span className="timeline-title">
                      {inc.key}: {inc.summary}
                      {inc.webUrl && <ExternalLink size={10} style={{ display: 'inline', marginLeft: '4px', color: 'var(--ds-primary)' }} />}
                    </span>
                    <span className="timeline-meta">
                      Severity: {inc.severity}
                    </span>
                  </div>
                  <span
                    className="timeline-badge"
                    style={{
                      backgroundColor: inc.status === 'Resolved' ? 'var(--ds-success-subtle)' : 'var(--ds-danger-subtle)',
                      color: inc.status === 'Resolved' ? 'var(--ds-success-text)' : 'var(--ds-danger-text)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '3px'
                    }}
                  >
                    {inc.status === 'Resolved' ? <CheckCircle2 size={10} /> : null}
                    {inc.status}
                  </span>
                </div>
              ))
            ) : (
              <div style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)' }}>No linked incidents detected.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
