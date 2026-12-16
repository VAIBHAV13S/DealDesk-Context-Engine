# DealDesk Context Engine: 3-Minute Demo Video Recording Script

This document provides a production-ready, second-by-second recording guide matching **v3.1.0** for the Codegeist 2026 demo video.

---

## Video Specifications
* **Target Duration:** 2 minutes 50 seconds (under 3:00 hard limit)
* **Resolution:** 1080p (1920x1080) at 60fps
* **Audio:** Clear voiceover with subtle background tech track
* **Pacing:** Dynamic, clear transitions, no dead air

---

## Second-by-Second Video Guide

### 0:00 – 0:30 | Scene 1: The Problem & The Toggling Tax
* **Visual on Screen:**
  * Open the incoming Jira Service Management ticket (`CLSD-6`):
    * *Summary:* `Deal Request: Acme Global Corp - Cloud Enterprise 3-Year Renewal (28% Discount, Net-90)`
  * Fast cut showing 6–8 tabs: Confluence pricing guardrails, past renewal tickets, JQL searches, and contract redlines.
* **Voiceover:**
  > *"When an enterprise sales rep requests a 28% discount and Net-90 terms, the deal hits an immediate roadblock. Approvers across Finance, Legal, and RevOps spend days hunting down Confluence pricing policies, digging up historical concessions, and checking recent outages. This toggling tax turns a 5-minute approval into a quarter-end bottleneck."*

---

### 0:30 – 1:15 | Scene 2: Explainable Scorecard, Routing & Relationship Intelligence
* **Visual on Screen:**
  * Show the **DealDesk Context & Risk Scorecard** panel on `CLSD-6`.
  * Zoom in on **High Risk · 46/100**, **69.4% Gross Margin**, and the **"Score Breakdown"** table:
    * `100 - (32.5 discount + 22 terms + 0 incidents) = 46/100`
    * Plus `Historical Customer Precedent (+10% above 18% max)`.
  * Point out **Required Approvers**: `CFO & VP Finance`, `Treasury & VP Legal`, `VP Engineering`.
  * Click the **Policy** tab (or scroll to **Policy Compliance Matrix**) and click the live Confluence source link (`FY26 Global Deal Desk & Pricing Guardrails`).
  * Click the **Graph** tab (**Teamwork Graph Precedent**):
    * Point out the **Atlassian Teamwork Graph** badge & live `TWG Queries` telemetry.
    * Show the **Relationship Intelligence** grid (`01 Account` → `06 Escalation Target`) connecting `Acme Global Corp`, `DEAL-104, DEAL-82`, past approvers `David Vance, Sarah Jenkins`, the governing Confluence Policy, and `OPS-4421` (`Resolved`).
* **Voiceover:**
  > *"DealDesk Context Engine solves this directly inside Jira on Atlassian Forge. It computes a deterministic Compliance Score with a complete point-by-point explanation—showing exactly why this deal scored 46 out of 100 and routing it straight to CFO, Treasury, and VP Engineering. Using Atlassian Teamwork Graph curated queries, our Relationship Intelligence map connects Acme Corp's prior 15% and 18% deals, previous approvers, governing Confluence policy, and resolved P1 incident OPS-4421 in one view."*

---

### 1:15 – 2:05 | Scene 3: Rovo Copilot, Financial Impact Simulator & Audit Provenance
* **Visual on Screen:**
  * Open **Ask Rovo** (or click **+** next to **Agent sessions**) and select **"DealDesk Context Copilot"**.
  * Run starter: *"Review this deal request against our internal Pricing Guidelines"*.
  * Show Rovo executing `fetch-confluence-policy` and `query-customer-graph`, returning dynamic precedent variance and counter-offer guidance.
  * Return to the **Simulator** tab in the panel:
    * Click **"Director Cap (20%, Net-30)"** → show **Medium Risk (88/100)**, route dropping to **VP / Sales Director**, and financial KPIs jumping to **+$27,778/yr** net ACV (**+$83,333** 3-yr TCV), **72.5% (+3.1%)** margin, and **60d faster** cash timing.
    * Briefly click **"Fast-Track (15%, Net-30)"** to show **Low Risk (100/100)** (`RevOps Auto-Approve`, **+$45,139/yr**).
    * Type an optional **Approver / Negotiation Note** and click **"Post Counter-Offer & Record Audit"**.
  * Click the **Audit** tab and show the persisted `@forge/kvs` provenance record (Requester, Policy, Records Checked, Impact, Actor & `api.asUser()`), plus scroll to Jira's Activity comment.
* **Voiceover:**
  > *"Our assignable Rovo Agent evaluates live policies and precedent on demand. Approvers can test options in the Financial Impact Simulator: clicking the 20% Director Cap offer with Net-30 terms moves the deal out of CFO escalation, saves nearly $28,000 a year in annual revenue—$83,000 over three years—and accelerates cash collection by 60 days. One click logs a structured internal audit comment and immutable decision provenance record under the acting user's identity."*

---

### 2:05 – 2:40 | Scene 4: External Contract Review via Atlassian MCP (`rovo:mcp`)
* **Visual on Screen:**
  * Switch to Cursor or Claude Desktop reviewing an off-Jira MSA/order form draft (`Acme_Renewal_Agreement.md`).
  * Show `skill.md` and the connected `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29` MCP server.
  * Prompt the external AI to validate the 28% / Net-90 redline against Atlassian context; watch it call `fetch-confluence-policy`, `query-customer-graph`, and offer `post-audit-decision`.
* **Voiceover:**
  > *"With Atlassian's Forge MCP server (`rovo:mcp`) and our open-source skill file, Legal and Deal Desk teams reviewing contracts in Cursor or Claude Desktop can validate redlines against live Confluence rules and Jira history without switching tabs."*

---

### 2:40 – 3:00 | Scene 5: 1-Click Judge Onboarding & Close
* **Visual on Screen:**
  * Return to Jira issue view and highlight **"Initialize Demo Data"** / active live context strip.
  * Show multi-scenario test tickets (`CLSD-6`, Low Risk, Mid-Market) summary slide + Codegeist 2026 track & 3 bonus tracks (`Best Agents`, `Best Teamwork Graph`, `Best Atlassian MCP`).
* **Voiceover:**
  > *"Every judge sandbox works out of the box with 1-Click Demo Seeding. DealDesk Context Engine: explainable, relationship-aware, and auditable Deal Desk intelligence built for Codegeist 2026."*
