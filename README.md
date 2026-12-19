# DealDesk Context Engine

> **Codegeist 2026 Submission**  
> **Track:** Apps for Business Teams  
> **Category Pitch:** Policy-Aware Approval Engine for Jira & Jira Service Management (Flagship: **Enterprise Deal Desk** · Included Template: **Vendor & Procurement Approvals**)  
> **Bonus Prizes Targeted:**  
> 1. 🏆 **Best Agents** (Proactive Issue Trigger + Assignable Rovo Agent & Workflow Actions)  
> 2. 🌐 **Best Apps with Teamwork Graph Integration** (Curated GraphQL + Relational JQL/CQL Fallback)  
> 3. 🔌 **Best App with Atlassian MCP** (`rovo:mcp` + `skill.md` + `.vscode/mcp.json` for External AI Clients)  

---

## ⚡ Try It in 60 Seconds

1. **Install** via the Distribution link onto your Atlassian Cloud site (Jira + Confluence).
2. **Open any Jira/JSM issue** (e.g., `CLSD-6`) and click **DealDesk Context & Risk Scorecard** → click **`Initialize Demo Data`** once to create two live Confluence policy pages (**Deal Desk Pricing** + **Vendor & Procurement**) and initialize `@forge/kvs`.
3. **See Proactive Auto-Triage in Action:** Create a new Jira ticket titled `Deal Request: Globex Corp (28% Discount, Net-90, $250k ACV)` — within seconds, the **`avi:jira:created:issue`** trigger scores it, applies `dealdesk-high-risk` labels, transitions workflow if matched, and posts an internal audit comment **before a human opens it**.
4. **Test Live Policy Sync:** Open the linked Confluence policy page (`FY26 Global Deal Desk & Pricing Guardrails`), edit the Enterprise cap (e.g., `20%` → `30%`), save, and refresh the Jira panel — the risk score and escalation routing recalculate live from Confluence.
5. **Close the Workflow Loop:** Open the **Simulator** tab, apply **`Director Cap (20%, Net-30)`**, click **`Post Counter-Offer & Record Audit`**, and watch Jira record the internal comment, update labels, transition status, assign an approver, and store `@forge/kvs` provenance in the **Audit** tab.

---

## 1. The Problem & Value Proposition

Every business approval in Jira Service Management (JSM)—sales discount exceptions, vendor procurement renewals, or custom SLA commitments—suffers from **context fragmentation**. Approvers across Finance, Legal, Procurement, Treasury, and RevOps must manually:
1. Hunt through **Confluence** spaces for active policy thresholds and exception caps.
2. Search **Jira** for historical renewals/contracts, past approvals, and unresolved operational incidents.
3. Calculate financial/DSO trade-offs manually, post decisions, update ticket labels, assign approvers, and advance workflows by hand.

**DealDesk Context Engine** turns Atlassian into a **policy-aware approval engine** backed by a single Forge engine (`nodejs22.x`, Runs on Atlassian) feeding **4 surfaces**: **Forge Trigger** → **Custom UI Scorecard** → **Rovo Copilot** → **External MCP (`rovo:mcp`)**.

### Core Capabilities
* **Proactive Zero-Touch Issue Trigger (`src/triggers/autoTriage.js`):** Listens to `avi:jira:created:issue`, detects policy-governed requests (Sales Deal Desk or Vendor Procurement), scores them against live Confluence policies, applies risk labels, and posts an internal scorecard comment automatically.
* **Explainable Decision Engine (`src/services/riskScoringEngine.js`):** Computes deterministic Compliance Scores ($S \in [0, 100]$) with point-by-point **Score Breakdown** rows and policy-driven **Required Approvers**.
* **Generalizes Across JSM Workflows (`demoSeedService.js` + `parser.js`):** Ships with both **`FY26 Global Deal Desk & Pricing Guardrails`** (Enterprise / Mid-Market / SMB) and **`FY26 Vendor & Procurement Approval Guardrails`** (`Cloud Infrastructure` / `SaaS Software` / `Consulting Services`) evaluated by the exact same scoring and graph engine.
* **Live Confluence Policy Parsing (`fetchPolicy.js`):** Parses live HTML policy tables on every evaluation (`LIVE_CONFLUENCE_CQL`) with clickable `router.open()` links—editing any cap or standard payment term in Confluence updates Jira scoring immediately.
* **Closed-Loop Workflow Automation (`postDecision.js`):** Posting a counter-offer or audit decision automatically applies risk/routing labels (`dealdesk-medium-risk`, `routed-...`), executes matching Jira workflow transitions (`GET/POST /transitions`), assigns an eligible approver (`/user/assignable/search`), and posts a JSM-safe ADF internal comment.
* **Teamwork Graph Relationship Intelligence (`teamworkGraphService.js`):** Executes curated Teamwork Graph GraphQL queries via `api.asUser().requestTeamworkGraph()` (`@forge/api@8.6.0`), enriched by sanitized `POST /rest/api/3/search/jql` and Confluence CQL lookups.
* **Immutable Audit Trail & Decision Provenance (`@forge/kvs`):** Stores up to 20 decision records per ticket (`dealdesk_audit_v1:<issueKey>`) tracking requester, policy consulted, precedents checked, financial delta, workflow actions taken, actor identity, and `authMode`.

---

## 2. One-Engine Architecture

![DealDesk Context Engine Architecture](docs/architecture.svg)

```text
+-----------------------------------------------------------------------------------+
|                        FOUR INTERFACES · ONE POLICY & GRAPH ENGINE                |
|                                                                                   |
|  +------------------+  +-------------------+  +---------------+  +-------------+  |
|  | Forge Event      |  | Jira Issue Panel  |  | Rovo Copilot  |  | External AI |  |
|  | Trigger          |  | (Custom UI React) |  | (rovo:agent)  |  | (rovo:mcp)  |  |
|  | (issue:created)  |  | Overview..Audit   |  | Ask Rovo      |  | VS Code/    |  |
|  | Zero-touch triage|  | Live Simulator    |  | Chat Actions  |  | Claude      |  |
|  +--------+---------+  +---------+---------+  +-------+-------+  +------+------+  |
+-----------|----------------------|--------------------|-----------------|---------+
            |                      | @forge/bridge      | Rovo Invoke     | OAuth 2.1
            v                      v                    v                 v
+-----------------------------------------------------------------------------------+
|                       ATLASSIAN FORGE RUNTIME (nodejs22.x)                        |
|                                                                                   |
|  +-------------------------------+     +---------------------------------------+  |
|  | UI Resolvers (uiResolver.js)  |     | Shared Action Layer (src/actions/)    |  |
|  | - getDealScorecard()          |     | - fetch-confluence-policy             |  |
|  | - simulateCounterOffer()      |---->| - query-customer-graph                |  |
|  | - getAuditTrail()             |     | - post-audit-decision (+ Workflow)    |  |
|  | - seedDemoData()              |     +-------------------+-------------------+  |
|  | - postCounterOfferDecision()  |                         |                      |
|  +-------------------------------+                         v                      |
|                                                                                   |
|  +-----------------------------------------------------------------------------+  |
|  |                    DATA, GRAPH & SCORING ORCHESTRATION                      |  |
|  |  - teamworkGraphService.js (Curated GraphQL + JQL/CQL + Demo Fallback)      |  |
|  |  - riskScoringEngine.js (Scoring, Breakdown, Routing & Financial Delta)     |  |
|  |  - parser.js (ADF Plain-Text, Multi-Domain Deal/Procurement, HTML Tables)   |  |
|  |  - demoSeedService.js (@forge/kvs State + Dual Confluence Templates)        |  |
|  +-------------------------------------------+---------------------------------+  |
+----------------------------------------------|------------------------------------+
                                               | api.asUser() (+ trigger asApp path)
                                               v
+-----------------------------------------------------------------------------------+
|                         ATLASSIAN PLATFORM & DATA LAYER                           |
|  - Teamwork Graph GraphQL (requestTeamworkGraph: JiraWorkItem, ConfluencePage)    |
|  - Jira Cloud REST API (Issue, Search JQL, Transitions, Assignee, Labels, ADF)    |
|  - Confluence Cloud REST API (v2 Spaces/Pages + Live CQL HTML Table Search)       |
|  - Forge Key-Value Store (@forge/kvs: Audit Provenance & Seeded Sandbox State)    |
+-----------------------------------------------------------------------------------+
```

---

## 3. Deterministic Scoring, Routing & Financial Model

Implemented in [`src/services/riskScoringEngine.js`](src/services/riskScoringEngine.js):

### 3.1 Compliance Score Formula ($S \in [0, 100]$)
$$S = \operatorname{clamp}\Big(0,\ 100,\ \operatorname{round}\big(100 - (2.5 \cdot \max(0, D_{\text{req}} - D_{\text{auto}}) + 1.0 \cdot P_{\text{terms}} + 12.0 \cdot I_{\text{open}})\big)\Big)$$

* **Payment Term Penalties ($P_{\text{terms}}$):** Respects the live policy's `standardPaymentTerms` (`computeTermsPenalty`). If requested terms are at or below standard (`reqDays <= stdDays`), penalty is `0`; otherwise `Net-45`: `5`, `Net-60`: `10`, `Net-90`: `22`, `Net-120`: `35`.
* **Open Incident Penalty:** Deducts `12.0` points per unresolved incident (`status !== 'Resolved' && status !== 'Closed'`).
* **Risk Tier Classification (`classifyRisk`):**
  * **HIGH:** `score < 50`, `requestedDiscount > maxDirectorCapDiscount`, or severe terms breach above standard (`Net-90` / `Net-120`).
  * **MEDIUM:** `score < 80` or `requestedDiscount > maxAutoApprovalDiscount`.
  * **LOW:** Compliant with all policy floors (`Fast-Track Eligible`).
* **Precedent Advisory:** Compares requested discount against historical max (`Math.max(...historicalDiscounts)`) as an **Advisory** row in Score Breakdown.

### 3.2 Approval Routing Rules (`computeApprovalRouting`)
| Condition | Assigned Approver Route | Urgency |
|---|---|---|
| `discount > maxDirectorCap` | `CFO & VP Finance` | High |
| `maxAuto < discount <= maxDirectorCap` | `VP / Sales Director` | Medium |
| `terms` in `Net-60 / Net-90 / Net-120` | `Treasury & VP Legal` | High |
| `terms === Net-45` (when > std) | `Commercial Finance Director` | Medium |
| `customSla` includes `99.99%` | `VP Engineering` | Medium |
| No exceptions triggered | `RevOps Auto-Approve` | Low (Fast-Track) |

### 3.3 Financial Impact Comparison (`calculateFinancialComparison`)
Anchors list price to net ACV and requested discount ($\text{List} = \frac{\text{ACV}}{1 - D_{\text{req}}/100}$) using a `78%` baseline gross margin floor ($\text{Cost} = 0.22 \times \text{List}$):
* **`CLSD-6` Example (28% / Net-90 / $250k ACV → 20% / Net-30 Counter-Offer):**
  * Score: `46/100` (`HIGH`) → `88/100` (`MEDIUM`)
  * Annual Net Revenue Saved: **`+$27,778 / yr`** (**`+$83,333`** 3-year TCV)
  * Gross Margin Gain: **`69.4%` → `72.5%` (`+3.1%`)**
  * Cash Timing (DSO): **`60 days faster`** (`Net-90` → `Net-30`)
  * **Fast-Track (`15% / Net-30`):** Score **`100/100` (`LOW`)**, **`+$45,139 / yr`** (**`+$135,417`** 3-yr TCV).

---

## 3B. Trust & Governance Model

![DealDesk Trust & Governance Model](docs/trust-model.svg)

Enterprise approval tooling depends on predictable guardrails:
1. **Deterministic Scoring (No Opaque AI Verdicts):** Every risk score, penalty point, gross margin, and DSO cash delta is computed deterministically in [`riskScoringEngine.js`](src/services/riskScoringEngine.js). Rovo and external LLMs never invent financial math.
2. **Permission-Aware Execution (`api.asUser()`):** Custom UI resolvers, Teamwork Graph queries, Rovo actions, external MCP (OAuth 2.1), and Simulator actions execute under the acting user's Atlassian ACLs (`api.asApp()` is strictly scoped to async `avi:jira:created:issue` triggers and documented fallbacks, logged transparently as `authMode`).
3. **Immutable Decision Provenance (`@forge/kvs`):** Every review records requester, actor, live Confluence policy title, precedent keys, financial impact summary, Jira comment ID, and applied workflow actions.
4. **Human-in-the-Loop Boundary (What the Engine & Agent Never Do Alone):** **`autoTriage.js`**, **`uiResolver.js`**, **`DealDesk Context Copilot`** (`rovo:agent`), and external MCP clients **strictly enforce `allowTerminalTransitions: false`** — they never transition tickets to `Approved`, `Done`, `Resolved`, `Completed`, or `Closed`, never grant final commercial approval, and never modify Confluence policies. Only a human approver makes final approval decisions.
5. **Runs on Atlassian Hosting:** Verified `RUNS_ON_ATLASSIAN` deployment (`nodejs22.x` + `@forge/kvs`), with zero external backend servers or customer data egress.

---

## 3C. Live Verification & Author Sanity Benchmark

* **Strongest Evidence — Live Production Tests (`one-atlas-zoum.atlassian.net`):**
  * **`CLSD-6` (Deal Desk High Risk):** Live `Atlassian Teamwork Graph` queries executed (`TEAMWORK_GRAPH_GRAPHQL`), live Confluence REST v2 policy edit picked up immediately (`pageVersion: 2` → `30%`, `pageVersion: 3` → `20%`), VS Code external MCP (`rovo:mcp`) evaluated `Acme_Renewal_Agreement.md` and wrote comment **`#84946`**, and the Simulator closed the review workflow (`#84950`, `dealdesk-medium-risk`, `routed-vp-sales-director`, transitioned to `Work in progress`, assigned reviewer, persisted in `@forge/kvs`).
  * **`CLSD-7` (Proactive Auto-Triage Trigger):** Fresh Jira ticket automatically scored (`46/100`, `HIGH`), labeled, and commented (`#84947`) by `avi:jira:created:issue` before a human opened it.
  * **`CLSD-8` (Procurement Template):** `Vendor Procurement Request: Snowflake` automatically matched **`FY26 Vendor & Procurement Approval Guardrails`** (`Net-45` standard = `0` penalty, `88/100`, `MEDIUM`, `#84949`).
* **Author Sanity Benchmark (`test/benchmarkEvaluation.js`, `npm run benchmark`):**
  To confirm our rules behave as designed across 26 author-written test cases (**18 Deal Desk & Procurement tickets + 8 realistic negative controls** such as `"Add contract tests"`, `"SLA monitoring alert"`, `"Update vendor SDK"`, `"Renew TLS/SSL certificate"`, `"ARR chart rounding bug"`, and `"referral discount FAQ"`), every case matched expectations (`26/26` trigger precision, `18/18` domain/tier, risk tier, and primary routing). Because these cases are author-written, treat `100%` as **regression consistency against our own rules**, not an independent accuracy study.
* **Before/After Time Comparison:** *(Record one stopwatch run manually across Confluence + Jira + comments and plug in: e.g., `~X min manually vs ~Y s automated, single author run` — avoid unmeasured estimates.)*

---

## 4. Platform Integrations & Bonus Track Details

### 🏆 Best Agents (`trigger` + `rovo:agent` + `action`)
* **Proactive Triage (`dealdesk-auto-triage-trigger`):** Automatically evaluates newly created deal/procurement tickets via `avi:jira:created:issue` before a human opens them.
* **Assignable Copilot (`dealdesk-approver-agent`):** Available via **Ask Rovo** and **Agent sessions** (`DealDesk Context Copilot`).
* **Reusable Workflow Actions (`action`):** `fetch-confluence-policy`, `query-customer-graph`, and `post-audit-decision` (which posts ADF comments, updates risk/routing labels, executes workflow transitions, assigns approvers, and saves `@forge/kvs` provenance).

### 🌐 Best Apps with Teamwork Graph Integration
* **Curated GraphQL (`api.asUser().requestTeamworkGraph()`):** Executes `[company]_[operation]` queries (`dealdesk_twgPing`, `dealdesk_jiraContext`, `dealdesk_userWork`, `dealdesk_confPage`) across `echo`, `jiraSpaceWorkItems`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `confluencePageContributors`, and `confluencePageLinkedConfluencePages`.
* **Canonical ARIs (`buildAtlassianAris`) & Relational Enrichment:** Combines Teamwork Graph signals with sanitized `POST /rest/api/3/search/jql` and Confluence CQL links (`webUrl` clickable via `router.open()`), plus graceful sandbox fallback.

### 🔌 Best App with Atlassian MCP (`rovo:mcp`)
* **Endpoint:** `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
* **Pre-configured Clients:** [`.vscode/mcp.json`](.vscode/mcp.json) (`"type": "http"`) + [`skill.md`](skill.md) for VS Code Copilot Agent Mode, Claude Desktop (Connectors UI / `mcp-remote`), and Cursor.

---

## 5. Multi-Scenario Test Matrix (Deal Desk & Procurement)

| Scenario | Domain | Sample Jira Summary & Description | Expected Scorecard Result |
|---|---|---|---|
| **High Risk Deal Escalation** | Deal Desk | `Deal Request: Acme Global Corp - Cloud Enterprise 3-Year Renewal (28% Discount, Net-90)` *(Desc: `$250k ACV, 99.99% uptime`)* | Enterprise · **High Risk (46/100)** · CFO & VP Finance + Treasury & VP Legal + VP Eng |
| **Low Risk Fast-Track** | Deal Desk | `Deal Request: Globex Corporation - Annual Enterprise Expansion (12% Discount, Net-30)` *(Desc: `$240k ACV, 99.9% SLA`)* | Enterprise · **Low Risk (100/100)** · `RevOps Auto-Approve` |
| **Mid-Market Director** | Deal Desk | `Deal Request: Initech Labs - Mid-Market Cloud Renewal (14% Discount, Net-45)` *(Desc: `$120k ACV`)* | Mid-Market · **Medium Risk (85/100)** · Sales Director + Commercial Finance Director |
| **Vendor Procurement** | Procurement | `Vendor Procurement Request: Snowflake - Cloud Infrastructure Renewal (15% variance, Net-45)` *(Desc: `$220k annual spend`)* | Cloud Infrastructure · **Medium Risk (88/100)** · Evaluates against **`FY26 Vendor & Procurement Approval Guardrails`** (`Net-45` standard = `0` terms penalty!) |

---

## 6. Repository Structure

```text
dealdesk-context-engine/
├── .vscode/
│   └── mcp.json                      # Pre-configured VS Code HTTP MCP server entry
├── manifest.yml                      # Forge modules (issuePanel, rovo:agent, action, rovo:mcp, trigger)
├── package.json                      # Root dependencies (@forge/api, @forge/kvs, @forge/resolver)
├── README.md                         # Architecture, 60s quickstart, math model & deployment guide
├── skill.md                          # MCP skill instructions & client configs (VS Code, Claude, Cursor)
├── PRIVACY.md                        # Data handling, @forge/kvs storage & scope disclosures
├── Acme_Renewal_Agreement.md         # Sample off-Jira renewal order form for MCP redline testing
├── DEMO_WALKTHROUGH.md               # Pre-recording checklist & 3-beat walkthrough script
├── devpost_submission.md             # Codegeist 2026 Devpost submission write-up
├── docs/
│   ├── architecture.svg              # One-engine architecture diagram
│   └── trust-model.svg               # 5-pillar trust & human-in-the-loop diagram
├── test/
│   ├── verifyScorecard.js            # 7-suite unit tests incl. trust boundary & idempotency (npm test)
│   └── benchmarkEvaluation.js        # 26-case author sanity & negative-control benchmark (npm run benchmark)
├── src/
│   ├── index.js                      # Forge runtime exports (UI resolver, actions, trigger)
│   ├── triggers/
│   │   └── autoTriage.js             # Proactive avi:jira:created:issue auto-triage handler
│   ├── resolvers/
│   │   └── uiResolver.js             # Custom UI resolver endpoints
│   ├── actions/
│   │   ├── fetchPolicy.js            # Live Confluence CQL policy fetcher (Deal Desk + Procurement)
│   │   ├── queryGraph.js             # Customer history & variance analysis handler
│   │   └── postDecision.js           # 6-tier ADF comment cascade + workflow transition/assign/labels + KVS audit
│   ├── services/
│   │   ├── teamworkGraphService.js   # Curated Teamwork Graph GraphQL + JQL/CQL stitcher & graph builder
│   │   ├── riskScoringEngine.js      # Deterministic score, breakdown, routing & financial delta math
│   │   └── demoSeedService.js        # Dual Confluence template seeder & @forge/kvs state helper
│   └── utils/
│       └── parser.js                 # ADF plain-text extractor, multi-domain deal/procurement & HTML parsers
└── static/
    └── dealdesk-ui/                  # React 18 + Vite Custom UI (Atlassian Design System styling)
        ├── package.json
        ├── vite.config.js
        ├── index.html
        └── src/
            ├── main.jsx
            ├── App.jsx               # Tab container, invoke bridge, fallback retry bar & 12s timeout
            ├── styles.css            # ADS tokens, single-line tabs, 3-col graph grid & tabular KPIs
            └── components/
                ├── ErrorBoundary.jsx     # Fault-tolerant UI fallback boundary
                ├── DemoSeederBanner.jsx  # Compact setup / re-seed strip
                ├── RiskHeader.jsx        # KPI bar, Score Breakdown table & Required Approvers callout
                ├── PolicyCheckTable.jsx  # Confluence compliance diff table & clickable source link
                ├── GraphPrecedent.jsx    # 6-node Relationship Intelligence grid & precedent cards
                ├── WhatIfSimulator.jsx   # Counter-offer slider, financial KPIs, reviewer note & workflow CTA
                └── AuditTrailCard.jsx    # Immutable @forge/kvs provenance + workflow action history view
```

---

## 7. Build, Test & Deployment

### Prerequisites
* **Node.js `v22.16+`** *(Note: `@forge/cli@14.2.0` runs cleanly on Node `22.16.0`; `@forge/cli@15+` requires Node `>=22.23.4`.)*
* **Atlassian Forge CLI** (`npm install -g @forge/cli@14.2.0`)
* An Atlassian Cloud site with **Jira** and **Confluence** enabled.

### Local Verification, Benchmark & Build
```bash
npm install
npm test
npm run benchmark

cd static/dealdesk-ui
npm install
npm run build
cd ../..
```

### Deploy & Install
```bash
forge login
forge deploy -e production

forge install -e production -s <your-site>.atlassian.net -p jira --confirm-scopes
forge install -e production -s <your-site>.atlassian.net -p confluence --confirm-scopes

forge install list
forge logs -e production -n 25
```

---

## 8. Minimal Scopes & Security Hardening
* **Minimal Scopes (`manifest.yml`):** Declares strictly `read:jira-work`, `write:jira-work`, Confluence content/search/page scopes, `storage:app`, and the 5 read-only Teamwork Graph scopes (`read:graph:issue:jira`, `read:graph:page:confluence`, `read:graph:user:atlassian`, `read:graph:project:jira`, `read:graph:space:confluence`). **`write:page:confluence` is used exclusively by the manual `Initialize Demo Data` button to create the two sample policy pages; the trigger, Rovo Copilot, and external MCP never write to Confluence.** Adding `avi:jira:created:issue` and workflow review routing required **zero additional scopes**.
* **User-Context Priority (`api.asUser()`):** Interactive UI, Rovo, Teamwork Graph, and MCP operations run as the acting user (`api.asApp()` is restricted strictly to async `avi:jira:created:issue` triggers and documented comment fallbacks, recorded in audit provenance).
* **Input Sanitization & Bounds Checks:** JQL queries strip quotes/backslashes, issue keys validate against `/^[A-Z][A-Z0-9]+-\d+$/`, rationale payloads cap at 10,000 characters, and ACV regex extraction excludes SLA percentages (`99.99%`).
* **Zero External Data Egress (`RUNS_ON_ATLASSIAN`):** All computation, UI assets, and storage (`@forge/kvs`) execute natively inside Atlassian Cloud. See [`PRIVACY.md`](PRIVACY.md).
