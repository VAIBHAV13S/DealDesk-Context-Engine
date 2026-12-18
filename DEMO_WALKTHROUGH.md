# DealDesk Context Engine: 3-Beat Story & Demo Guide

This guide structures the video around **one crisp narrative** — opening with the outcome in the first 10 seconds, showing a clean **1-slide architecture**, and moving through **three tight beats** (Scorecard → Live Policy Edit → Simulator + Workflow Loop), followed by compact **20-second** Rovo and External MCP showcases.

---

## Pre-Recording Readiness Checklist

1. **Production Only:** Run `forge install list` and confirm only `production` (`one-atlas-zoum.atlassian.net` Jira + Confluence) is installed.
2. **Seeded Sandbox & Live Confluence Pages:** Click **`Initialize Demo Data`** on `CLSD-6` so both **`FY26 Global Deal Desk & Pricing Guardrails`** and **`FY26 Vendor & Procurement Approval Guardrails`** exist in Confluence and `CLSD-6` shows the **`Atlassian Teamwork Graph`** badge.
3. **Live Trigger Ready:** Be ready to create a fresh ticket on camera (or keep a newly auto-triaged ticket handy) showing the `avi:jira:created:issue` comment & `dealdesk-high-risk` labels applied automatically.
4. **Live Policy Tab Ready:** Keep **`FY26 Global Deal Desk & Pricing Guardrails`** open in a second browser tab ready to edit Enterprise Director Cap (`20%` → `30%`).
5. **External MCP Ready:** Open `D:\D\DealDesk` in VS Code with **`Acme_Renewal_Agreement.md`** + **Copilot Agent Mode** (`dealdesk-mcp` Running) ready to go.

---

## Video Structure (2m 45s Total · 1080p)

### 0:00 – 0:12 | Hook: Outcome First
* **On Screen:** Create or open an incoming JSM ticket (`Deal Request: Acme Global Corp - 28% Discount, Net-90, $250k ACV`) — cut straight to Jira showing the **`dealdesk-high-risk`** label and automated triage comment already posted by the `avi:jira:created:issue` trigger.
* **Voiceover:**
  > *"A 28% discount request arrives in Jira Service Management. Seconds later—before a human even opens the ticket—DealDesk Context Engine scores it against live Confluence policy, labels the risk, and posts an auditable scorecard automatically."*

---

### 0:12 – 0:30 | One-Slide Architecture
* **On Screen:** One clean architecture slide illustrating **One Policy & Teamwork Graph Engine** feeding four native Forge surfaces:
  1. **Proactive Forge Trigger (`avi:jira:created:issue`)**
  2. **Jira Custom UI Scorecard (`Overview` / `Policy` / `Graph` / `Simulator` / `Audit`)**
  3. **Assignable Rovo Agent (`rovo:agent`)**
  4. **External OAuth 2.1 MCP Server (`rovo:mcp`)**
* **Voiceover:**
  > *"DealDesk is a policy-aware approval engine for JSM, starting with Enterprise Deal Desk and generalizing cleanly to Vendor Procurement. One Forge backend powers zero-touch triage triggers, our Jira panel, Rovo Copilot, and external MCP clients."*

---

### 0:30 – 1:05 | Beat 1: Explainable Scorecard & Relationship Intelligence
* **On Screen (`CLSD-6`):**
  1. Highlight **`High Risk · 46/100`**, the 4-KPI bar (`28%`, `Net-90`, `$250,000`, `69.4%`), **Score Breakdown** (`-32.5 discount`, `-22 terms`, `0 incidents`, `+10% precedent advisory`), and **Required Approvers** (`CFO & VP Finance`, `Treasury & VP Legal`).
  2. Open **`Graph`** → show the **`Atlassian Teamwork Graph`** badge + `TWG Queries` telemetry and the 6-node **Relationship Intelligence** grid (`Account → Prior Deals → Past Approvers → Confluence Policy → Incidents → Escalation Target`).
* **Voiceover:**
  > *"Instead of a black-box score, approvers see why the deal scored 46 out of 100 and who must sign off. Live Atlassian Teamwork Graph queries connect Acme's prior 18% and 15% approvals, past Finance directors, governing Confluence policy, and resolved P1 incident OPS-4421 in one view."*

---

### 1:05 – 1:35 | Beat 2: The "Live Policy" Moment (+ Generalized Procurement Template)
* **On Screen:**
  1. In **`Policy`**, click **`FY26 Global Deal Desk & Pricing Guardrails`** to jump to Confluence.
  2. Edit the Enterprise **Director Cap** cell from **`20%`** to **`30%`** and click **Update** in Confluence. *(Briefly mention `FY26 Vendor & Procurement Approval Guardrails` right in the same space.)*
  3. Switch back to `CLSD-6` and refresh the panel — point out that **`Cap: 30%`** updates live from Confluence (`Director Cap` breach disappears, routing drops from CFO!).
  4. *(Restore `30%` back to `20%` cleanly before recording Beat 3 if showcasing the `20%` counter-offer!)*
* **Voiceover:**
  > *"These rules aren't hardcoded. Edit the Enterprise Director Cap from 20% to 30% directly in Confluence, refresh Jira, and the scorecard and escalation routing update immediately from live policy—whether for Sales Deal Desk or Vendor Procurement approvals."*

---

### 1:35 – 2:10 | Beat 3: Counter-Offer Simulator, Workflow Closure & Audit Provenance
* **On Screen (`Simulator` & `Audit`):**
  1. Click **`Director Cap (20%, Net-30)`** → score jumps to **`88/100` (`Medium Risk`)**, financial deltas update (`+$27,778/yr`, `+$83,333` 3-Yr TCV, `72.5%` margin, `60d faster` cash).
  2. Type a short **Approver / Negotiation Note** and click **`Post Counter-Offer (20%, Net-30) & Record Audit`**.
  3. Show confirmation banner (`Comment ID · Status transition · Assigned approver · Labels`), open **`Audit`** tab (`@forge/kvs` provenance + `Workflow Actions`), and scroll to Jira's updated ticket status/labels/comment.
* **Voiceover:**
  > *"In the Simulator, Finance models a 20% Net-30 counter-offer—recovering nearly $28,000 a year and 60 days of cash flow. One click closes the workflow loop: it posts an internal audit note, applies risk labels, transitions the ticket, assigns the approver, and locks immutable provenance into Forge KVS."*

---

### 2:10 – 2:50 | Rovo Copilot (`20s`) + External MCP (`20s`) & Close
* **2:10 – 2:30 (Rovo Copilot):** Open **Ask Rovo** → **`DealDesk Context Copilot`** → run *"Review this deal request against our internal Pricing Guidelines"* showing live tool calls.
* **2:30 – 2:50 (External MCP in VS Code):** Show **`Acme_Renewal_Agreement.md`** + **Copilot Agent Mode (`dealdesk-mcp`)** invoking `fetch-confluence-policy`, `query-customer-graph`, and `post-audit-decision` back to `CLSD-6`, then return cleanly to Jira.
* **Voiceover:**
  > *"Teams can also query DealDesk Context Copilot directly via Ask Rovo, or validate off-Jira contract redlines in VS Code and Claude Desktop over Atlassian's Forge MCP server via OAuth 2.1—writing audit decisions straight back to Jira. Built natively on Forge with minimal scopes and zero external data egress."*
