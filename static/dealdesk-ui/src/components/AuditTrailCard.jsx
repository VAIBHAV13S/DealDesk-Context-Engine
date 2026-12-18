import React from 'react';
import { FileCheck2, User, BookOpen, GitBranch, ShieldCheck, Clock } from 'lucide-react';

export default function AuditTrailCard({ issueKey, requesterName, auditTrail = [] }) {
  return (
    <div className="scorecard-card">
      <div className="section-header" style={{ flexWrap: 'wrap' }}>
        <div className="section-title-group">
          <FileCheck2 size={15} color="#0c66e4" />
          <h4 className="section-title">Audit Trail & Decision Provenance ({auditTrail.length})</h4>
        </div>
        <span className="section-meta">
          {requesterName ? `Requester: ${requesterName}` : issueKey}
        </span>
      </div>

      {auditTrail.length === 0 ? (
        <div style={{
          padding: '10px 12px',
          backgroundColor: 'var(--ds-surface-sunken)',
          border: '1px dashed var(--ds-border)',
          borderRadius: '6px',
          fontSize: '12px',
          color: 'var(--ds-text-subtlest)'
        }}>
          No decisions recorded for <strong>{issueKey}</strong> yet. Record a review in the simulator above or via <strong>DealDesk Context Copilot</strong>.
        </div>
      ) : (
        <div className="timeline-list">
          {auditTrail.map((entry, idx) => {
            const level = (entry.riskLevel || 'LOW').toLowerCase();
            const badgeClass = level === 'high' ? 'high' : level === 'medium' ? 'medium' : 'low';
            return (
              <div key={entry.id || idx} className="audit-entry-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span className={`badge-risk ${badgeClass}`} style={{ padding: '2px 8px', fontSize: '10px' }}>
                      {entry.riskLevel} RISK
                    </span>
                    <strong style={{ fontSize: '12px', color: 'var(--ds-text)' }}>
                      {entry.decisionTerms || entry.source || 'Audit Decision'}
                    </strong>
                    {entry.commentId && (
                      <span style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)' }}>
                        (Comment #{entry.commentId})
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Clock size={10} />
                    {entry.timestamp ? new Date(entry.timestamp).toLocaleString() : 'Recorded'}
                  </span>
                </div>

                <div className="audit-provenance-grid">
                  <div>
                    <User size={10} style={{ display: 'inline', marginRight: '4px' }} />
                    <strong>Actor:</strong> {entry.actorName || entry.actorAccountId || 'Authenticated User'}{' '}
                    <span className="provenance-chip">{entry.authMode || 'api.asUser()'}</span>
                  </div>
                  {entry.requesterName && (
                    <div>
                      <strong>Requested By:</strong> {entry.requesterName}
                    </div>
                  )}
                  <div>
                    <BookOpen size={10} style={{ display: 'inline', marginRight: '4px' }} />
                    <strong>Policy:</strong> {entry.policyTitle || 'FY26 Deal Desk Guardrails'}
                  </div>
                  {entry.approvalRoute && (
                    <div>
                      <ShieldCheck size={10} style={{ display: 'inline', marginRight: '4px' }} />
                      <strong>Route:</strong> {entry.approvalRoute}
                    </div>
                  )}
                  {entry.precedentsConsidered?.length > 0 && (
                    <div>
                      <GitBranch size={10} style={{ display: 'inline', marginRight: '4px' }} />
                      <strong>Records:</strong> {entry.precedentsConsidered.join(', ')}
                    </div>
                  )}
                  {entry.financialDeltaSummary && (
                    <div>
                      <strong>Impact:</strong> {entry.financialDeltaSummary}
                    </div>
                  )}
                  {(entry.workflowActions?.transitionedTo || entry.workflowActions?.assignedTo || entry.workflowActions?.labelsApplied?.length > 0) && (
                    <div style={{ gridColumn: '1 / -1' }}>
                      <strong>Workflow Actions:</strong>{' '}
                      {[
                        entry.workflowActions.transitionedTo ? `Status → ${entry.workflowActions.transitionedTo}` : null,
                        entry.workflowActions.assignedTo ? `Assigned → ${entry.workflowActions.assignedTo}` : null,
                        entry.workflowActions.labelsApplied?.length ? `Labels: ${entry.workflowActions.labelsApplied.join(', ')}` : null
                      ].filter(Boolean).join(' · ')}
                    </div>
                  )}
                </div>

                {entry.recommendationSummary && (
                  <div style={{ marginTop: '5px', fontSize: '11px', color: 'var(--ds-text-subtle)' }}>
                    <strong>Recommendation:</strong> {entry.recommendationSummary}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
