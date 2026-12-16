# DealDesk Context Engine

> **Codegeist 2026 Submission**  
> **Track:** Apps for Business Teams  
> **Bonus Prizes Targeted:**  
> 1. 🏆 **Best Agents** (Assignable Rovo Agent & Reusable Actions)  
> 2. 🌐 **Best Apps with Teamwork Graph Integration** (GraphQL + Relational Fallback)  
> 3. 🔌 **Best App with Atlassian MCP** (`rovo:mcp` + `skill.md` for External Agents)  

---

## 1. The Problem & Value Proposition

Enterprise Deal Desks suffer from severe **context fragmentation**. When a Sales Rep submits a non-standard discount (e.g., 28% off) or custom SLA request in Jira Service Management (JSM), approvers in Finance, Legal, and RevOps must manually:
1. Search **Confluence** for quarterly pricing policies and discount guardrails.
2. Search **Jira** for past renewals, historical concessions, and recent outages for that customer.
3. Hunt down which VP or Director previously approved concessions.

This toggling tax turns a 5-minute decision into a 4-day approval bottleneck.

**DealDesk Context Engine** bridges this divide directly on Atlassian Forge:
* **Explainable Decision Engine & Approval Routing:** Computes deterministic Compliance Scores ($S/100$) with transparent point-by-point factor breakdowns (`discount`, `terms`, `open incidents`, `customer precedent`) and exact escalation routing targets (`CFO & VP Finance`, `VP / Sales Director`, `Treasury & VP Legal`, `VP Engineering`).
* **Visual Relationship Intelligence:** Maps live connections across **Customer ↔ Historical Deals ↔ Prior Approvers ↔ Confluence Policies & Contributors ↔ Operational Incidents** via curated Teamwork Graph GraphQL queries + JQL/CQL fallback.
* **Live Financial Impact & Counter-Offer Simulator:** Interactive sliders show real-time Annual Net Revenue saved, 3-Year TCV impact, gross margin gain, and working-capital DSO acceleration.
* **Immutable Audit Trail & Decision Provenance:** Persists requester, policy citations, precedent checks, recommendation, actor identity, and auth mode (`api.asUser()`) inside `@forge/kvs` alongside internal Jira audit comments.
* **Assignable Rovo Agent & External MCP (`rovo:mcp`):** Provides autonomous in-Jira deal analysis plus live external IDE review (Claude Desktop / Cursor) via `skill.md`.

---

## 2. High-Level Architecture

```
+-----------------------------------------------------------------------------------+
|                              USER & EXTERNAL INTERFACES                           |
|                                                                                   |
|  +-----------------------------+   +-------------------+   +-------------------+  |
|  | Jira Issue Context Panel    |   | Atlassian Rovo    |   | External AI Client|  |
|  | (Forge Custom UI / React)   |   | Chat & Assignable |   | (Claude / Cursor) |  |
|  | - Risk Gauge & Margin Chart |   | Work Item Agent   |   | + open skill.md   |  |
|  | - Policy Compliance Table   |   +---------+---------+   +---------+---------+  |
|  +--------------+--------------+             |                       |            |
+-----------------|----------------------------|-----------------------|------------+
                  | @forge/bridge              | Invokes               | MCP Protocol
                  v                            v                       v
+-----------------------------------------------------------------------------------+
|                           ATLASSIAN FORGE RUNTIME (Node.js)                       |
|                                                                                   |
|  +-----------------------------+   +-------------------+   +-------------------+  |
|  | UI Resolvers (src/resolvers)|   | Rovo Agent Engine |   | MCP Server Module |  |
|  | - getDealScorecard()        |   | (rovo:agent)      |   | (rovo:mcp)        |  |
|  | - simulateMarginImpact()    |   +---------+---------+   +---------+---------+  |
|  +--------------+--------------+             |                       |            |
|                 |                            v                       |            |
|                 |                  +-------------------+             |            |
|                 +----------------->| Rovo Actions/Skill|<------------+            |
|                                    | (rovo:action)     |                          |
|                                    | - fetchPolicies   |                          |
|                                    | - queryGraph      |                          |
|                                    | - postDecision    |                          |
|                                    +---------+---------+                          |
|                                              |                                    |
|                                              v                                    |
|  +-----------------------------------------------------------------------------+  |
|  |                    DATA & CONTEXT ORCHESTRATION LAYER                       |  |
|  |  - Teamwork Graph Service (GraphQL with JQL/CQL Relational Fallback)         |  |
|  |  - Deterministic Margin & Policy Compliance Calculator                      |  |
|  |  - Forge Storage API (Caching & Demo Seed State)                            |  |
|  +-------------------------------------------+---------------------------------+  |
+----------------------------------------------|------------------------------------+
                                               | api.asUser()
                                               v
+-----------------------------------------------------------------------------------+
|                         ATLASSIAN PLATFORM & DATA LAYER                           |
|  - Teamwork Graph API (Relationships: Issue <-> Page <-> Incidents <-> Approvers) |
|  - Jira Cloud REST API (Deal Tickets, Comments, Workflow Transitions)             |
|  - Confluence Cloud REST API (Pricing Matrices, Legal SLA Playbooks)              |
+-----------------------------------------------------------------------------------+
```

---

## 3. Bonus Prize Technical Highlights

### 🏆 Bonus #1: Best Agents (Rovo / Assignable Agent)
* **Module:** `rovo:agent` (`dealdesk-approver-agent`) configured with autonomous analysis instructions.
* **Assignable Work Item Agent:** Can be assigned directly to incoming deal tickets or engaged via Rovo Chat.
* **Reusable Actions (`action`):**
  * `fetch-confluence-policy`: Searches and parses active pricing guardrails from Confluence.
  * `query-customer-graph`: Discovers historical renewal discounts and P1 incidents for the account.
  * `post-audit-decision`: Enforces `api.asUser()` to write auditable decision records into Jira ticket comments.

### 🌐 Bonus #2: Best Apps with Teamwork Graph Integration
* **Curated GraphQL + Relational Traversal (`teamworkGraphService.js` on `@forge/api` 8.6+):**
  * **Primary (`api.asUser().requestTeamworkGraph()`):** Executes Atlassian Teamwork Graph Curated Queries (`echo`, `jiraSpaceWorkItems`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `confluencePageContributors`, `confluencePageLinkedConfluencePages`) using canonical object ARIs (`ari:cloud:jira:...`, `ari:cloud:confluence:...`, `ari:cloud:identity::user/...`).
  * **Graceful Relational Enrichment:** Combines Teamwork Graph signals with sanitized Jira `POST /rest/api/3/search/jql` + Confluence CQL searches and falls back cleanly to `DEMO_PRECEDENTS_ENGINE` in empty evaluation sandboxes.

### 🔌 Bonus #3: Best App with Atlassian MCP
* **Module:** `rovo:mcp` (`dealdesk-mcp-server`) exposing all 3 enterprise tools over `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`:
  * `fetch-confluence-policy`: Retrieves live pricing guardrails, discount caps, and SLA playbooks.
  * `query-customer-graph`: Traverses customer history, past discount precedents, and P1 incidents dynamically per ticket.
  * `post-audit-decision`: Posts executive compliance verdicts and counter-offers to Jira issues.
* **Open Skill:** Includes [skill.md](file:///D:/D/DealDesk/skill.md) with copy-paste setup snippets for Claude Desktop and Cursor. External AI clients can query live Atlassian Deal Desk context during off-Jira contract redlines.

### 🛡️ Enterprise Hardening & Reliability
* **JQL Injection Sanitization & Modern Search API:** Customer name search inputs are strictly sanitized and routed through `POST /rest/api/3/search/jql`.
* **JSM Internal Note Compatibility:** Comments are formatted via a 6-tier cascade enforcing `sd.public.comment` properties and strict Atlassian Document Format (ADF) multi-paragraph structure.
* **Live Confluence Policy Synchronization & `@forge/kvs`:** Resolvers query Confluence policies dynamically, link directly to the governing page via `@forge/bridge` `router.open()`, and persist seeded state with `@forge/kvs`.
* **Fault-Tolerant React Architecture:** Wrapped in `<ErrorBoundary>` with 12-second invoke timeout guards and auto-dismissing toast alerts.

---

## 4. Judge Quickstart & Multi-Scenario Test Guide

Judges can test the full functionality in **10 seconds** on any Jira Cloud sandbox:

1. **Open any Jira Issue** (e.g. `CLSD-6` or any deal request ticket) where the app is installed.
2. In the right-hand panel, find **DealDesk Context & Risk Scorecard**.
3. **Click "Initialize Demo Data"** at the top of the panel:
   * Instantly initializes the **"FY26 Global Deal Desk & Pricing Guardrails"** policy page in Confluence.
   * Loads historical renewals for **"Acme Global Corp"** (15% and 18% past discounts) and 1 resolved P1 outage into `@forge/kvs`.
4. **Observe the Risk Scorecard:**
   * **High Risk · 46/100**: Flags that requested 28% discount exceeds the 20% Director Cap and Net-90 terms violate working capital policy, with point-by-point **Score Breakdown** and **Required Approvers**.
   * Compares terms against live Confluence guardrails (clickable source link) in the **Policy** table and highlights gross margin impact (`69.4%`).
5. **Use the Interactive Counter-Offer & Financial Simulator:**
   * Click **"Director Cap (20%, Net-30)"** (Score **88/100** · Medium Risk) or **"Fast-Track (15%, Net-30)"** (Score **100/100** · Low Risk), optionally add an **Approver / Negotiation Note**, and inspect the live financial impact delta.
   * Click **"Post Counter-Offer & Record Audit"** to post an auditable internal note directly to Jira and persist provenance in the **Audit** tab.
6. **Test the Rovo Agent:**
   * Click **Ask Rovo** (or the **+** icon next to **Agent sessions** on the issue) and select **"DealDesk Context Copilot"**.
   * Run any of the conversation starters:
     * *"Review this deal request against our internal Pricing Guidelines"*
     * *"What is our past deal history for this customer?"*
     * *"Prepare a deal review summary and options for this ticket"*
   * Watch Rovo autonomously execute `fetch-confluence-policy` and `query-customer-graph`, citing exact Confluence caps and past tickets (`DEAL-104`, `DEAL-82`, `OPS-4421`).

### 🧪 Multi-Scenario Jira Test Tickets (Optional Verification)
Create additional Jira issues to verify multi-tier parsing & dynamic scoring:

| Scenario | Sample Jira Summary | Expected Tier & Result |
|---|---|---|
| **High Risk Escalation** | `Deal Request: Acme Global Corp - Cloud Enterprise 3-Year Renewal (28% Discount, Net-90)` *(Description: `$250k ACV, 99.99% uptime`)* | Enterprise • 🔴 **High Risk (46/100)** • CFO & VP Legal |
| **Low Risk Fast-Track** | `BetaCorp Inc - Annual Enterprise Renewal (Discount: 12%, Net-30, $250k ACV)` | Enterprise • 🟢 **Low Risk (100/100)** • Auto-Approve |
| **Mid-Market Director** | `Renewal for Globex LLC (Discount: 14%, Net-45, $120k ARR)` | Mid-Market • 🟡 **Medium Risk (85/100)** • Sales Director |

---

## 5. Repository File Map

```text
dealdesk-context-engine/
├── manifest.yml                      # Forge app configuration (UI, Rovo, MCP, Graph, nodejs22.x)
├── package.json                      # Root backend dependencies (@forge/api, @forge/resolver)
├── README.md                         # Architecture overview & judge quickstart guide
├── skill.md                          # Open-source MCP skill for external AI clients
├── src/
│   ├── index.js                      # Main entry point exporting resolvers & action handlers
│   ├── resolvers/
│   │   └── uiResolver.js             # Custom UI bridge functions (getScorecard, seedDemoData, etc.)
│   ├── actions/
│   │   ├── fetchPolicy.js            # Rovo Action: Searches & parses Confluence pricing rules
│   │   ├── queryGraph.js             # Rovo Action: Traverses Teamwork Graph for account history
│   │   └── postDecision.js           # Rovo Action: 6-tier comment cascade with asUser() permissions
│   ├── services/
│   │   ├── teamworkGraphService.js   # GraphQL query engine + sanitized JQL/CQL relational stitcher
│   │   ├── riskScoringEngine.js      # Deterministic mathematical compliance & margin calculator
│   │   └── demoSeedService.js        # 1-Click judge environment seeder & sample data
│   └── utils/
│       └── parser.js                 # Structured regex/ADF parser for tickets & Confluence tables
└── static/
    └── dealdesk-ui/                  # React Custom UI Frontend (Atlassian Design System tokens)
        ├── package.json
        ├── vite.config.js
        ├── index.html
        └── src/
            ├── main.jsx              # Application mount point
            ├── App.jsx               # Dashboard container & navigation tabs
            ├── styles.css            # Atlassian Design System styling
            └── components/
                ├── ErrorBoundary.jsx     # Fault-tolerant rendering safeguard
                ├── RiskHeader.jsx        # Traffic-light badge, Explainable Breakdown & Approval Routing
                ├── PolicyCheckTable.jsx  # Side-by-side comparison (Ticket vs Confluence Policy)
                ├── GraphPrecedent.jsx    # Relationship Intelligence map + historical deals & incidents
                ├── WhatIfSimulator.jsx   # Interactive slider + live Financial Impact delta calculator
                ├── AuditTrailCard.jsx    # Decision provenance timeline backed by @forge/kvs
                └── DemoSeederBanner.jsx  # 1-Click Judge Demo Seeder banner
```

---

## 6. Build & Deployment Instructions

### Prerequisites
* Node.js v22.16+ (Note: `@forge/cli@14.2.0` runs on Node 22.16; `@forge/cli@15+` requires Node `>=22.23.4`)
* Atlassian Forge CLI (`npm install -g @forge/cli@14.2.0` on Node 22.16, or `@forge/cli@latest` on Node `>=22.23.4`)
* An Atlassian Cloud Developer Sandbox with Jira and Confluence

### 1. Build the Custom UI Frontend
```bash
cd static/dealdesk-ui
npm install
npm run build
cd ../..
```

### 2. Install Backend Dependencies
```bash
npm install
```

### 3. Deploy and Install with Forge CLI
```bash
# Log in to Atlassian Forge
forge login

# Register app if first time
forge register

# Deploy to development or production environment
forge deploy

# Install or upgrade scopes onto your Atlassian site (interactive site prompt)
forge install
forge install --upgrade
```

### 4. Live Development & Tunneling
```bash
forge tunnel
```

---

## 7. Security & Compliance
* **Strict Least-Privilege Scopes:** Requests Jira/Confluence work & content scopes, `@forge/kvs` (`storage:app`), and granular Teamwork Graph scopes (`read:graph:issue:jira`, `read:graph:page:confluence`, `read:graph:user:atlassian`, `read:graph:project:jira`, `read:graph:space:confluence`).
* **User-Context Enforcement:** All auditable actions and Teamwork Graph queries use `api.asUser()` so the executing user's identity and ACL boundaries are strictly preserved.
* **No External Data Exfiltration:** All deterministic scoring and graph analysis runs within the Atlassian Forge Node.js sandbox (`RUNS_ON_ATLASSIAN`).
