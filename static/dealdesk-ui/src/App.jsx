import React, { useState, useEffect } from 'react';
import { invoke, view } from '@forge/bridge';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import DemoSeederBanner from './components/DemoSeederBanner.jsx';
import RiskHeader from './components/RiskHeader.jsx';
import PolicyCheckTable from './components/PolicyCheckTable.jsx';
import GraphPrecedent from './components/GraphPrecedent.jsx';
import WhatIfSimulator from './components/WhatIfSimulator.jsx';
import AuditTrailCard from './components/AuditTrailCard.jsx';
import { RefreshCw, LayoutDashboard, FileSpreadsheet, GitBranch, Sliders, FileCheck2 } from 'lucide-react';

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all', 'policy', 'graph', 'simulator'
  const [error, setError] = useState(null);
  const [simDiscount, setSimDiscount] = useState(null);
  const [simTerms, setSimTerms] = useState(null);

  const syncSimulatorDefaults = (payload) => {
    setSimDiscount(prev => (prev === null || payload?.issueKey !== data?.issueKey)
      ? (payload?.dealTerms?.requestedDiscount ?? 28)
      : prev);
    setSimTerms(prev => (prev === null || payload?.issueKey !== data?.issueKey)
      ? (payload?.dealTerms?.paymentTerms ?? 'Net-90')
      : prev);
  };

  const fetchScorecard = async () => {
    let timeoutId;
    try {
      setLoading(true);
      setError(null);
      let detectedKey = 'CLSD-6';
      try {
        const ctx = await view.getContext();
        if (ctx?.extension?.issue?.key) {
          detectedKey = ctx.extension.issue.key;
        }
      } catch (e) {
        console.info('Context detection note:', e);
      }

      const timeoutPromise = new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error('Scorecard resolver timed out after 12s')), 12000);
      });

      const res = await Promise.race([
        invoke('getDealScorecard', { issueKey: detectedKey }),
        timeoutPromise
      ]);
      setData(res);
      syncSimulatorDefaults(res);
    } catch (err) {
      console.warn('Bridge invoke fallback mode active (e.g. running in local preview or sandbox):', err);
      setError(err?.message || 'Live Forge resolver unavailable — showing offline preview');
      let detectedKey = 'CLSD-6';
      try {
        const ctx = await view.getContext();
        if (ctx?.extension?.issue?.key) detectedKey = ctx.extension.issue.key;
      } catch (e) {}
      const fallbackData = {
        issueKey: detectedKey,
        demoSeeded: false,
        confluencePolicyUrl: null,
        dealTerms: {
          policyDomain: 'Deal Desk',
          customerName: 'Acme Global Corp',
          requestedDiscount: 28,
          paymentTerms: 'Net-90',
          dealTier: 'Enterprise',
          annualContractValue: 250000,
          customSla: '99.99% with 15-min response'
        },
        policyRule: {
          tier: 'Enterprise',
          acvRange: '$200,000+',
          maxAutoApprovalDiscount: 15,
          maxDirectorCapDiscount: 20,
          cfoEscalationDiscount: 20,
          standardPaymentTerms: 'Net-30',
          slaFloor: '99.9%',
          _confluencePageTitle: 'FY26 Global Deal Desk & Pricing Guardrails'
        },
        graphContext: {
          customerName: 'Acme Global Corp',
          graphSource: 'DEMO_PRECEDENTS_ENGINE',
          accountOwner: 'Sarah Jenkins (VP Enterprise Sales)',
          historicalDeals: [
            { key: 'DEAL-104', summary: 'FY25 Renewal & Expansion', discount: 18, terms: 'Net-45', approver: 'David Vance (Director)', date: '11 mos ago' },
            { key: 'DEAL-82', summary: 'Initial Cloud Migration', discount: 15, terms: 'Net-30', approver: 'Sarah Jenkins (VP)', date: '2 yrs ago' }
          ],
          linkedIncidents: [
            { key: 'OPS-4421', summary: 'P1 Production Outage - Acme Latency Breach', status: 'Resolved', severity: 'Critical' }
          ]
        },
        scorecard: {
          score: 46,
          riskLevel: 'HIGH',
          riskBadge: '🔴 High Risk',
          approvalTier: 'CFO & VP Legal Escalation Required',
          primaryWarning: 'Requested discount (28%) exceeds Director Cap (20%).',
          formulaSummary: '100 - (32.5 discount + 22 terms + 0 incidents) = 46/100',
          riskBreakdown: [
            { id: 'discount', factor: 'Discount vs Policy Cap', detail: '28% vs 15% auto-cap (+13% excess @ 2.5 pts/%)', pointsImpact: -32.5, severity: 'high' },
            { id: 'terms', factor: 'Payment Terms Policy', detail: 'Net-90 vs Net-30 standard', pointsImpact: -22, severity: 'high' },
            { id: 'incidents', factor: 'Operational Incidents', detail: '1 resolved, 0 open incidents', pointsImpact: 0, severity: 'ok' },
            { id: 'precedent', factor: 'Historical Customer Precedent', detail: '+10% above 18% max historical discount', pointsImpact: 0, severity: 'medium', advisory: true }
          ],
          approvalRouting: {
            fastTrackEligible: false,
            primaryApprover: 'CFO & VP Finance',
            routeSummary: 'CFO & VP Finance + Treasury & VP Legal + VP Engineering',
            routes: [
              { role: 'CFO & VP Finance', reason: 'Discount (28%) exceeds Director Cap (20%)', urgency: 'high' },
              { role: 'Treasury & VP Legal', reason: 'Payment terms (Net-90) exceed Net-45 ceiling', urgency: 'high' },
              { role: 'VP Engineering', reason: 'Custom 99.99% uptime SLA commitment', urgency: 'medium' }
            ]
          },
          scoringWeights: { discount: 2.5, terms: 1.0, incidents: 12.0 },
          metrics: {
            requestedDiscount: 28,
            maxAutoApprovalDiscount: 15,
            maxDirectorCapDiscount: 20,
            paymentTerms: 'Net-90',
            standardPaymentTerms: 'Net-30',
            openIncidentsCount: 0,
            annualContractValue: 250000,
            listPrice: 347222,
            netGrossMarginPct: 69.4,
            netGrossMarginDollar: 173611
          },
          counterOffer: {
            recommendedDiscount: 20,
            recommendedTerms: 'Net-30',
            simulatedScore: 88,
            simulatedRisk: 'MEDIUM',
            fastTrackDiscount: 15,
            fastTrackTerms: 'Net-30'
          }
        },
        auditTrail: []
      };
      setData(fallbackData);
      syncSimulatorDefaults(fallbackData);
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScorecard();
  }, []);

  if (loading && !data) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <span>Evaluating deal terms against Confluence policies & Teamwork Graph...</span>
      </div>
    );
  }

  return (
    <ErrorBoundary onReset={fetchScorecard}>
      <div className="dealdesk-container">
        {/* 1-Click Judge Onboarding Seeder */}
        <DemoSeederBanner
          demoSeeded={data?.demoSeeded}
          onSeeded={fetchScorecard}
        />

        {error && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            padding: '7px 11px',
            borderRadius: '6px',
            backgroundColor: '#fff7d6',
            border: '1px solid #f8e6a0',
            fontSize: '11px',
            color: '#a54800'
          }}>
            <span>Preview mode active ({error})</span>
            <button
              type="button"
              onClick={fetchScorecard}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                border: '1px solid #d97706',
                background: '#ffffff',
                color: '#a54800',
                borderRadius: '4px',
                padding: '2px 8px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={10} /> Retry
            </button>
          </div>
        )}

        {/* Main Scorecard Header */}
        <RiskHeader
          issueKey={data?.issueKey}
          dealTerms={data?.dealTerms}
          scorecard={data?.scorecard}
        />

        {/* Single-line Segmented Navigation */}
        <div className="tab-navigation">
          <button
            className={`tab-btn ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            <LayoutDashboard size={12} />
            <span>Overview</span>
          </button>
          <button
            className={`tab-btn ${activeTab === 'policy' ? 'active' : ''}`}
            onClick={() => setActiveTab('policy')}
          >
            <FileSpreadsheet size={12} />
            <span>Policy</span>
          </button>
          <button
            className={`tab-btn ${activeTab === 'graph' ? 'active' : ''}`}
            onClick={() => setActiveTab('graph')}
          >
            <GitBranch size={12} />
            <span>Graph</span>
          </button>
          <button
            className={`tab-btn ${activeTab === 'simulator' ? 'active' : ''}`}
            onClick={() => setActiveTab('simulator')}
          >
            <Sliders size={12} />
            <span>Simulator</span>
          </button>
          <button
            className={`tab-btn ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            <FileCheck2 size={12} />
            <span>Audit ({data?.auditTrail?.length || 0})</span>
          </button>
        </div>

        {/* Tab Contents */}
        {(activeTab === 'all' || activeTab === 'policy') && (
          <PolicyCheckTable
            dealTerms={data?.dealTerms}
            policyRule={data?.policyRule}
            confluencePolicyUrl={data?.confluencePolicyUrl}
            approvalRouting={data?.scorecard?.approvalRouting}
          />
        )}

        {(activeTab === 'all' || activeTab === 'graph') && (
          <GraphPrecedent
            graphContext={data?.graphContext}
            approvalRouting={data?.scorecard?.approvalRouting}
          />
        )}

        {(activeTab === 'all' || activeTab === 'simulator') && (
          <WhatIfSimulator
            issueKey={data?.issueKey}
            scorecard={data?.scorecard}
            dealTerms={data?.dealTerms}
            policyRule={data?.policyRule}
            graphContext={data?.graphContext}
            discount={simDiscount ?? (data?.dealTerms?.requestedDiscount ?? 28)}
            terms={simTerms ?? (data?.dealTerms?.paymentTerms ?? 'Net-90')}
            onDiscountChange={setSimDiscount}
            onTermsChange={setSimTerms}
            onDecisionPosted={fetchScorecard}
          />
        )}

        {(activeTab === 'all' || activeTab === 'audit') && (
          <AuditTrailCard
            issueKey={data?.issueKey}
            requesterName={data?.dealTerms?.requesterName}
            auditTrail={data?.auditTrail || []}
          />
        )}
      </div>
    </ErrorBoundary>
  );
}
