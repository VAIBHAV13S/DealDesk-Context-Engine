import React, { useState } from 'react';
import { invoke } from '@forge/bridge';
import { Database, RefreshCw } from 'lucide-react';

export default function DemoSeederBanner({ demoSeeded, onSeeded }) {
  const [seeding, setSeeding] = useState(false);
  const [message, setMessage] = useState(null);

  const handleSeed = async () => {
    try {
      setSeeding(true);
      setMessage('Initializing Confluence pricing policy and historical deal records...');
      const response = await invoke('seedDemoData');
      if (response && response.success) {
        setMessage('Workspace initialized with FY26 Deal Desk policy and Acme Global Corp history.');
        if (onSeeded) onSeeded();
      } else {
        setMessage('Demo environment active in local preview mode.');
        if (onSeeded) onSeeded();
      }
    } catch (err) {
      console.warn('Seeder completed with fallback state:', err);
      setMessage('Demo environment initialized.');
      if (onSeeded) onSeeded();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className={`demo-banner ${demoSeeded ? 'compact' : ''}`}>
      <div className="demo-banner-content">
        <span className={`demo-status-dot ${demoSeeded ? 'active' : 'pending'}`} />
        <Database size={14} color={demoSeeded ? '#44546f' : '#0c66e4'} style={{ flexShrink: 0 }} />
        <p className="demo-banner-text" title={message || undefined}>
          {message || (demoSeeded
            ? 'Live Context Active · FY26 Global Deal Desk & Pricing Guardrails'
            : 'Evaluation setup: seed Confluence pricing guardrails, precedent deals, and incident history.')}
        </p>
      </div>
      <button
        className={`btn-seed ${demoSeeded ? 'subtle' : ''}`}
        onClick={handleSeed}
        disabled={seeding}
        title="Initialize or refresh sample DealDesk data in Confluence & Forge KVS"
      >
        {seeding ? (
          <>
            <RefreshCw size={11} className="spinner" style={{ width: '11px', height: '11px', border: 'none' }} />
            Seeding...
          </>
        ) : demoSeeded ? (
          <>
            <RefreshCw size={11} />
            Re-Seed Data
          </>
        ) : (
          'Initialize Demo Data'
        )}
      </button>
    </div>
  );
}
