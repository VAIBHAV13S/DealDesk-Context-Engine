/**
 * DealDesk Context Engine - Deterministic Risk, Routing, Explainability & Financial Engine
 * Combines mathematical margin/TCO impact with Atlassian Teamwork Graph context.
 */

// Configurable weights for risk scoring algorithm
export const SCORING_WEIGHTS = {
  discount: 2.5,
  terms: 1.0,
  incidents: 12.0
};

// Payment term penalties (points deducted)
export const TERMS_PENALTY = {
  'Net-15': 0,
  'Net-30': 0,
  'Net-45': 5,
  'Net-60': 10,
  'Net-90': 22,
  'Net-120': 35
};

// Numeric DSO days mapped from payment terms
export const TERMS_DAYS = {
  'Net-15': 15,
  'Net-30': 30,
  'Net-45': 45,
  'Net-60': 60,
  'Net-90': 90,
  'Net-120': 120
};

/**
 * Computes working-capital penalty respecting the active policy's standard payment terms.
 */
export function computeTermsPenalty(normalizedTerms, standardPaymentTerms = 'Net-30') {
  const reqDays = TERMS_DAYS[normalizedTerms];
  const stdDays = TERMS_DAYS[standardPaymentTerms] ?? 30;
  if (reqDays !== undefined && reqDays <= stdDays) {
    return 0;
  }
  return TERMS_PENALTY[normalizedTerms] !== undefined ? TERMS_PENALTY[normalizedTerms] : 15;
}

/**
 * Shared deterministic risk classification used by both main scorecard and simulator.
 */
export function classifyRisk(score, requestedDiscount, normalizedTerms, dMax, dDirectorCap, standardPaymentTerms = 'Net-30') {
  const stdDays = TERMS_DAYS[standardPaymentTerms] ?? 30;
  const reqDays = TERMS_DAYS[normalizedTerms] ?? 30;
  const severeTermsBreach = reqDays > stdDays && (normalizedTerms === 'Net-90' || normalizedTerms === 'Net-120');

  if (score < 50 || requestedDiscount > dDirectorCap || severeTermsBreach) {
    return {
      riskLevel: 'HIGH',
      riskBadge: '🔴 High Risk',
      approvalTier: 'CFO & VP Legal Escalation Required',
      primaryWarning: requestedDiscount > dDirectorCap
        ? `Requested discount (${requestedDiscount}%) exceeds Director Cap (${dDirectorCap}%).`
        : `Payment terms (${normalizedTerms}) violate working capital policy.`
    };
  }
  if (score < 80 || requestedDiscount > dMax) {
    return {
      riskLevel: 'MEDIUM',
      riskBadge: '🟡 Medium Risk',
      approvalTier: 'Sales Director Approval Required',
      primaryWarning: requestedDiscount > dMax
        ? `Discount (${requestedDiscount}%) is above Auto-Approval floor (${dMax}%) but within Director limit.`
        : `Composite risk score (${score}/100) requires Sales Director review.`
    };
  }
  return {
    riskLevel: 'LOW',
    riskBadge: '🟢 Low Risk',
    approvalTier: 'Fast-Track Eligible (Auto-Approve)',
    primaryWarning: null
  };
}

/**
 * Computes policy-driven escalation routing targets based on discount, terms, SLA, and precedent.
 */
export function computeApprovalRouting({
  requestedDiscount = 20,
  paymentTerms = 'Net-30',
  customSla = 'Standard 99.9% SLA',
  policyRule,
  historicalDeals = []
}) {
  const effectivePolicy = policyRule || {
    tier: 'Enterprise',
    maxAutoApprovalDiscount: 15,
    maxDirectorCapDiscount: 20,
    standardPaymentTerms: 'Net-30'
  };
  const dMax = effectivePolicy.maxAutoApprovalDiscount ?? 15;
  const dDirectorCap = effectivePolicy.maxDirectorCapDiscount ?? 20;
  const normalizedTerms = (paymentTerms || 'Net-30').trim();
  const routes = [];

  const pastApprover = historicalDeals.find(d => d.approver)?.approver || null;

  const isProcurement = /cloud infrastructure|saas software|consulting services/i.test(effectivePolicy.tier || '');

  if (requestedDiscount > dDirectorCap) {
    routes.push({
      role: isProcurement ? 'CFO & VP Procurement' : 'CFO & VP Finance',
      ownerHint: isProcurement ? 'Executive Procurement Approver' : 'Executive Finance Approver',
      reason: `Discount (${requestedDiscount}%) exceeds Director Cap (${dDirectorCap}%)`,
      urgency: 'high'
    });
  } else if (requestedDiscount > dMax) {
    routes.push({
      role: isProcurement ? 'VP / Procurement Director' : 'VP / Sales Director',
      ownerHint: pastApprover || (isProcurement ? 'Procurement Director' : 'Regional Sales Director'),
      reason: `Discount (${requestedDiscount}%) exceeds Auto-Approve (${dMax}%) within Director Cap (${dDirectorCap}%)`,
      urgency: 'medium'
    });
  }

  const stdTerms = effectivePolicy.standardPaymentTerms || 'Net-30';
  const stdDays = TERMS_DAYS[stdTerms] ?? 30;
  const reqDays = TERMS_DAYS[normalizedTerms] ?? 30;

  if (reqDays > stdDays && (normalizedTerms === 'Net-60' || normalizedTerms === 'Net-90' || normalizedTerms === 'Net-120')) {
    routes.push({
      role: 'Treasury & VP Legal',
      ownerHint: 'Commercial Legal & Treasury',
      reason: `Payment terms (${normalizedTerms}) exceed ${stdTerms} policy ceiling`,
      urgency: 'high'
    });
  } else if (reqDays > stdDays && normalizedTerms === 'Net-45') {
    routes.push({
      role: 'Commercial Finance Director',
      ownerHint: pastApprover || 'Finance Director',
      reason: `Net-45 working capital concession (above ${stdTerms} standard)`,
      urgency: 'medium'
    });
  }

  if (String(customSla || '').includes('99.99%')) {
    routes.push({
      role: 'VP Engineering',
      ownerHint: 'Reliability & Cloud Ops Lead',
      reason: 'Custom 99.99% uptime SLA commitment',
      urgency: 'medium'
    });
  }

  if (routes.length === 0) {
    return {
      fastTrackEligible: true,
      primaryApprover: 'RevOps Auto-Approve',
      routeSummary: `Auto-Approve eligible under ${effectivePolicy.tier || 'Enterprise'} guidelines`,
      routes: [
        {
          role: 'RevOps Auto-Approve',
          ownerHint: 'Automated Fast-Track',
          reason: `Within ${dMax}% cap & ${effectivePolicy.standardPaymentTerms || 'Net-30'} terms`,
          urgency: 'low'
        }
      ]
    };
  }

  return {
    fastTrackEligible: false,
    primaryApprover: routes[0].role,
    routeSummary: routes.map(r => r.role).join(' + '),
    routes
  };
}

/**
 * Computes deterministic financial comparison between requested deal terms and a counter-offer.
 */
export function calculateFinancialComparison({
  requestedDiscount = 28,
  counterDiscount = 20,
  requestedTerms = 'Net-90',
  counterTerms = 'Net-30',
  annualContractValue = 250000,
  contractYears = 3,
  baselineGrossMargin = 0.78
}) {
  const safeReqDiscount = Math.max(0, Math.min(95, Number(requestedDiscount) || 0));
  const safeCounterDiscount = Math.max(0, Math.min(95, Number(counterDiscount) || 0));
  const safeAcv = Math.max(1, Number(annualContractValue) || 150000);

  // Anchor underlying list price to the deal's requested net ACV
  const listPrice = safeAcv / (1 - safeReqDiscount / 100);
  const estimatedCost = listPrice * (1 - baselineGrossMargin);

  const requestedNetAcv = listPrice * (1 - safeReqDiscount / 100);
  const requestedMarginDollar = requestedNetAcv - estimatedCost;
  const requestedMarginPct = Math.round((requestedMarginDollar / requestedNetAcv) * 1000) / 10;

  const counterNetAcv = listPrice * (1 - safeCounterDiscount / 100);
  const counterMarginDollar = counterNetAcv - estimatedCost;
  const counterMarginPct = Math.round((counterMarginDollar / counterNetAcv) * 1000) / 10;

  const annualRevenueDelta = Math.round(counterNetAcv - requestedNetAcv);
  const threeYearTcvDelta = Math.round(annualRevenueDelta * contractYears);
  const marginPctDelta = Math.round((counterMarginPct - requestedMarginPct) * 10) / 10;

  const reqDays = TERMS_DAYS[(requestedTerms || 'Net-30').trim()] ?? 30;
  const counterDays = TERMS_DAYS[(counterTerms || 'Net-30').trim()] ?? 30;
  const cashFlowDaysAccelerated = reqDays - counterDays;

  return {
    listPrice: Math.round(listPrice),
    contractYears,
    requested: {
      discount: safeReqDiscount,
      terms: requestedTerms || 'Net-30',
      netAcv: Math.round(requestedNetAcv),
      marginDollar: Math.round(requestedMarginDollar),
      marginPct: requestedMarginPct,
      dsoDays: reqDays
    },
    counter: {
      discount: safeCounterDiscount,
      terms: counterTerms || 'Net-30',
      netAcv: Math.round(counterNetAcv),
      marginDollar: Math.round(counterMarginDollar),
      marginPct: counterMarginPct,
      dsoDays: counterDays
    },
    delta: {
      annualRevenueSaved: annualRevenueDelta,
      threeYearTcvSaved: threeYearTcvDelta,
      marginPctGain: marginPctDelta,
      cashFlowDaysAccelerated
    }
  };
}

/**
 * Computes deterministic Compliance Score S in [0, 100] with explainable factor breakdown,
 * escalation routing, and financial delta.
 */
export function calculateDealScorecard({
  requestedDiscount = 20,
  paymentTerms = 'Net-30',
  customSla = 'Standard 99.9% SLA',
  policyRule,
  linkedIncidents = [],
  historicalDeals = [],
  openIncidentsOverride,
  annualContractValue = 150000
}) {
  const effectivePolicy = policyRule || {
    tier: 'Enterprise',
    acvRange: '$200,000+',
    maxAutoApprovalDiscount: 15,
    maxDirectorCapDiscount: 20,
    cfoEscalationDiscount: 20,
    standardPaymentTerms: 'Net-30'
  };

  const dMax = effectivePolicy.maxAutoApprovalDiscount;
  const dDirectorCap = effectivePolicy.maxDirectorCapDiscount;
  const safeDiscount = Math.max(0, Math.min(95, Number(requestedDiscount) || 0));
  const safeAcv = Math.max(1, Number(annualContractValue) || 150000);

  // 1. Discount penalty component
  const excessDiscount = Math.max(0, safeDiscount - dMax);
  const discountPenalty = Math.round(SCORING_WEIGHTS.discount * excessDiscount * 10) / 10;

  // 2. Terms penalty component (respects live policy Standard Payment Terms)
  const normalizedTerms = (paymentTerms || 'Net-30').trim();
  const standardTerms = effectivePolicy.standardPaymentTerms || 'Net-30';
  const rawTermsPenalty = computeTermsPenalty(normalizedTerms, standardTerms);
  const termsPenalty = Math.round(SCORING_WEIGHTS.terms * rawTermsPenalty * 10) / 10;

  // 3. Open Incidents penalty component (from Teamwork Graph)
  const openIncidentsCount = Number.isInteger(openIncidentsOverride)
    ? Math.max(0, openIncidentsOverride)
    : linkedIncidents.filter(inc => inc.status !== 'Resolved' && inc.status !== 'Closed').length;
  const incidentsPenalty = Math.round(SCORING_WEIGHTS.incidents * openIncidentsCount * 10) / 10;

  // Calculate composite score clamped to [0, 100]
  const rawScore = 100 - (discountPenalty + termsPenalty + incidentsPenalty);
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  // Historical precedent comparison (explainability & advisory variance)
  const historicDiscounts = (historicalDeals || [])
    .map(d => Number(d.discount))
    .filter(n => Number.isFinite(n) && n >= 0);
  const maxHistoricalDiscount = historicDiscounts.length > 0 ? Math.max(...historicDiscounts) : null;
  const precedentDeviation = maxHistoricalDiscount !== null
    ? Math.round((safeDiscount - maxHistoricalDiscount) * 10) / 10
    : null;

  // Explainable decision breakdown
  const riskBreakdown = [
    {
      id: 'discount',
      factor: 'Discount vs Policy Cap',
      detail: excessDiscount > 0
        ? `${safeDiscount}% vs ${dMax}% auto-cap (+${excessDiscount}% excess @ ${SCORING_WEIGHTS.discount} pts/%)`
        : `${safeDiscount}% within ${dMax}% auto-approval cap`,
      pointsImpact: discountPenalty > 0 ? -discountPenalty : 0,
      severity: safeDiscount > dDirectorCap ? 'high' : excessDiscount > 0 ? 'medium' : 'ok',
      rule: `${effectivePolicy.tier} Discount Matrix`
    },
    {
      id: 'terms',
      factor: 'Payment Terms Policy',
      detail: termsPenalty > 0
        ? `${normalizedTerms} vs ${effectivePolicy.standardPaymentTerms || 'Net-30'} standard`
        : `${normalizedTerms} meets ${effectivePolicy.standardPaymentTerms || 'Net-30'} standard`,
      pointsImpact: termsPenalty > 0 ? -termsPenalty : 0,
      severity: normalizedTerms === 'Net-90' || normalizedTerms === 'Net-120' ? 'high' : termsPenalty > 0 ? 'medium' : 'ok',
      rule: 'Working Capital Policy'
    },
    {
      id: 'incidents',
      factor: 'Operational Incidents',
      detail: openIncidentsCount > 0
        ? `${openIncidentsCount} open SLA incident(s) detected (@ ${SCORING_WEIGHTS.incidents} pts each)`
        : `${linkedIncidents.length > 0 ? `${linkedIncidents.length} resolved, ` : ''}0 open incidents`,
      pointsImpact: incidentsPenalty > 0 ? -incidentsPenalty : 0,
      severity: openIncidentsCount > 0 ? 'high' : 'ok',
      rule: 'Teamwork Graph Health'
    },
    {
      id: 'precedent',
      factor: 'Historical Customer Precedent',
      detail: maxHistoricalDiscount === null
        ? 'No historical precedent records linked'
        : precedentDeviation > 0
        ? `+${precedentDeviation}% above ${maxHistoricalDiscount}% max historical discount`
        : `${safeDiscount}% aligns with ${maxHistoricalDiscount}% historical max`,
      pointsImpact: 0,
      severity: precedentDeviation > 5 ? 'medium' : 'ok',
      rule: 'Account Precedent Baseline',
      advisory: true
    }
  ];

  const formulaSummary = `100 - (${discountPenalty} discount + ${termsPenalty} terms + ${incidentsPenalty} incidents) = ${score}/100`;

  // Risk categorization via shared classifier
  const { riskLevel, riskBadge, approvalTier, primaryWarning } = classifyRisk(
    score,
    safeDiscount,
    normalizedTerms,
    dMax,
    dDirectorCap,
    standardTerms
  );

  // Policy-driven escalation routing
  const approvalRouting = computeApprovalRouting({
    requestedDiscount: safeDiscount,
    paymentTerms: normalizedTerms,
    customSla,
    policyRule: effectivePolicy,
    historicalDeals
  });

  // Recommended compliant counter-offer (within Director Cap + policy Standard Terms)
  const recommendedDiscount = Math.min(safeDiscount, dDirectorCap);
  const recommendedTerms = standardTerms;
  const simulatedCounterScore = Math.max(0, Math.min(100, Math.round(
    100 - (
      SCORING_WEIGHTS.discount * Math.max(0, recommendedDiscount - dMax) +
      SCORING_WEIGHTS.terms * computeTermsPenalty(recommendedTerms, standardTerms) +
      incidentsPenalty
    )
  )));
  const counterClassification = classifyRisk(
    simulatedCounterScore,
    recommendedDiscount,
    recommendedTerms,
    dMax,
    dDirectorCap,
    standardTerms
  );

  // Financial comparison (Requested vs Director-Cap Counter-Offer)
  const financialImpact = calculateFinancialComparison({
    requestedDiscount: safeDiscount,
    counterDiscount: recommendedDiscount,
    requestedTerms: normalizedTerms,
    counterTerms: recommendedTerms,
    annualContractValue: safeAcv
  });

  return {
    score,
    riskLevel,
    riskBadge,
    approvalTier,
    primaryWarning,
    formulaSummary,
    riskBreakdown,
    approvalRouting,
    financialImpact,
    scoringWeights: SCORING_WEIGHTS,
    penalties: {
      discountPenalty,
      termsPenalty,
      incidentsPenalty
    },
    metrics: {
      requestedDiscount: safeDiscount,
      maxAutoApprovalDiscount: dMax,
      maxDirectorCapDiscount: dDirectorCap,
      paymentTerms: normalizedTerms,
      standardPaymentTerms: effectivePolicy.standardPaymentTerms,
      openIncidentsCount,
      annualContractValue: safeAcv,
      listPrice: financialImpact.listPrice,
      netGrossMarginPct: financialImpact.requested.marginPct,
      netGrossMarginDollar: financialImpact.requested.marginDollar
    },
    counterOffer: {
      recommendedDiscount,
      recommendedTerms,
      simulatedScore: simulatedCounterScore,
      simulatedRisk: counterClassification.riskLevel,
      fastTrackDiscount: Math.min(safeDiscount, dMax),
      fastTrackTerms: recommendedTerms
    }
  };
}

/**
 * Simulates real-time score, routing, breakdown, and financial delta as sliders move.
 */
export function simulateCounterOffer(discount, terms, policyRule, acv = 150000, openIncidentsCount = 0, options = {}) {
  const scorecard = calculateDealScorecard({
    requestedDiscount: parseFloat(discount),
    paymentTerms: terms,
    customSla: options.customSla,
    policyRule,
    historicalDeals: options.historicalDeals || [],
    openIncidentsOverride: openIncidentsCount,
    annualContractValue: acv
  });

  if (options.baselineDiscount !== undefined || options.baselineTerms !== undefined) {
    scorecard.vsRequestedImpact = calculateFinancialComparison({
      requestedDiscount: options.baselineDiscount ?? scorecard.metrics.requestedDiscount,
      counterDiscount: scorecard.metrics.requestedDiscount,
      requestedTerms: options.baselineTerms ?? scorecard.metrics.paymentTerms,
      counterTerms: scorecard.metrics.paymentTerms,
      annualContractValue: acv
    });
  }

  return scorecard;
}
