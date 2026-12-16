# DealDesk Context Engine: Codegeist 2026 Development Plan & Architecture

**Track:** Apps for Business Teams  
**Bonus Prizes Targeted:**  
1. Best Agents (Rovo / Assignable Agents)  
2. Best Apps with Teamwork Graph Integration  
3. Best App with Atlassian MCP  
4. Best Marketplace Published App (Optional / Stretch)  

---

## 1. Executive Summary & Value Proposition

### The Problem: Context Fragmentation in Enterprise Deal Desks
When a Sales Representative requests a non-standard discount or custom SLA in Jira Service Management (JSM), approvers across Finance, Legal, and RevOps face severe context fragmentation. To approve a single ticket, an approver must manually:
1. Search **Confluence** for the latest quarterly pricing and discount guardrails.
2. Search **Jira** for historical renewals, past concessions, and active support escalations for that customer.
3. Verify who the original decision-makers were on prior contracts.

This "toggling tax" turns a 5-minute approval decision into a 4-day bottleneck, risking quarter-end revenue.

### The Solution: DealDesk Context Engine
Built on **Atlassian Forge**, the DealDesk Context Engine automatically bridges Jira Service Management, Confluence, and external AI tools using the **Teamwork Graph**, **Rovo Agents**, and **Atlassian MCP**:
* **Autonomous Context Assembly:** Assignable Rovo Agent that traverses the Teamwork Graph to link customer tickets, historical deals, and live Confluence policies.
* **Visual Deal Risk Scorecard:** A Forge Custom UI (React) panel embedded directly inside the Jira issue view showing margin impact, policy compliance, and historical precedent.
* **One-Click Auditable Actions:** Rovo Actions that draft compliance summaries, post internal audit notes, and transition workflows while strictly enforcing user-level permissions (`asUser()`).
* **External Contract Editor Integration (`rovo:mcp`):** Exposes Deal Desk policies and customer precedent via the Atlassian MCP server so Legal teams using external AI tools (e.g., Claude Desktop or Cursor) can validate contract redlines against live Atlassian context.

---

## 2. System Architecture

### 2.1 High-Level Architecture Diagram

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
|                                    | - analyzeHistory  |                          |
|                                    | - postAuditDecision                          |
|                                    +---------+---------+                          |
|                                              |                                    |
|                                              v                                    |
|  +-----------------------------------------------------------------------------+  |
|  |                    DATA & CONTEXT ORCHESTRATION LAYER                       |  |
|  |  - Graph Service (GraphQL / Cypher with Graceful REST API Fallback)         |  |
|  |  - Policy Parser &Deterministic Risk Scoring Engine                         |  |
|  |  - Forge Storage API (Caching & Demo Seed State)                            |  |
|  +-------------------------------------------+---------------------------------+  |
+----------------------------------------------|------------------------------------+
                                               | api.asUser() / api.asApp()
                                               v
+-----------------------------------------------------------------------------------+
|                         ATLASSIAN PLATFORM & DATA LAYER                           |
|                                                                                   |
|  +-----------------------------+   +-------------------+   +-------------------+  |
|  | Teamwork Graph API          |   | Jira & JSM APIs   |   | Confluence APIs   |  |
|  | - Issue <-> Page Links      |   | - Deal Tickets    |   | - Pricing Matrix  |  |
|  | - Account History & Authors |   | - Custom Fields   |   | - Legal Playbooks |  |
|  +-----------------------------+   +-------------------+   +-------------------+  |
+-----------------------------------------------------------------------------------+
```

---

## 3. Core Technical Components & Forge Manifest (`manifest.yml`)

Below is the reference `manifest.yml` structure that wires together the Custom UI panel, Rovo Agent, reusable Actions, MCP Server, and Teamwork Graph scopes.

```yaml
modules:
  # 1. Visual Deal Desk Scorecard inside Jira / JSM Issues
  jira:issuePanel:
    - key: dealdesk-scorecard-panel
      resource: custom-ui-scorecard
      resolver:
        function: ui-resolver
      title: DealDesk Context & Risk Scorecard
      icon: https://developer.atlassian.com/platform/forge/images/icons/issue-panel-icon.svg

  # 2. Assignable Rovo Agent (Bonus Prize #1)
  rovo:agent:
    - key: dealdesk-approver-agent
      name: DealDesk Context Copilot
      description: Autonomous Deal Desk analyst that evaluates discount requests, SLA redlines, and customer deal history against Confluence policies.
      prompt: >
        You are the Enterprise DealDesk Context Copilot. When assigned to a Jira issue or invoked in chat:
        1. Extract the customer name, requested discount percentage, payment terms, and deal tier from the current Jira issue.
        2. Invoke the 'fetch-confluence-policy' action to retrieve the active quarterly pricing and legal approval matrix.
        3. Invoke the 'query-customer-graph' action to inspect past approved deals, escalations, and account owners via the Teamwork Graph.
        4. Produce an structured Deal Risk Scorecard (🟢 Low Risk, 🟡 Medium Risk, 🔴 High Risk) citing exact Confluence policy sections and historical Jira ticket keys.
        5. Offer to execute 'post-audit-decision' to record the formal compliance rationale on the ticket.
      actions:
        - fetch-confluence-policy
        - query-customer-graph
        - post-audit-decision
      conversationStarters:
        - Evaluate this deal request against our Q4 Pricing Policy
        - What is our historical discount precedent for this customer?
        - Draft a Finance & Legal approval scorecard for this ticket

  # 3. Reusable Rovo Actions / Skills (Bonus Prize #1)
  action:
    - key: fetch-confluence-policy
      name: Fetch Active Deal Desk Policies
      function: fetchPolicyFn
      actionVerb: GET
      description: Searches Confluence spaces for official Pricing Guardrails, Discount Matrices, and Legal SLA Playbooks.
      inputs:
        dealTier:
          title: Deal Tier
          type: string
          required: false
          description: Enterprise, Mid-Market, or SMB tier

    - key: query-customer-graph
      name: Query Customer History in Teamwork Graph
      function: queryGraphFn
      actionVerb: GET
      description: Queries the Atlassian Teamwork Graph (with REST fallback) to discover prior deals, linked incidents, and subject matter experts for the account.
      inputs:
        customerName:
          title: Customer Account Name
          type: string
          required: true
          description: Name of the client or enterprise account
        issueKey:
          title: Current Issue Key
          type: string
          required: true
          description: Jira issue key being evaluated

    - key: post-audit-decision
      name: Post Auditable Deal Decision & Transition Issue
      function: postDecisionFn
      actionVerb: UPDATE
      description: Posts a formatted compliance audit table as an internal comment and optionally updates the approval status.
      inputs:
        issueKey:
          title: Issue Key
          type: string
          required: true
          description: Target Jira ticket key
        riskLevel:
          title: Risk Level
          type: string
          required: true
          description: LOW, MEDIUM, or HIGH
        rationaleMarkdown:
          title: Audit Rationale
          type: string
          required: true
          description: Structured markdown summary with policy citations

  # 4. Atlassian MCP Server Integration (Bonus Prize #2)
  rovo:mcp:
    - key: dealdesk-mcp-server
      name: DealDesk Policy & Precedent MCP Server
      description: Exposes Deal Desk policy verification and customer deal history tools to external MCP-compatible AI agents.
      tools:
        - fetch-confluence-policy
        - query-customer-graph

  # 5. Backend Functions
  function:
    - key: ui-resolver
      handler: index.uiResolver
    - key: fetchPolicyFn
      handler: index.fetchPolicyHandler
    - key: queryGraphFn
      handler: index.queryGraphHandler
    - key: postDecisionFn
      handler: index.postDecisionHandler

resources:
  - key: custom-ui-scorecard
    path: static/dealdesk-ui/build

permissions:
  scopes:
    # Core Jira & Confluence Scopes
    - read:jira-work
    - write:jira-work
    - read:confluence-content.all
    - read:confluence-space.summary
    - storage:app
    # Teamwork Graph Scopes (Bonus Prize #3)
    - read:graph:issue:jira
    - read:graph:page:confluence
```

---

## 4. Deep-Dive: Data Flow & Key Algorithms

### 4.1 Teamwork Graph Integration with Graceful Fallback
**Why this matters for judges:** Judges test apps in diverse sandbox environments where Teamwork Graph preview features or org-level graph consent might vary. Implementing a **dual-mode Graph Resolver** guarantees 100% reliability during judging while proving deep Graph API mastery.

1. **Primary Mode (Teamwork Graph GraphQL API):**
   * Queries `graphql` via `@forge/api` (`api.asUser().requestGraph(...)`) to traverse relationships:
     * `JiraIssue` (Current Deal Request) $\rightarrow$ Linked `ConfluencePage` (Account Plan / Architecture Doc) $\rightarrow$ Historical `JiraIssue` objects sharing the customer label/component $\rightarrow$ `IdentityUser` (Past Approvers).
2. **Fallback Mode (JQL + CQL Relational Stitcher):**
   * If the judge's sandbox lacks Teamwork Graph data population, the service automatically executes a parallel JQL (`project = "DEAL" AND text ~ "${customerName}"`) and CQL (`type = page AND label = "deal-policy"`) query and constructs the exact same JSON graph topology in-memory.

### 4.2 Deterministic + AI Risk Scoring Engine
Rather than relying solely on an LLM hallucinating numbers, the backend computes a deterministic **Compliance Score ($S \in [0, 100]$)** alongside Rovo's qualitative reasoning:

$$S = 100 - \left( W_d \cdot \max(0, D_{\text{req}} - D_{\text{max}}) + W_t \cdot P_{\text{terms}} + W_i \cdot I_{\text{open}} \right)$$

Where:
* $D_{\text{req}}$ = Requested discount percentage on the ticket.
* $D_{\text{max}}$ = Maximum allowed auto-approval discount from the Confluence Policy table for that tier.
* $P_{\text{terms}}$ = Penalty score for non-standard payment terms (e.g., Net-90 instead of Net-30).
* $I_{\text{open}}$ = Count of unresolved high-priority support incidents linked to the customer in the Teamwork Graph.
* $W_d, W_t, W_i$ = Configurable risk weights.

**Risk Thresholds:**
* $S \ge 80$: **🟢 Low Risk (Fast-Track Eligible)** – Within policy guardrails.
* $50 \le S < 80$: **🟡 Medium Risk (Director Approval Required)** – Minor policy exception; requires justification.
* $S < 50$: **🔴 High Risk (CFO & Legal Escalation)** – Breaches margin floor or severe SLA exposure.

---

## 5. Repository File Structure

```text
dealdesk-context-engine/
├── manifest.yml                      # Forge app configuration (UI, Rovo, MCP, Graph)
├── package.json                      # Root backend dependencies (@forge/api, @forge/resolver)
├── README.md                         # Judge installation guide & architecture overview
├── skill.md                          # Open-source MCP skill file for external AI agents (Cursor/Claude)
├── src/
│   ├── index.js                      # Main entry point exporting resolvers & action handlers
│   ├── resolvers/
│   │   └── uiResolver.js             # Custom UI bridge functions (getScorecard, seedDemoData, approveDeal)
│   ├── actions/
│   │   ├── fetchPolicy.js            # Rovo Action: Retrieves & parses Confluence pricing guardrails
│   │   ├── queryGraph.js             # Rovo Action: Traverses Teamwork Graph for account history
│   │   └── postDecision.js           # Rovo Action: Writes audit comment & transitions Jira status
│   ├── services/
│   │   ├── teamworkGraphService.js   # GraphQL queries + automatic JQL/CQL fallback engine
│   │   ├── riskScoringEngine.js      # Deterministic margin & policy compliance calculator
│   │   └── demoSeedService.js        # 1-click generator for sample Confluence policies & Jira deals
│   └── utils/
│       └── parser.js                 # Extracts structured JSON from Jira descriptions & Confluence tables
└── static/
    └── dealdesk-ui/                  # React Custom UI Frontend
        ├── package.json
        └── src/
            ├── App.jsx               # Main DealDesk Dashboard container
            ├── components/
            │   ├── RiskHeader.jsx        # Traffic-light badge, Compliance Score, & Margin Gauge
            │   ├── PolicyCheckTable.jsx  # Side-by-side comparison: Ticket Request vs. Confluence Policy
            │   ├── GraphPrecedent.jsx    # Visual timeline of customer's past deals & approvers
            │   ├── WhatIfSimulator.jsx   # Interactive slider to test discount/term adjustments live
            │   └── DemoSeederBanner.jsx  # "1-Click Seed Judge Demo Data" button for frictionless testing
            └── styles.css
```

---

## 6. Step-by-Step Implementation Plan (4 Phases)

### Phase 1: Foundation, Scaffolding & "1-Click Judge Seeder" (Days 1–2)
**Goal:** Eliminate the #1 reason hackathon projects lose points—judges installing the app in an empty Jira/Confluence site and seeing blank screens.
1. Initialize the Forge app using `forge create` (Node.js runtime + Custom UI template).
2. Build `demoSeedService.js`:
   * Creates a sample Confluence page titled **"FY26 Global Deal Desk & Pricing Guardrails"** containing a structured table of Enterprise/Mid-Market discount caps, payment terms, and SLA rules.
   * Creates 3 historical Jira tickets for **"Acme Global Corp"** (2 past approved renewals at 15% and 18% discount, 1 resolved P1 escalation) and links them.
   * Creates 1 active Deal Request ticket requesting a **28% discount with Net-90 terms**.
3. Expose a **"Initialize Judge Demo Environment"** button directly inside the Custom UI panel so any judge can populate realistic data in 5 seconds.

### Phase 2: Teamwork Graph & Rovo Agent Core (Days 3–5)
**Goal:** Build the backend intelligence and qualify for the **Best Agents** and **Best Teamwork Graph** bonus prizes.
1. Implement `teamworkGraphService.js`:
   * Write the GraphQL query to fetch linked issues, Confluence pages, and authors associated with the customer account.
   * Wire up the JQL/CQL fallback so the graph output schema is guaranteed regardless of sandbox configuration.
2. Implement the three `rovo:action` handlers (`fetchPolicy.js`, `queryGraph.js`, `postDecision.js`).
   * Ensure all data reads and ticket comments use `api.asUser()` to demonstrate enterprise RBAC compliance.
3. Configure `rovo:agent` in `manifest.yml` with a tight, structured system prompt and conversation starters.
4. Test invoking the agent both from the Rovo Chat sidebar and by assigning the agent directly to the Jira ticket.

### Phase 3: Forge Custom UI Dashboard & "What-If" Simulator (Days 6–8)
**Goal:** Maximize the **Design & Usability (20%)** criterion with an executive-grade React UI inside the Jira issue view.
1. Build the React frontend inside `static/dealdesk-ui` using Atlassian Design System styling tokens.
2. Create **4 high-impact sub-views** in the Issue Panel:
   * **Scorecard Summary:** Displays the deterministic Compliance Score ($S$), Risk Badge (🟢/🟡/🔴), and net revenue calculation.
   * **Policy Guardrail Diff:** Shows each requested term (e.g., *Requested Discount: 28%*) right next to the live Confluence rule (*Max Director Cap: 20%*) with a direct deep-link to the Confluence page.
   * **Customer Graph Precedent:** Displays past deals discovered via the Teamwork Graph (e.g., *"Last year Acme Corp received 18% approved by Sarah Jenkins"*).
   * **Interactive Counter-Offer Simulator:** A slider allowing the approver to drag the discount from 28% down to 20% and switch Net-90 to Net-30, watching the Risk Badge turn from 🔴 High Risk to 🟢 Low Risk in real time, with a button to **"Post Counter-Offer & Approve"**.

### Phase 4: Atlassian MCP Integration, Polish & Video Production (Days 9–10)
**Goal:** Lock in the **Best App with Atlassian MCP** bonus prize and produce a winning Devpost submission.
1. Add the `rovo:mcp` module to `manifest.yml`, exposing all 3 enterprise tools: `fetch-confluence-policy`, `query-customer-graph`, and `post-audit-decision`.
2. Write a clean, open-source `skill.md` file in the root repository that instructs external coding/contract agents (like Claude Desktop or Cursor) how to query the DealDesk MCP server when reviewing a Word/Markdown contract draft.
3. Deploy to the Forge production environment (`forge deploy -e production`) and generate the installation link via the Developer Console.
4. Record the 3-minute demonstration video and finalize the Devpost write-up.

---

## 7. Judging Criteria Alignment Matrix

| Codegeist Judging Criterion | How DealDesk Context Engine Scores 5/5 |
| :--- | :--- |
| **Innovation & Idea (20%)** | Moves beyond generic ticket summarization to solve cross-functional Deal Desk orchestration—combining deterministic margin scoring, graph-based historical precedent, and AI policy verification. |
| **Technical Implementation (20%)** | Uses 4 major Forge capabilities in concert: `rovo:agent`, reusable `action` modules, `rovo:mcp` with `skill.md`, `jira:issuePanel` Custom UI, and the **Teamwork Graph API** with RBAC (`asUser`). |
| **Design & Usability (20%)** | Features a polished React Custom UI panel with visual risk badges, policy comparison tables, an interactive counter-offer slider, and a 1-click Demo Data Seeder for judges. |
| **Potential Impact (20%)** | Solves a universal revenue bottleneck across Sales, Finance, and Legal teams; easily extensible to HR (Offer Approvals) and Procurement (Vendor Security Reviews). |
| **Presentation / Demo Video (20%)** | Clear before/after narrative showing a 4-day manual approval process reduced to 30 seconds across Jira, Confluence, Rovo, and an external MCP client. |

---

## 8. 3-Minute Demo Video Script (Second-by-Second)

* **0:00 – 0:30 | The Hook & The Problem:**
  * Show a Sales Rep submitting a JSM Deal Desk ticket for "Acme Global Corp" asking for a 28% discount and Net-90 terms.
  * Briefly show the chaos: tabs open across Confluence pricing pages, old Jira tickets, and contract drafts. State the problem: *"Enterprise deals die in approval limbo because context is fragmented."*
* **0:30 – 1:15 | The Custom UI Scorecard & Teamwork Graph:**
  * Open the Jira ticket with **DealDesk Context Engine** installed.
  * Highlight the **DealDesk Context & Risk Scorecard** panel. Point out the 🔴 **High Risk (Score: 46/100)** badge, the exact rule pulled from the Confluence Q4 Pricing Policy (20% max), and the **Teamwork Graph Precedent** showing Acme Corp's previous 18% renewal and a recent P1 incident.
* **1:15 – 2:00 | Rovo Agent & Interactive Counter-Offer:**
  * Open the **DealDesk Context Copilot** (Rovo Agent via the top-bar **Agents** ➔ Search *"DealDesk Context Copilot"* or the panel header discovery banner). Ask it: *"What counter-offer makes this deal compliant?"*
  * Watch the agent invoke `fetch-confluence-policy` and `query-customer-graph`, recommending a 20% discount with Net-30 terms.
  * Use the **What-If Simulator slider** in the UI panel to adjust the discount to 20%, turning the status to 🟢 **Low Risk (Score: 88/100)**, and click **"Post Counter-Offer & Record Audit"**.
* **2:00 – 2:40 | The Bonus Technical Flex (Atlassian MCP + Architecture):**
  * Switch briefly to an external editor (Cursor or Claude Desktop) reviewing an Acme Corp contract redline, showing how the **`rovo:mcp` module + `skill.md`** pulls live Deal Desk guardrails from Atlassian into an external agent and allows recording decisions.
  * Flash the architecture diagram highlighting Forge, Teamwork Graph, Rovo Actions, and MCP.
* **2:40 – 3:00 | Impact & Judge Onboarding Callout:**
  * Point out the **"⚡ 1-Click Seed Demo Data"** button built specifically so judges can test the entire workflow in 10 seconds on any sandbox environment.