import React, { useState } from 'react';
import { invoke } from '@forge/bridge';
import { Sliders, CheckCircle, AlertCircle, RefreshCw, Send, TrendingUp, Route } from 'lucide-react';

const TERMS_PENALTY = {
  'Net-15': 0,
  'Net-30': 0,
  'Net-45': 5,
  'Net-60': 10,
  'Net-90': 22,
  'Net-120': 35
};

const TERMS_DAYS = {
  'Net-15': 15,
  'Net-30': 30,
  'Net-45': 45,
  'Net-60': 60,
  'Net-90': 90,
  'Net-120': 120
};

export default function WhatIfSimulator({
  issueKey,
  scorecard,
  dealTerms,
  policyRule,
  graphContext,
  discount: controlledDiscount,
  terms: controlledTerms,
  onDiscountChange,
  onTermsChange,
  onDecisionPosted
}) {
  const directorDiscount = scorecard?.counterOffer?.recommendedDiscount || 20;
  const directorTerms = scorecard?.counterOffer?.recommendedTerms || 'Net-30';
  const fastTrackDiscount = scorecard?.counterOffer?.fastTrackDiscount || 15;
  const fastTrackTerms = scorecard?.counterOffer?.fastTrackTerms || 'Net-30';

  const [localDiscount, setLocalDiscount] = useState(dealTerms?.requestedDiscount || 28);
  const [localTerms, setLocalTerms] = useState(dealTerms?.paymentTerms || 'Net-90');
  const [reviewerNote, setReviewerNote] = useState('');
  const [posting, setPosting] = useState(false);
  const [postResult, setPostResult] = useState(null);

  const discount = controlledDiscount !== undefined ? controlledDiscount : localDiscount;
  const terms = controlledTerms !== undefined ? controlledTerms : localTerms;
  const setDiscount = onDiscountChange || setLocalDiscount;
  const setTerms = onTermsChange || setLocalTerms;

  const dMax = policyRule?.maxAutoApprovalDiscount || 15;
  const dDirectorCap = policyRule?.maxDirectorCapDiscount || 20;
  const stdTerms = policyRule?.standardPaymentTerms || 'Net-30';
  const stdDays = TERMS_DAYS[stdTerms] ?? 30;
  const customerName = dealTerms?.customerName || 'customer';
  const weights = scorecard?.scoringWeights || { discount: 2.5, terms: 1.0, incidents: 12.0 };
  const openIncidentsCount = scorecard?.metrics?.openIncidentsCount || 0;
  const reqDiscount = Math.max(0, Math.min(95, Number(dealTerms?.requestedDiscount) || 28));
  const reqTerms = dealTerms?.paymentTerms || 'Net-90';
  const reqAcv = Math.max(1, Number(dealTerms?.annualContractValue) || 250000);

  // Deterministic live score + explainability matching riskScoringEngine.js
  const excess = Math.max(0, discount - dMax);
  const discountPenalty = Math.round(weights.discount * excess * 10) / 10;
  const rawTermsPen = (TERMS_DAYS[terms] !== undefined && TERMS_DAYS[terms] <= stdDays)
    ? 0
    : (TERMS_PENALTY[terms] !== undefined ? TERMS_PENALTY[terms] : 15);
  const termsPenalty = Math.round(weights.terms * rawTermsPen * 10) / 10;
  const incidentsPenalty = Math.round(weights.incidents * openIncidentsCount * 10) / 10;
  const currentScore = Math.max(0, Math.min(100, Math.round(100 - (discountPenalty + termsPenalty + incidentsPenalty))));

  const severeTerms = (TERMS_DAYS[terms] ?? 30) > stdDays && (terms === 'Net-90' || terms === 'Net-120');
  const currentRisk = (currentScore < 50 || discount > dDirectorCap || severeTerms)
    ? 'HIGH'
    : currentScore < 80 || discount > dMax
    ? 'MEDIUM'
    : 'LOW';

  const riskClass = currentRisk === 'HIGH' ? 'high' : currentRisk === 'MEDIUM' ? 'medium' : 'low';
  const riskLabel = currentRisk === 'HIGH' ? 'High Risk' : currentRisk === 'MEDIUM' ? 'Medium Risk' : 'Low Risk';
  const riskBadgeEmoji = currentRisk === 'HIGH' ? '🔴 High Risk' : currentRisk === 'MEDIUM' ? '🟡 Medium Risk' : '🟢 Low Risk';

  // Live #3 Approval Routing prediction
  const simRoutes = [];
  if (discount > dDirectorCap) simRoutes.push('CFO & VP Finance');
  else if (discount > dMax) simRoutes.push('VP / Sales Director');
  if (terms === 'Net-60' || terms === 'Net-90' || terms === 'Net-120') simRoutes.push('Treasury & VP Legal');
  else if (terms === 'Net-45') simRoutes.push('Commercial Finance Director');
  if ((dealTerms?.customSla || '').includes('99.99%')) simRoutes.push('VP Engineering');
  const simRouteText = simRoutes.length > 0 ? simRoutes.join(' + ') : 'RevOps Auto-Approve (Fast-Track)';

  // Live #5 Financial Impact vs Requested Terms
  const listPrice = reqAcv / (1 - reqDiscount / 100);
  const estimatedCost = listPrice * (1 - 0.78);
  const reqMarginDollar = reqAcv - estimatedCost;
  const reqMarginPct = Math.round((reqMarginDollar / reqAcv) * 1000) / 10;

  const simNetAcv = listPrice * (1 - discount / 100);
  const simMarginDollar = simNetAcv - estimatedCost;
  const simMarginPct = Math.round((simMarginDollar / simNetAcv) * 1000) / 10;

  const annualRevenueSaved = Math.round(simNetAcv - reqAcv);
  const threeYearTcvSaved = Math.round(annualRevenueSaved * 3);
  const marginPctDelta = Math.round((simMarginPct - reqMarginPct) * 10) / 10;
  const dsoSavedDays = (TERMS_DAYS[reqTerms] ?? 30) - (TERMS_DAYS[terms] ?? 30);

  const fmtUsd = (val) => {
    const sign = val > 0 ? '+' : val < 0 ? '-' : '';
    return `${sign}$${Math.abs(Math.round(val)).toLocaleString('en-US')}`;
  };

  const isUnchangedFromRequest = discount === reqDiscount && terms === reqTerms;
  const isDirectorPreset = discount === directorDiscount && terms === directorTerms;
  const isFastTrackPreset = discount === fastTrackDiscount && terms === fastTrackTerms;

  // Precedent range from Teamwork Graph
  const historicalDeals = graphContext?.historicalDeals || [];
  const linkedIncidents = graphContext?.linkedIncidents || [];
  const historicalDiscounts = historicalDeals.map(d => Number(d.discount)).filter(n => Number.isFinite(n));
  const precedentRangeText = historicalDiscounts.length > 0
    ? `${customerName} historical range (${Math.min(...historicalDiscounts)}% - ${Math.max(...historicalDiscounts)}%)`
    : `${customerName} baseline policy guardrail (no prior concessions found)`;

  const handlePostApproval = async () => {
    try {
      setPosting(true);
      const financialSummary = `${fmtUsd(annualRevenueSaved)}/yr net ACV (${fmtUsd(threeYearTcvSaved)} 3-yr TCV), Margin ${simMarginPct}% (${marginPctDelta >= 0 ? '+' : ''}${marginPctDelta}%), Cash ${dsoSavedDays >= 0 ? `${dsoSavedDays}d faster` : `${Math.abs(dsoSavedDays)}d slower`}`;

      const cleanNote = reviewerNote.trim();
      const rationale = `DealDesk Context Engine ${isUnchangedFromRequest ? 'Escalation Review' : 'Counter-Offer'}:\n` +
        `• Adjusted Discount: ${discount}% (Auto Cap: ${dMax}%, Director Cap: ${dDirectorCap}%)\n` +
        `• Adjusted Terms: ${terms} (Policy Standard: ${policyRule?.standardPaymentTerms || 'Net-30'})\n` +
        `• Compliance Score: ${currentScore}/100 (${riskBadgeEmoji}) | Breakdown: 100 - (${discountPenalty} discount + ${termsPenalty} terms + ${incidentsPenalty} incidents)\n` +
        `• Financial Impact vs Request: ${financialSummary}\n` +
        `• Precedent Verified: Evaluated against ${precedentRangeText}.` +
        (cleanNote ? `\n• Reviewer Note: ${cleanNote}` : '');

      const precedentsConsidered = [
        ...historicalDeals.map(d => `${d.key} (${d.discount ?? '?'}%)`),
        ...linkedIncidents.map(i => `${i.key} (${i.status})`)
      ];

      const response = await invoke('postCounterOfferDecision', {
        issueKey,
        discount,
        terms,
        policyTier: policyRule?.tier,
        policyDomain: dealTerms?.policyDomain || 'Deal Desk',
        acv: reqAcv,
        openIncidentsCount,
        applyWorkflowActions: true,
        approverHint: graphContext?.historicalDeals?.[0]?.approver || graphContext?.accountOwner,
        rationale,
        provenance: {
          requesterName: dealTerms?.requesterName || 'Sales Rep',
          policyTitle: policyRule?._confluencePageTitle || 'FY26 Global Deal Desk & Pricing Guardrails',
          precedentsConsidered,
          recommendationSummary: `${isUnchangedFromRequest ? 'Audit review' : 'Counter-offer'} ${discount}% discount, ${terms} terms (Score ${currentScore}/100)${cleanNote ? ` — "${cleanNote}"` : ''}`,
          approvalRoute: simRouteText,
          financialDeltaSummary: financialSummary
        }
      });

      if (response && response.success) {
        setReviewerNote('');
        const wf = response.workflowActions || {};
        const wfParts = [`Comment #${response.commentId || 'saved'}`];
        if (wf.transitionedTo) wfParts.push(`Status → ${wf.transitionedTo}`);
        if (wf.assignedTo) wfParts.push(`Assigned: ${wf.assignedTo}`);
        if (wf.labelsApplied?.length) wfParts.push(`Labels: ${wf.labelsApplied.join(', ')}`);
        setPostResult({
          ok: true,
          text: `Saved to ${response.issueKey || issueKey} (${wfParts.join(' · ')})`
        });
        if (onDecisionPosted) onDecisionPosted();
      } else {
        setPostResult({
          ok: false,
          text: `Posting note: ${response?.apiError || response?.message || 'Check permissions'}`
        });
      }
    } catch (err) {
      console.warn('Post counter-offer note:', err);
      setPostResult({
        ok: false,
        text: `Unable to post to ${issueKey} in local preview (${err.message}).`
      });
    } finally {
      setPosting(false);
      setTimeout(() => setPostResult(null), 8000);
    }
  };

  return (
    <div className="simulator-card">
      <div className="section-header" style={{ flexWrap: 'wrap' }}>
        <div className="section-title-group">
          <Sliders size={15} color="#0c66e4" />
          <h4 className="section-title">Counter-Offer & Financial Simulator</h4>
        </div>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`preset-btn ${isDirectorPreset ? 'active' : ''}`}
            onClick={() => { setDiscount(directorDiscount); setTerms(directorTerms); }}
          >
            Director Cap ({directorDiscount}%, {directorTerms})
          </button>
          <button
            type="button"
            className={`preset-btn ${isFastTrackPreset ? 'active' : ''}`}
            onClick={() => { setDiscount(fastTrackDiscount); setTerms(fastTrackTerms); }}
          >
            Fast-Track ({fastTrackDiscount}%, {fastTrackTerms})
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
        {/* Discount Slider */}
        <div className="slider-group">
          <div className="slider-header">
            <span>Discount</span>
            <span style={{ color: discount > dDirectorCap ? 'var(--ds-danger-text)' : 'var(--ds-success-text)', fontSize: '13px' }}>
              {discount}%
            </span>
          </div>
          <input
            type="range"
            min="5"
            max="35"
            step="1"
            value={discount}
            onChange={(e) => setDiscount(Number(e.target.value))}
            className="slider-input"
            aria-label="Counter-offer discount percentage"
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--ds-text-subtlest)' }}>
            <span>5%</span>
            <span>{dMax}% Auto</span>
            <span>{dDirectorCap}% Dir</span>
            <span>35%</span>
          </div>
        </div>

        {/* Payment Terms Selector */}
        <div className="slider-group">
          <div className="slider-header">
            <span>Payment Terms</span>
            <span style={{ color: terms !== stdTerms ? 'var(--ds-warning)' : 'var(--ds-success-text)', fontSize: '13px' }}>
              {terms}
            </span>
          </div>
          <select
            className="ads-select"
            value={terms}
            onChange={(e) => setTerms(e.target.value)}
            aria-label="Counter-offer payment terms"
          >
            <option value="Net-30">Net-30 (Standard Policy Floor)</option>
            <option value="Net-45">Net-45 (Director Concession)</option>
            <option value="Net-60">Net-60 (Treasury Exception)</option>
            <option value="Net-90">Net-90 (Policy Breach)</option>
          </select>
          <div style={{ fontSize: '10px', color: 'var(--ds-text-subtlest)' }}>
            Standard guardrail: {stdTerms}
          </div>
        </div>
      </div>

      {/* Live Financial Impact Delta Strip */}
      <div className="financial-impact-grid">
        <div className="financial-kpi">
          <span className="financial-kpi-label">
            <TrendingUp size={10} /> Annual Net Revenue
          </span>
          <strong className={annualRevenueSaved > 0 ? 'highlight-success' : annualRevenueSaved < 0 ? 'highlight-danger' : ''}>
            {annualRevenueSaved === 0 ? '$0' : `${fmtUsd(annualRevenueSaved)} / yr`}
          </strong>
          <span style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)' }}>
            {threeYearTcvSaved === 0 ? 'No change vs request' : `3-Yr TCV: ${fmtUsd(threeYearTcvSaved)}`}
          </span>
        </div>

        <div className="financial-kpi">
          <span className="financial-kpi-label">Gross Margin</span>
          <strong className={simMarginPct >= reqMarginPct ? 'highlight-success' : 'highlight-danger'}>
            {simMarginPct}%{marginPctDelta !== 0 ? ` (${marginPctDelta > 0 ? `+${marginPctDelta}` : marginPctDelta}%)` : ''}
          </strong>
          <span style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)' }}>
            ${Math.round(simMarginDollar).toLocaleString('en-US')}/yr net margin
          </span>
        </div>

        <div className="financial-kpi">
          <span className="financial-kpi-label">Cash Timing (DSO)</span>
          <strong style={{ color: dsoSavedDays > 0 ? 'var(--ds-success-text)' : dsoSavedDays < 0 ? 'var(--ds-danger-text)' : 'var(--ds-text)' }}>
            {dsoSavedDays > 0 ? `${dsoSavedDays}d faster` : dsoSavedDays < 0 ? `${Math.abs(dsoSavedDays)}d slower` : `${TERMS_DAYS[terms] ?? 30} days`}
          </strong>
          <span style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)' }}>
            {reqTerms} → {terms}
          </span>
        </div>
      </div>

      {/* Dynamic Simulated Outcome & Live Routing Bar */}
      <div className="sim-outcome-bar">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '12px', fontWeight: 600 }}>Simulated Score: {currentScore}/100</span>
            <span style={{ fontSize: '11px', color: 'var(--ds-text-subtlest)' }}>
              (−{discountPenalty} disc · −{termsPenalty} terms · −{incidentsPenalty} inc)
            </span>
          </div>
          <div style={{ fontSize: '11px', color: 'var(--ds-text-subtle)', display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
            <Route size={11} color="var(--ds-primary)" />
            <span>Route: <strong>{simRouteText}</strong></span>
          </div>
        </div>
        <div className={`badge-risk ${riskClass}`}>
          {riskLabel}
        </div>
      </div>

      <div style={{ marginBottom: '10px' }}>
        <label
          htmlFor="dealdesk-reviewer-note"
          style={{ display: 'block', fontSize: '11px', fontWeight: 600, color: 'var(--ds-text-subtle)', marginBottom: '4px' }}
        >
          Approver / Negotiation Note (Optional)
        </label>
        <input
          id="dealdesk-reviewer-note"
          type="text"
          className="ads-input"
          value={reviewerNote}
          onChange={(e) => setReviewerNote(e.target.value)}
          placeholder="e.g., Conditional on upfront annual billing or 3-year non-cancellable commitment"
          maxLength={280}
        />
      </div>

      {postResult && (
        <div
          role="status"
          style={{
            padding: '8px 10px',
            backgroundColor: postResult.ok ? 'var(--ds-success-subtle)' : 'var(--ds-danger-subtle)',
            color: postResult.ok ? 'var(--ds-success-text)' : 'var(--ds-danger-text)',
            borderRadius: '4px',
            fontSize: '12px',
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
        >
          {postResult.ok ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
          <span>{postResult.text}</span>
        </div>
      )}

      <button
        type="button"
        className={`btn-approve ${currentRisk !== 'HIGH' ? 'compliant' : ''}`}
        onClick={handlePostApproval}
        disabled={posting}
      >
        {posting ? (
          <>
            <RefreshCw size={13} className="spinner" style={{ width: '13px', height: '13px', border: 'none' }} />
            Posting Audit Rationale to Jira...
          </>
        ) : isUnchangedFromRequest ? (
          <>
            <Send size={13} />
            Record Escalation Audit ({discount}%, {terms})
          </>
        ) : (
          <>
            <Send size={13} />
            Post Counter-Offer ({discount}%, {terms}) & Record Audit
          </>
        )}
      </button>
    </div>
  );
}
