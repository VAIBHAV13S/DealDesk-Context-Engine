# DealDesk Context Engine

> **Codegeist 2026 Submission**  
> **Track:** Apps for Business Teams  
> **Bonus Prizes Targeted:**  
> 1. 🏆 **Best Agents** (Assignable Rovo Agent & Reusable Actions)  
> 2. 🌐 **Best Apps with Teamwork Graph Integration** (Curated GraphQL + Relational JQL/CQL Fallback)  
> 3. 🔌 **Best App with Atlassian MCP** (`rovo:mcp` + `skill.md` + `.vscode/mcp.json` for External AI Clients)  

---

## 1. The Problem & Value Proposition

Enterprise Deal Desks suffer from severe **context fragmentation**. When a Sales Representative requests a non-standard discount (e.g., 28% off), extended payment terms (Net-90), or a custom SLA in Jira Service Management (JSM), approvers across Finance, Legal, Treasury, and RevOps must manually:
1. Search **Confluence** across spaces for active quarterly pricing policies, discount matrices, and SLA playbooks.
2. Search **Jira** for historical renewals, past concessions, and recent operational incidents for that customer.
3. Track down which VP or Director previously approved concessions and compute margin / cash-flow trade-offs by hand.

This toggling tax turns a 5-minute approval into a multi-day bottleneck at quarter-end.

**DealDesk Context Engine** eliminates this bottleneck natively on **Atlassian Forge (`nodejs22.x`, Runs on Atlassian)** by unifying Jira, Confluence, Atlassian Rovo, Teamwork Graph, and external MCP clients:
* **Explainable Decision Engine (`riskScoringEngine.js`):** Computes deterministic Compliance Scores ($S \in [0, 100]$) with an explicit **Score Breakdown** (`Discount vs Policy Cap`, `Payment Terms Policy`, `Operational Incidents`, `Historical Customer Precedent` advisory variance) and exact math formula.
* **Policy-Driven Approval Routing:** Automatically maps deal concessions to required executive approvers (`CFO & VP Finance`, `VP / Sales Director`, `Treasury & VP Legal`, `Commercial Finance Director`, `VP Engineering`, or `RevOps Auto-Approve`).
* **Teamwork Graph Relationship Intelligence (`teamworkGraphService.js`):** Executes curated Teamwork Graph GraphQL queries via `api.asUser().requestTeamworkGraph()` (`@forge/api@8.6.0`), enriched by sanitized `POST /rest/api/3/search/jql` and Confluence CQL lookups, mapping **Account → Prior Deals → Past Approvers → Confluence Policy → Incidents → Escalation Target** with clickable Jira/Confluence links.
* **Interactive Counter-Offer & Financial Impact Simulator:** Live sliders, 1-click **Director Cap (`20%, Net-30`)** and **Fast-Track (`15%, Net-30`)** presets, optional **Approver / Negotiation Note**, and real-time KPI deltas (Annual Net Revenue saved, 3-Year TCV impact, Gross Margin %, and Cash Timing DSO acceleration).
* **Immutable Audit Trail & Decision Provenance (`@forge/kvs`):** Records up to 20 provenance entries per issue (`dealdesk_audit_v1:<issueKey>`) alongside JSM-safe Atlassian Document Format (ADF) internal comments (`sd.public.comment`), prioritizing `api.asUser()`.
* **Assignable Rovo Agent & External MCP (`rovo:agent`, `rovo:mcp`):** Provides autonomous in-Jira deal reviews via **`DealDesk Context Copilot`** and live external contract redline checks in VS Code Copilot Agent Mode, Claude Desktop, and Cursor via `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`.

---

## 2. System Architecture

```text
+-----------------------------------------------------------------------------------+
|                              USER & EXTERNAL INTERFACES                           |
|                                                                                   |
|  +-----------------------------+   +-------------------+   +-------------------+  |
|  | Jira Issue Panel (React UI) |   | Atlassian Rovo    |   | External AI Client|  |
|  | - Overview / Policy / Graph |   | Ask Rovo & Agent  |   | VS Code / Claude  |  |
|  | - Simulator / Audit Tabs    |   | Sessions Copilot  |   | / Cursor + skill  |  |
|  +--------------+--------------+   +---------+---------+   +---------+---------+  |
+-----------------|----------------------------|-----------------------|------------+
                  | @forge/bridge              | Rovo Invoke           | OAuth 2.1 MCP
                  v                            v                       v
+-----------------------------------------------------------------------------------+
|                       ATLASSIAN FORGE RUNTIME (nodejs22.x)                        |
|                                                                                   |
|  +----------------------------------+   +-------------------+   +--------------+  |
|  | UI Resolvers (uiResolver.js)     |   | Rovo Agent        |   | MCP Server   |  |
|  | - getDealScorecard()             |   | (rovo:agent)      |   | (rovo:mcp)   |  |
|  | - simulateCounterOffer()         |   | dealdesk-approver |   | dealdesk-mcp |  |
|  | - getAuditTrail()                |   +---------+---------+   +------+-------+  |
|  | - seedDemoData()                 |             |                    |          |
|  | - postCounterOfferDecision()     |             v                    v          |
|  +----------------+-----------------+   +--------------------------------------+  |
|                   |                     | Shared Rovo / MCP Actions (action)   |  |
|                   +-------------------->| - fetch-confluence-policy            |  |
|                                         | - query-customer-graph               |  |
|                                         | - post-audit-decision                |  |
|                                         +------------------+-------------------+  |
|                                                            |                      |
|                                                            v                      |
|  +-----------------------------------------------------------------------------+  |
|  |                    DATA, GRAPH & SCORING ORCHESTRATION                      |  |
|  |  - teamworkGraphService.js (Curated GraphQL + JQL/CQL + Demo Fallback)      |  |
|  |  - riskScoringEngine.js (Scoring, Breakdown, Routing & Financial Delta)     |  |
|  |  - parser.js (ADF Plain-Text, Multi-Format Deal Extraction, HTML Policies)  |  |
|  |  - demoSeedService.js (@forge/kvs State + Confluence Policy Provisioner)    |  |
|  +-------------------------------------------+---------------------------------+  |
+----------------------------------------------|------------------------------------+
                                               | api.asUser() (with asApp comment fallback)
                                               v
+-----------------------------------------------------------------------------------+
|                         ATLASSIAN PLATFORM & DATA LAYER                           |
|  - Teamwork Graph GraphQL (requestTeamworkGraph: JiraWorkItem, ConfluencePage)    |
|  - Jira Cloud REST API (GET /rest/api/3/issue, POST /search/jql, Comments/ADF)    |
|  - Confluence Cloud REST API (v2 Spaces/Pages + CQL Content Search)               |
|  - Forge Key-Value Store (@forge/kvs: Audit Provenance & Seeded Sandbox State)    |
+-----------------------------------------------------------------------------------+
```

---

## 3. Deterministic Scoring, Routing & Financial Model

Implemented in [`src/services/riskScoringEngine.js`](src/services/riskScoringEngine.js):

### 3.1 Compliance Score Formula ($S \in [0, 100]$)
$$S = \operatorname{clamp}\Big(0,\ 100,\ \operatorname{round}\big(100 - (2.5 \cdot \max(0, D_{\text{req}} - D_{\text{auto}}) + 1.0 \cdot P_{\text{terms}} + 12.0 \cdot I_{\text{open}})\big)\Big)$$

* **Payment Term Penalties ($P_{\text{terms}}$):** `Net-15`: `0`, `Net-30`: `0`, `Net-45`: `5`, `Net-60`: `10`, `Net-90`: `22`, `Net-120`: `35` (unknown terms default to `15`).
* **Open Incident Penalty:** Deducts `12.0` points per unresolved incident (`status !== 'Resolved' && status !== 'Closed'`).
* **Risk Tier Classification (`classifyRisk`):**
  * **HIGH:** `score < 50`, `requestedDiscount > maxDirectorCapDiscount`, or terms are `Net-90` / `Net-120`.
  * **MEDIUM:** `score < 80` or `requestedDiscount > maxAutoApprovalDiscount`.
  * **LOW:** Compliant with all policy floors (`Fast-Track Eligible`).
* **Precedent Advisory:** Compares requested discount against `Math.max(...historicalDiscounts)` without inflating penalties artificially (flagged explicitly as an **Advisory** row in Score Breakdown).

### 3.2 Approval Routing Rules (`computeApprovalRouting`)
| Condition | Assigned Approver Route | Urgency |
|---|---|---|
| `discount > maxDirectorCap` | `CFO & VP Finance` | High |
| `maxAuto < discount <= maxDirectorCap` | `VP / Sales Director` | Medium |
| `terms` in `Net-60 / Net-90 / Net-120` | `Treasury & VP Legal` | High |
| `terms === Net-45` | `Commercial Finance Director` | Medium |
| `customSla` includes `99.99%` | `VP Engineering` | Medium |
| No exceptions triggered | `RevOps Auto-Approve` | Low (Fast-Track) |

### 3.3 Financial Impact Comparison (`calculateFinancialComparison`)
Anchors underlying list price to the ticket's net ACV and requested discount ($\text{List} = \frac{\text{ACV}}{1 - D_{\text{req}}/100}$), using a `78%` baseline gross margin floor ($\text{Cost} = 0.22 \times \text{List}$):
* **Standard `CLSD-6` Example (28% / Net-90 / $250k ACV vs. 20% / Net-30 Counter-Offer):**
  * Compliance Score: `46/100` (`HIGH`) → `88/100` (`MEDIUM`)
  * Annual Net Revenue Saved: **`+$27,778 / yr`** (**`+$83,333`** over 3-year TCV)
  * Gross Margin Gain: **`69.4%` → `72.5%` (`+3.1%`)**
  * Working Capital (DSO): **`60 days faster`** cash collection (`Net-90` → `Net-30`)
  * **Fast-Track (`15% / Net-30`):** Score **`100/100` (`LOW`)**, **`+$45,139 / yr`** net revenue (**`+$135,417`** 3-yr TCV).

---

## 4. Platform Integrations & Bonus Track Details

### 🏆 Best Agents (`rovo:agent` & `action`)
* **Module:** `dealdesk-approver-agent` (**DealDesk Context Copilot**) configured in [`manifest.yml`](manifest.yml) as a human-in-the-loop deal desk assistant.
* **Actions:**
  * `fetch-confluence-policy` (`GET`): Searches live Confluence policy pages (`LIVE_CONFLUENCE_CQL`) and parses HTML tier tables (`parsePolicyTable`), falling back cleanly to baseline guardrails.
  * `query-customer-graph` (`GET`): Resolves issue context, queries Teamwork Graph + JQL/CQL, and dynamically calculates `averageHistoricalDiscount`, `maxApprovedPrecedent`, and `precedentVarianceAnalysis`.
  * `post-audit-decision` (`UPDATE`): Validates issue keys (`^[A-Z][A-Z0-9]+-\d+$`), constructs valid multi-paragraph ADF comments via a 6-tier cascade (`api.asUser()` v3 internal → v3 standard → JSM internal → `api.asApp()` fallback), and persists `@forge/kvs` provenance recording the active `authMode`.

### 🌐 Best Apps with Teamwork Graph Integration
* **Curated GraphQL (`api.asUser().requestTeamworkGraph()`):** Uses `[company]_[operation]` GraphQL operation names (`dealdesk_twgPing`, `dealdesk_jiraContext`, `dealdesk_userWork`, `dealdesk_confPage`) targeting:
  * `echo`
  * `jiraSpaceWorkItems` (`id`, `key`, `summary`, `webUrl`, `status { name }`)
  * `atlassianUserAssignedJiraWorkItems` & `atlassianUserRecentlyViewed` (`JiraWorkItem`, `ConfluencePage`)
  * `confluencePageContributors` (`AtlassianUser`) & `confluencePageLinkedConfluencePages`
* **Canonical ARI Builders (`buildAtlassianAris`):** Constructs `ari:cloud:jira:<cloudId>:issue/<issueId>`, `project/<projectId>`, `ari:cloud:identity::user/<accountId>`, and `ari:cloud:confluence:<cloudId>:page/<pageId>`.
* **Relational Enrichment & Graceful Fallback:** Stitches `POST /rest/api/3/search/jql` and Confluence CQL results (attaching live `webUrl` links to tickets/pages) and falls back cleanly to `DEMO_PRECEDENTS_ENGINE` when sandboxes lack history.

### 🔌 Best App with Atlassian MCP (`rovo:mcp`)
* **Endpoint:** `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
* **Pre-configured Clients:**
  * **VS Code (Copilot Agent Mode):** Pre-configured in [`.vscode/mcp.json`](.vscode/mcp.json) (`"type": "http"`). Verified end-to-end reviewing [`Acme_Renewal_Agreement.md`](Acme_Renewal_Agreement.md) and posting audit comment `84946` back to `CLSD-6`.
  * **Claude Desktop / Cursor:** Full setup, tool schemas, and admin enablement steps documented in [`skill.md`](skill.md).
* **Site Admin Requirement:** In `admin.atlassian.com` → **Apps → Platform experiences → Sites → `<site>` → Connected apps → `dealdesk-context-engine` → Details → Tools**, enable **"Expose tools to MCP-compatible apps"**.

---

## 5. Judge Quickstart & Multi-Scenario Test Guide

1. **Open a Jira Issue** (e.g., `CLSD-6` in Jira / JSM) and open the **DealDesk Context & Risk Scorecard** panel.
2. **Click `Initialize Demo Data`** in the top utility strip:
   * Provisions **`FY26 Global Deal Desk & Pricing Guardrails`** in Confluence (if not already created).
   * Persists demo state and `Acme Global Corp` precedent (`DEAL-104`, `DEAL-82`, `OPS-4421`) in `@forge/kvs`.
3. **Explore the 5 Single-Line Views:**
   * **`Overview`:** Full executive view combining all sections below the KPI & **Score Breakdown** header.
   * **`Policy`:** Side-by-side Confluence policy compliance matrix with clickable `router.open()` link to the live Confluence page.
   * **`Graph`:** **Relationship Intelligence** 6-node connected grid (`01 Account` → `06 Escalation Target`) plus **Approved Deal Precedent** and **Linked Support Incidents** (live Jira links clickable when discovered).
   * **`Simulator`:** Interactive discount slider (`5%–35%`), payment terms selector (`Net-30` to `Net-90`), **Director Cap** / **Fast-Track** presets, 3 financial delta KPIs, optional **Approver / Negotiation Note**, and **`Post Counter-Offer & Record Audit`**.
   * **`Audit`:** Displays persisted `@forge/kvs` decision provenance entries (`Actor`, `authMode`, `Policy`, `Records`, `Impact`, `Recommendation`).
4. **Invoke the Rovo Agent:** Open **Ask Rovo** (or click **`+`** next to **Agent sessions** on the ticket), select **`DealDesk Context Copilot`**, and run any conversation starter.

### Multi-Scenario Jira Test Tickets
Create additional Jira issues in `CLSD` to verify dynamic multi-tier extraction (`extractDealTerms`) and live cross-issue JQL/TWG linking:

| Scenario | Sample Jira Summary & Description | Expected Scorecard Result |
|---|---|---|
| **High Risk Escalation** | `Deal Request: Acme Global Corp - Cloud Enterprise 3-Year Renewal (28% Discount, Net-90)` *(Desc: `$250k ACV, 99.99% uptime`)* | Enterprise · **High Risk (46/100)** · CFO & VP Finance + Treasury & VP Legal + VP Engineering |
| **Low Risk Fast-Track** | `Deal Request: Globex Corporation - Annual Enterprise Expansion (12% Discount, Net-30)` *(Desc: `$240k ACV, standard 99.9% SLA`)* | Enterprise · **Low Risk (100/100)** · `RevOps Auto-Approve` |
| **Mid-Market Director** | `Deal Request: Initech Labs - Mid-Market Cloud Renewal (14% Discount, Net-45)` *(Desc: `$120k ACV`)* | Mid-Market · **Medium Risk (85/100)** · `VP / Sales Director` + `Commercial Finance Director` |
| **Live Acme Precedent Link** | `Acme Global Corp - FY25 Cloud Renewal (18% Discount, Net-45)` *(Desc: `$210k ACV`)* | Discovered dynamically on `CLSD-6` via JQL/TWG with clickable Jira `ExternalLink` |

---

## 6. Repository Structure

```text
dealdesk-context-engine/
├── .vscode/
│   └── mcp.json                      # Pre-configured VS Code HTTP MCP server entry
├── manifest.yml                      # Forge app manifest (jira:issuePanel, rovo:agent, action, rovo:mcp)
├── package.json                      # Root scripts & Forge SDK dependencies (@forge/api, @forge/kvs, @forge/resolver)
├── README.md                         # Complete architecture, math model, and quickstart documentation
├── skill.md                          # MCP skill instructions & client configs (VS Code, Claude, Cursor)
├── PRIVACY.md                        # Data handling, @forge/kvs storage, and scope disclosures
├── Acme_Renewal_Agreement.md         # Sample off-Jira renewal order form for MCP redline testing
├── DEMO_WALKTHROUGH.md               # Pre-recording checklist & shot-by-shot <3:00 demo script
├── devpost_submission.md             # Codegeist 2026 Devpost submission write-up
├── test/
│   └── verifyScorecard.js            # 6-suite unit assertion runner (npm test)
├── src/
│   ├── index.js                      # Forge backend exports (uiResolver + 3 action handlers)
│   ├── resolvers/
│   │   └── uiResolver.js             # Custom UI resolver endpoints
│   ├── actions/
│   │   ├── fetchPolicy.js            # Live Confluence CQL policy fetcher & action handler
│   │   ├── queryGraph.js             # Customer history & variance analysis handler
│   │   └── postDecision.js           # 6-tier ADF Jira comment cascade + @forge/kvs audit persistence
│   ├── services/
│   │   ├── teamworkGraphService.js   # Curated Teamwork Graph GraphQL + JQL/CQL stitcher & graph builder
│   │   ├── riskScoringEngine.js      # Deterministic score, breakdown, routing & financial delta math
│   │   └── demoSeedService.js        # Confluence policy seeder & @forge/kvs demo state helper
│   └── utils/
│       └── parser.js                 # ADF plain-text extractor, multi-format deal parser & HTML table parser
└── static/
    └── dealdesk-ui/                  # React 18 + Vite Custom UI (Atlassian Design System styling)
        ├── package.json
        ├── vite.config.js
        ├── index.html
        └── src/
            ├── main.jsx
            ├── App.jsx               # Tab container, invoke bridge & 12s timeout fallback
            ├── styles.css            # ADS tokens, single-line tabs, 3-col graph grid & tabular KPIs
            └── components/
                ├── ErrorBoundary.jsx     # Fault-tolerant UI fallback boundary
                ├── DemoSeederBanner.jsx  # Compact setup / re-seed strip
                ├── RiskHeader.jsx        # KPI bar, Score Breakdown table & Required Approvers callout
                ├── PolicyCheckTable.jsx  # Confluence compliance diff table & clickable source link
                ├── GraphPrecedent.jsx    # 6-node Relationship Intelligence grid & precedent cards
                ├── WhatIfSimulator.jsx   # Counter-offer slider, financial KPIs, reviewer note & audit CTA
                └── AuditTrailCard.jsx    # Immutable @forge/kvs provenance history view
```

---

## 7. Build, Test & Deployment

### Prerequisites
* **Node.js `v22.16+`** *(Note: `@forge/cli@14.2.0` runs cleanly on Node `22.16.0`; `@forge/cli@15+` requires Node `>=22.23.4`.)*
* **Atlassian Forge CLI** (`npm install -g @forge/cli@14.2.0`)
* An Atlassian Cloud site with **Jira** and **Confluence** enabled.

### Local Verification & Build
```bash
# Install backend dependencies & run all 6 unit assertion suites
npm install
npm test

# Build the React Custom UI bundle (outputs to static/dealdesk-ui/build)
cd static/dealdesk-ui
npm install
npm run build
cd ../..
```

### Deploy & Install
```bash
forge login
forge deploy -e production

# Install onto both Jira and Confluence on your target site
forge install -e production -s <your-site>.atlassian.net -p jira --confirm-scopes
forge install -e production -s <your-site>.atlassian.net -p confluence --confirm-scopes

# Verify active installations and runtime logs
forge install list
forge logs -e production -n 25
```

---

## 8. Security & Privacy Summary
* **Strict Least-Privilege Scopes:** Requests only required Jira work scopes, Confluence read/search/page scopes, `@forge/kvs` (`storage:app`), and granular Teamwork Graph read scopes (`read:graph:issue:jira`, `read:graph:page:confluence`, `read:graph:user:atlassian`, `read:graph:project:jira`, `read:graph:space:confluence`).
* **User-Context Priority (`api.asUser()`):** Teamwork Graph queries, Confluence reads, Jira JQL searches, and audit comments execute under the acting user's permissions (`api.asApp()` is only used as a documented fallback when posting comments, recorded explicitly in audit provenance).
* **Input Sanitization & Bounds Checks:** JQL queries strip quotes/backslashes, issue keys validate against `/^[A-Z][A-Z0-9]+-\d+$/`, rationale payloads cap at 10,000 characters, and ACV regex matching excludes SLA numbers.
* **Zero External Data Egress:** Runs completely inside Atlassian Forge (`RUNS_ON_ATLASSIAN`). See [`PRIVACY.md`](PRIVACY.md) for storage details.
