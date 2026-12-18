# DealDesk Context Engine: Detailed Demo Guide & Recording Script

This guide covers the **pre-recording environment checklist** and a structured **2m50s walkthrough script** aligned with the **production** UI, live Confluence policy, **Atlassian Teamwork Graph** telemetry, **DealDesk Context Copilot**, and **VS Code External MCP**.

---

## Part 1: Pre-Recording Readiness Checklist (Verify Before Hitting Record)

1. **Production Installation Only (Zero `[DEV]` Duplicate):**
   * Confirm `forge install list` shows only `production` on Jira and Confluence (`Up-to-date`).
2. **Jira Issue (`CLSD-6`) & Seeded Production KVS:**
   * Open `CLSD-6` (`Deal Request: Acme Global Corp - Cloud Enterprise 3-Year Renewal (28% Discount, Net-90)`).
   * Confirm the top strip shows **`Live Context Active · FY26 Global Deal Desk & Pricing Guardrails`** (seeded in production `@forge/kvs`).
   * Expand the **Overview** view and verify the **Graph** card displays the **`Atlassian Teamwork Graph`** badge with active `TWG Queries` telemetry.
   * *(Recommended)* Have 1–2 extra sample tickets open in another browser tab (e.g., Low-Risk 12% Net-30 Fast-Track and a past Acme `18% / Net-45` renewal) to briefly show dynamic multi-scenario scoring + live clickable Jira links.
3. **Confluence Policy Tab:**
   * Confirm clicking **`FY26 Global Deal Desk & Pricing Guardrails`** in the **Policy** card opens your live Confluence page cleanly.
4. **Rovo Agent Session:**
   * Confirm **Ask Rovo** (or **`+`** next to **Agent sessions**) opens **`DealDesk Context Copilot`** cleanly with conversation starters ready.
5. **External MCP Client (VS Code):**
   * Open `D:\D\DealDesk` in VS Code with **`Acme_Renewal_Agreement.md`** visible on the left and **Copilot Chat (Agent Mode)** on the right, confirming `dealdesk-mcp` is **Running** (`3 tools`: `fetch-confluence-policy`, `query-customer-graph`, `post-audit-decision`).

---

## Part 2: Video Specifications
* **Target Duration:** 2 minutes 45 seconds (under the 3:00 Codegeist limit)
* **Resolution:** 1920x1080 (1080p) at 60fps — zoom Jira to 110% if needed so numbers and tables read crisply.
* **Audio:** Clear narration matching the visual focus on screen.

---

## Part 3: Shot-by-Shot Walkthrough Script

### 0:00 – 0:25 | Scene 1: The Problem & Context Fragmentation
* **Screen:** Show incoming Jira Service Management request **`CLSD-6`** (`28% Discount, Net-90`, `$250k ACV`), quickly contrasting multiple open Confluence/JQL search tabs vs. collapsing down to one embedded Forge panel.
* **Narration:**
  > *"When an enterprise sales rep requests a 28% discount and Net-90 payment terms in Jira Service Management, Finance and Legal spend days hunting through Confluence policies, past renewal approvals, and support outages. DealDesk Context Engine eliminates that toggling tax natively inside Jira on Atlassian Forge."*

### 0:25 – 1:15 | Scene 2: Explainable Scorecard, Routing & Atlassian Teamwork Graph
* **Screen:**
  1. Zoom onto **DealDesk Context & Risk Scorecard** on `CLSD-6`:
     * Highlight **`High Risk · 46/100`**, KPI bar (`28%`, `Net-90`, `$250,000`, `69.4%`), and the **Score Breakdown** rows (`-32.5 pts` discount cap excess, `-22 pts` payment terms violation, `0 pts` open incidents, plus `Advisory` customer precedent).
     * Point out **Required Approvers**: `CFO & VP Finance`, `Treasury & VP Legal`.
  2. Click the **`Policy`** tab → click **`FY26 Global Deal Desk & Pricing Guardrails`** to jump directly to the live Confluence pricing table.
  3. Click the **`Graph`** tab → point out the **`Atlassian Teamwork Graph`** badge and `TWG Queries` telemetry, then trace the **Relationship Intelligence** grid (`01 Account` → `02 Prior Deals` → `03 Past Approvers` → `04 Confluence Policy` → `05 Incidents` → `06 Escalation Target`) and historical cards (`DEAL-104`, `DEAL-82`, `OPS-4421`).
* **Narration:**
  > *"Instead of an opaque AI score, DealDesk computes a deterministic 46 out of 100 rating with a transparent point-by-point breakdown and automatically routes escalation to CFO, Treasury, and Legal. In the Policy tab, terms diff live against our Confluence Guardrails page. And in Graph, curated Atlassian Teamwork Graph queries stitch Acme's prior 18% and 15% approvals, previous Finance approvers, governing policy, and resolved P1 incident OPS-4421 into one Relationship Intelligence map."*

### 1:15 – 2:00 | Scene 3: Financial Impact Simulator, Rovo Copilot & Audit Provenance
* **Screen:**
  1. Switch to **`Simulator`**:
     * Click **`Director Cap (20%, Net-30)`** → show **Simulated Score** rising to **`88/100` (`Medium Risk`)**, route narrowing to **`VP / Sales Director`**, and financial KPIs updating live (**`+$27,778 / yr`**, **`+$83,333` 3-Yr TCV**, **`72.5% (+3.1%)` margin**, **`60d faster` cash timing**).
     * Briefly click **`Fast-Track (15%, Net-30)`** (`100/100`, `Low Risk`, `RevOps Auto-Approve`, `+$45,139 / yr`).
     * Switch back to **`Director Cap (20%, Net-30)`**, type a brief **Approver / Negotiation Note** (e.g., *"Approved conditional on annual upfront billing"*), and click **`Post Counter-Offer (20%, Net-30) & Record Audit`**.
  2. Click **`Audit`** tab to show the persisted `@forge/kvs` provenance record (`Actor`, `api.asUser()`, `Policy`, `Records`, `Impact`), and scroll to Jira's **Activity** comment.
  3. Open **Ask Rovo** (or **`+`** next to **Agent sessions**) → **`DealDesk Context Copilot`** → run *"Review this deal request against our internal Pricing Guidelines"* and show tool execution.
* **Narration:**
  > *"Approvers simulate counter-offers right inside Jira. Selecting the 20% Director Cap with Net-30 terms drops CFO escalation, recovers nearly $28,000 a year in annual revenue—over $83,000 across the 3-year contract—and accelerates cash collection by 60 days. Recording the audit writes a JSM internal note under the user's identity and saves full governance provenance in Forge KVS, backed by our assignable Rovo Context Copilot."*

### 2:00 – 2:45 | Scene 4: External Contract Redlines via Atlassian MCP (`rovo:mcp`) & Close
* **Screen:**
  1. Switch to **VS Code**: show **`Acme_Renewal_Agreement.md`** open alongside Copilot Chat (**Agent Mode**) connected via `.vscode/mcp.json` (`dealdesk-mcp`).
  2. Show the live MCP execution calling `fetch-confluence-policy`, `query-customer-graph`, and `post-audit-decision`, flagging the 28% / Net-90 breaches, computing `$284,722` counter-offer ACV, and returning the confirmed Jira comment ID on `CLSD-6`.
  3. Switch back to Jira (`CLSD-6`) showing the compact **Live Context Active** strip (`Initialize Demo Data` onboarding story) and end cleanly.
* **Narration:**
  > *"Finally, because DealDesk exposes its three core tools over Atlassian's Forge MCP server (`rovo:mcp`), Legal and Sales Engineering teams can evaluate draft order forms like Acme_Renewal_Agreement.md directly inside VS Code or Claude Desktop via OAuth 2.1—pulling live Confluence caps and Jira history and writing audit verdicts straight back to CLSD-6. With 1-click demo initialization for empty sandboxes, DealDesk Context Engine delivers explainable, relationship-aware Deal Desk intelligence across Atlassian and external AI workflows."*
