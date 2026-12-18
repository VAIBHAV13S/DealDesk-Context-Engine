import React from 'react';
import { ShieldAlert, ShieldCheck, AlertTriangle, Building2, Bot } from 'lucide-react';

export default function RiskHeader({ issueKey, dealTerms, scorecard }) {
  if (!scorecard) return null;

  const {
    score,
    riskLevel,
    approvalTier,
    primaryWarning,
    formulaSummary,
    riskBreakdown = [],
    approvalRouting,
    metrics
  } = scorecard;

  const isHigh = riskLevel === 'HIGH';
  const isMedium = riskLevel === 'MEDIUM';
  const riskClass = isHigh ? 'high' : isMedium ? 'medium' : 'low';
  const riskLabel = isHigh ? 'High Risk' : isMedium ? 'Medium Risk' : 'Low Risk';

  const formatCurrency = (val) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(val);

  return (
    <div className="scorecard-card">
      <div className="scorecard-header">
        <div className="deal-title-section">
          <h3>DealDesk Context & Risk Scorecard</h3>
          <div className="customer-subtitle">
            <Building2 size={12} />
            <strong>{dealTerms?.customerName || 'Acme Global Corp'}</strong>
            <span>·</span>
            <span>{dealTerms?.policyDomain || 'Deal Desk'} ({dealTerms?.dealTier || 'Enterprise'})</span>
            <span>·</span>
            <span>{issueKey}</span>
            {dealTerms?.requesterName && (
              <>
                <span>·</span>
                <span>Requester: {dealTerms.requesterName}</span>
              </>
            )}
          </div>
        </div>

        <div className={`badge-risk ${riskClass}`}>
          {isHigh ? (
            <ShieldAlert size={13} />
          ) : isMedium ? (
            <AlertTriangle size={13} />
          ) : (
            <ShieldCheck size={13} />
          )}
          <span>{riskLabel} · {score}/100</span>
        </div>
      </div>

      {/* 4-Column Executive KPI Strip */}
      <div className="scorecard-metrics">
        <div className="metric-item">
          <span className="metric-label">Discount</span>
          <span className={`metric-value ${metrics.requestedDiscount > metrics.maxDirectorCapDiscount ? 'highlight-danger' : ''}`}>
            {metrics.requestedDiscount}%
          </span>
          <span className="metric-sub">Cap: {metrics.maxDirectorCapDiscount}%</span>
        </div>

        <div className="metric-item">
          <span className="metric-label">Payment Terms</span>
          <span className={`metric-value ${metrics.paymentTerms !== 'Net-30' ? 'highlight-danger' : ''}`}>
            {metrics.paymentTerms}
          </span>
          <span className="metric-sub">Std: {metrics.standardPaymentTerms}</span>
        </div>

        <div className="metric-item">
          <span className="metric-label">Contract ACV</span>
          <span className="metric-value">{formatCurrency(metrics.annualContractValue)}</span>
          <span className="metric-sub">List: {formatCurrency(metrics.listPrice)}</span>
        </div>

        <div className="metric-item">
          <span className="metric-label">Gross Margin</span>
          <span className={`metric-value ${metrics.netGrossMarginPct < 60 ? 'highlight-danger' : 'highlight-success'}`}>
            {metrics.netGrossMarginPct}%
          </span>
          <span className="metric-sub">{formatCurrency(metrics.netGrossMarginDollar)}/yr</span>
        </div>
      </div>

      {/* Structured Score Breakdown Table */}
      {riskBreakdown.length > 0 && (
        <div className="explain-box">
          <div className="explain-header">
            <span className="explain-title">Score Breakdown</span>
            {formulaSummary && <span className="explain-formula">{formulaSummary}</span>}
          </div>
          <div className="explain-rows">
            {riskBreakdown.map((item) => {
              const sev = item.severity || 'ok';
              return (
                <div key={item.id} className="explain-row" title={item.rule || item.detail}>
                  <span className="explain-factor">
                    <span className={`severity-dot ${sev}`} />
                    {item.factor}
                  </span>
                  <span className="explain-detail">{item.detail}</span>
                  <span className={`explain-delta ${sev}`}>
                    {item.pointsImpact < 0 ? `${item.pointsImpact} pts` : item.advisory ? 'Advisory' : '0 pts'}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Unified Escalation & Approval Routing Callout */}
      {(primaryWarning || approvalRouting?.routes?.length > 0) && (
        <div className={`warning-callout ${riskClass}`}>
          {isHigh ? (
            <ShieldAlert size={16} color="var(--ds-danger)" style={{ flexShrink: 0, marginTop: '1px' }} />
          ) : isMedium ? (
            <AlertTriangle size={16} color="var(--ds-warning)" style={{ flexShrink: 0, marginTop: '1px' }} />
          ) : (
            <ShieldCheck size={16} color="var(--ds-success)" style={{ flexShrink: 0, marginTop: '1px' }} />
          )}
          <div style={{ minWidth: 0, flex: 1 }}>
            <div>
              <strong>{approvalTier}:</strong> {primaryWarning}
            </div>
            {approvalRouting?.routes?.length > 0 && (
              <div className="callout-routes">
                <span style={{ fontSize: '11px', color: 'var(--ds-text-subtle)', fontWeight: 600 }}>Required Approvers:</span>
                {approvalRouting.routes.map((r, i) => (
                  <span key={i} className="route-badge" title={r.reason}>
                    {r.role}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="rovo-inline-hint">
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
          <Bot size={13} color="var(--ds-primary)" />
          <span>
            Need a deeper memo? Open <strong>Ask Rovo</strong> and select <strong>DealDesk Context Copilot</strong>.
          </span>
        </span>
        <span style={{ color: 'var(--ds-text-subtlest)', whiteSpace: 'nowrap' }}>Rovo + MCP Enabled</span>
      </div>
    </div>
  );
}
