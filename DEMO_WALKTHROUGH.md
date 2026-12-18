# DealDesk Context Engine: 3-Beat Story & Demo Guide

This guide structures your `< 3:00` video around **one clear narrative** — opening with the outcome in the first 10 seconds, explaining the **One-Engine Architecture + Trust Model**, moving through **three tight beats** (Scorecard + Graph → Live Policy Edit + Procurement → Simulator + Workflow Closure), and showing unmistakable **multi-step Rovo** and **external MCP** workflows.

---

## Pre-Recording Quality & Polish Checklist

1. **Production Only:** Confirm `forge install list` shows only `production` on `one-atlas-zoum.atlassian.net` (`Jira` + `Confluence`, `Up-to-date`).
2. **Both Confluence Templates Seeded:** Ensure **`Re-Seed Data`** has been clicked once so **`FY26 Global Deal Desk & Pricing Guardrails`** and **`FY26 Vendor & Procurement Approval Guardrails`** both exist live in Confluence.
3. **Live Samples Open:** Have `CLSD-6` (Deal Desk), `CLSD-8` (Procurement), and the Confluence `Pricing Guardrails` edit tab open cleanly; zoom browser to ~110% for crisp legibility.
4. **VS Code External MCP Ready:** Have `D:\D\DealDesk` open with **`Acme_Renewal_Agreement.md`** + Copilot Chat (**Agent Mode**) connected to `dealdesk-mcp`.
5. **Production Standards:** Record crisp narration with zero dead air, enable captions/subtitles on the uploaded video (YouTube/Loom auto-captions verified & cleaned), and end squarely on the closed-loop workflow outcome.

---

## Video Structure (2m 50s Total · 1080p · Captioned)

### 0:00 – 0:12 | Hook: Outcome First
* **On Screen:** Open **`CLSD-7`** (or create a fresh `Deal Request: Globex Corp - 28% Discount, Net-90` ticket), showing the **`dealdesk-high-risk`** label, **`Work in progress`** status, and internal scorecard comment posted automatically by the `avi:jira:created:issue` trigger.
* **Voiceover:**
  > *"A 28% discount request hits Jira Service Management. Seconds later—before a human even opens the ticket—DealDesk scores it against live Confluence policy, labels the risk, transitions workflow, and logs an auditable scorecard automatically."*

---

### 0:12 – 0:30 | One-Slide Architecture & Trust Model
* **On Screen:** Show [`docs/architecture.svg`](docs/architecture.svg) (or exported PNG slide): **One Policy & Teamwork Graph Engine** feeding **Proactive Trigger**, **Custom UI Panel**, **Rovo Copilot**, and **External MCP** — plus call out the **Trust Model** (deterministic math, `api.asUser()`, Runs on Atlassian, human approves).
* **Voiceover:**
  > *"DealDesk is a policy-aware approval engine for JSM—spanning Deal Desk and Vendor Procurement. One Forge backend powers zero-touch triage, our Jira scorecard, Rovo Copilot, and external MCP clients, using deterministic scoring and human-in-the-loop authority with zero data leaving Atlassian."*

---

### 0:30 – 1:00 | Beat 1: Explainable Scorecard & Teamwork Graph
* **On Screen (`CLSD-6`):**
  1. Highlight **`High Risk · 46/100`**, KPI strip (`28%`, `Net-90`, `$250,000`, `69.4%`), **Score Breakdown**, and **Required Approvers** (`CFO & VP Finance`, `Treasury & VP Legal`).
  2. Click **`Graph`** → highlight **`Atlassian Teamwork Graph`** badge + `TWG Queries` telemetry and the 6-node **Relationship Intelligence** grid connecting `Acme Global Corp → DEAL-104, DEAL-82 → Past Approvers → Confluence Policy → OPS-4421 → Escalation Target`.
* **Voiceover:**
  > *"Approvers never guess why a ticket is flagged red. Every point deduction is explained, required sign-offs are routed, and live Atlassian Teamwork Graph queries stitch historical deals, past Finance approvers, policy pages, and resolved incident OPS-4421 into one view."*

---

### 1:00 – 1:30 | Beat 2: The "Live Policy" Moment (+ Procurement Proof)
* **On Screen:**
  1. Click **`FY26 Global Deal Desk & Pricing Guardrails`** in the **`Policy`** card → edit Enterprise **Auto-Approval Cap** (`15%` → `25%`) and **Director Cap** (`20%` → `30%`) → click **Publish** in Confluence.
  2. Refresh `CLSD-6`: show the score jump live (`46/100` → **`71/100`**), `Cap: 30%`, and `CFO & VP Finance` dropping cleanly to `VP / Sales Director`.
  3. Briefly flash **`CLSD-8`** (`Vendor Procurement Request: Snowflake`) scored at **`88/100`** against **`FY26 Vendor & Procurement Approval Guardrails`** (`Net-45` standard).
* **Voiceover:**
  > *"Nothing is hardcoded. Watch as we raise the Enterprise caps directly in Confluence and refresh Jira: the compliance score jumps live from 46 to 71 and CFO escalation drops immediately. The exact same engine governs Procurement approvals like Snowflake against their own Confluence policy."*

---

### 1:30 – 2:00 | Beat 3: Counter-Offer Simulator, Workflow Closure & Audit Trail
* **On Screen (`CLSD-6` → `Simulator` & `Audit`):**
  1. *(With Confluence reverted to 15% / 20%)* Click **`Director Cap (20%, Net-30)`** → show **`88/100`**, **`+$27,778/yr`**, **`+$83,333` 3-Yr TCV**, **`+3.1%` margin**, and **`60d faster`** DSO.
  2. Add a quick **Approver / Negotiation Note** and click **`Post Counter-Offer (20%, Net-30) & Record Audit`**.
  3. Point out the confirmation banner (`Comment ID · Labels · Transition · Assigned: Vaibhav Sharma`), open **`Audit`** tab, and show Jira's right sidebar updated cleanly.
* **Voiceover:**
  > *"In the Simulator, Finance models a 20% Net-30 counter-offer—saving nearly $28,000 a year and 60 days of cash flow. One click closes the workflow loop: posting an internal audit comment, updating labels, assigning the reviewer, and writing immutable provenance to Forge KVS."*

---

### 2:00 – 2:25 | Multi-Step Rovo Agent (End-to-End Tool Execution)
* **On Screen:** Open **Ask Rovo** → **`DealDesk Context Copilot`** → run: *"Review CLSD-6 against our pricing policy, check Acme's history, propose a counter-offer, and record an escalation review note once I confirm."*
  * Keep the live Rovo tool calls visible as it calls **`fetch-confluence-policy`** → **`query-customer-graph`** → computes scorecard & counter-offer → asks/confirms → runs **`post-audit-decision`**, explicitly showing that the **agent recommends and records while the human approves**.
* **Voiceover:**
  > *"Our Rovo Copilot executes the full multi-step workflow end-to-end inside Jira—reading live policy, querying the graph, computing the counter-offer, and writing the audit note only after human confirmation."*

---

### 2:25 – 2:50 | External MCP (`rovo:mcp`) & Outcome Close
* **On Screen:** Switch to **VS Code** (`Acme_Renewal_Agreement.md` + Copilot Agent Mode `dealdesk-mcp`) calling **`fetch-confluence-policy`**, **`query-customer-graph`**, and **`post-audit-decision`** (comment `84946` on `CLSD-6`), then cut back to `CLSD-6` showing the finished, auditable Jira record.
* **Voiceover:**
  > *"And via Atlassian Forge MCP with OAuth 2.1, VS Code or Claude Desktop validates off-Jira contract redlines against live Atlassian guardrails and writes the verdict straight back to CLSD-6. DealDesk Context Engine: proactive, explainable, and auditable approvals built on Atlassian Forge."*
