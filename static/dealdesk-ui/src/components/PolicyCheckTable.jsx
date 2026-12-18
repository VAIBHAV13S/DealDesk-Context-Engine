import React from 'react';
import { router } from '@forge/bridge';
import { BookOpen, ExternalLink, Check, X, AlertCircle } from 'lucide-react';

export default function PolicyCheckTable({ dealTerms, policyRule, confluencePolicyUrl, approvalRouting }) {
  if (!policyRule || !dealTerms) return null;

  const isDiscountBreach = dealTerms.requestedDiscount > policyRule.maxDirectorCapDiscount;
  const isDiscountWarning = dealTerms.requestedDiscount > policyRule.maxAutoApprovalDiscount && !isDiscountBreach;

  const TERMS_ORDER = { 'Net-15': 15, 'Net-30': 30, 'Net-45': 45, 'Net-60': 60, 'Net-90': 90, 'Net-120': 120 };
  const stdTerms = policyRule.standardPaymentTerms || 'Net-30';
  const reqDays = TERMS_ORDER[dealTerms.paymentTerms] ?? 30;
  const stdDays = TERMS_ORDER[stdTerms] ?? 30;
  const isTermsBreach = reqDays > stdDays && (dealTerms.paymentTerms === 'Net-90' || dealTerms.paymentTerms === 'Net-120');
  const isTermsWarning = reqDays > stdDays && !isTermsBreach;

  const policyTitle = policyRule._confluencePageTitle || 'FY26 Global Deal Desk & Pricing Guardrails';
  const targetUrl = confluencePolicyUrl || policyRule._confluencePageUrl;
  const routeTarget = approvalRouting?.routeSummary || (isDiscountBreach ? 'CFO & VP Legal' : isDiscountWarning ? 'Sales Director' : 'Auto-Approve Eligible');
  const routeStatus = approvalRouting?.fastTrackEligible ? 'ok' : (isDiscountBreach || isTermsBreach) ? 'breach' : 'warning';
  const routeStatusText = approvalRouting?.fastTrackEligible ? 'Fast-Track' : (isDiscountBreach || isTermsBreach) ? 'Escalation Req.' : 'Review Req.';

  const openConfluencePolicy = async () => {
    if (!targetUrl) return;
    try {
      await router.open(targetUrl);
    } catch (e) {
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const rows = [
    {
      metric: 'Discount',
      requested: `${dealTerms.requestedDiscount}%`,
      policy: `Auto ≤${policyRule.maxAutoApprovalDiscount}% · Director ≤${policyRule.maxDirectorCapDiscount}%`,
      status: isDiscountBreach ? 'breach' : isDiscountWarning ? 'warning' : 'ok',
      statusText: isDiscountBreach ? 'Cap Exceeded' : isDiscountWarning ? 'Director Req.' : 'Compliant'
    },
    {
      metric: 'Payment Terms',
      requested: dealTerms.paymentTerms,
      policy: `${policyRule.standardPaymentTerms} (Standard)`,
      status: isTermsBreach ? 'breach' : isTermsWarning ? 'warning' : 'ok',
      statusText: isTermsBreach ? 'Terms Breach' : isTermsWarning ? 'Concession' : 'Compliant'
    },
    {
      metric: 'SLA Commitment',
      requested: dealTerms.customSla || 'Standard 99.9%',
      policy: `${policyRule.slaFloor || '99.9%'} Floor`,
      status: (dealTerms.customSla || '').includes('99.99%') ? 'warning' : 'ok',
      statusText: (dealTerms.customSla || '').includes('99.99%') ? 'VP Eng Sign-off' : 'Standard SLA'
    },
    {
      metric: 'Approval Chain',
      requested: approvalRouting?.fastTrackEligible ? 'Self-Service Eligible' : 'Exception Requested',
      policy: routeTarget,
      status: routeStatus,
      statusText: routeStatusText
    }
  ];

  return (
    <div className="scorecard-card">
      <div className="section-header">
        <div className="section-title-group">
          <BookOpen size={15} color="#0c66e4" />
          <h4 className="section-title">Policy Compliance Matrix ({policyRule.tier} Tier)</h4>
        </div>
        {targetUrl ? (
          <button
            type="button"
            onClick={openConfluencePolicy}
            className="policy-link-btn"
            title="Open active pricing policy page in Confluence"
          >
            {policyTitle} <ExternalLink size={11} />
          </button>
        ) : (
          <span className="section-meta">{policyTitle}</span>
        )}
      </div>

      <div className="policy-table-wrapper">
        <table className="policy-table">
          <thead>
            <tr>
              <th>Parameter</th>
              <th>Requested</th>
              <th>Confluence Guardrail</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={index}>
                <td><strong>{row.metric}</strong></td>
                <td>{row.requested}</td>
                <td style={{ color: 'var(--ds-text-subtle)' }}>{row.policy}</td>
                <td>
                  <span className={`policy-status-tag ${row.status}`}>
                    {row.status === 'breach' ? <X size={10} /> :
                     row.status === 'warning' ? <AlertCircle size={10} /> :
                     <Check size={10} />}
                    {row.statusText}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
