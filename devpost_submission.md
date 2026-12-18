# Devpost Submission: DealDesk Context Engine

## Project Information
* **Project Name:** DealDesk Context Engine
* **Tagline:** Proactive, policy-aware approval engine for Jira & JSM — combining Forge Triggers, Custom UI, Rovo Copilot, Atlassian Teamwork Graph, and External MCP (`rovo:mcp`).
* **Track:** Apps for Business Teams
* **Bonus Prizes Targeted:**
  1. 🏆 **Best Agents** (Proactive Issue Trigger + Assignable Rovo Agent & Workflow Actions)
  2. 🌐 **Best Apps with Teamwork Graph Integration** (Curated GraphQL + Relational JQL/CQL Fallback)
  3. 🔌 **Best App with Atlassian MCP** (`rovo:mcp` + `skill.md` + `.vscode/mcp.json` for External AI Clients)
* **Key Links:**
  * **GitHub Repository:** `https://github.com/VAIBHAV13S/DealDesk-Context-Engine`
  * **Forge App ID:** `ari:cloud:ecosystem::app/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
  * **External MCP Server (`rovo:mcp`):** `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
  * **Public Distribution Install Link:** *(Paste from Developer Console → Distribution → Sharing)*
  * **Demo Video URL:** *(Paste recorded walkthrough link)*

---

## Inspiration: Solving Context Fragmentation Across JSM Policy Approvals

Across Jira Service Management (JSM), high-stakes approvals—whether an enterprise sales discount (`28% off, Net-90`), a custom SLA commitment, or a vendor procurement renewal—get stuck in multi-day "toggling tax." Approvers across Finance, Legal, Procurement, and Treasury spend hours hunting through Confluence spaces for active guardrails, searching Jira for prior deals/outages, computing margin/DSO trade-offs manually, and chasing workflow transitions.

We built **DealDesk Context Engine** natively on Atlassian Forge (`nodejs22.x`, Runs on Atlassian) as a **policy-aware approval engine** where **one unified core** powers a proactive Forge trigger, an embedded Jira Custom UI scorecard, an assignable Rovo Copilot, and external OAuth 2.1 MCP clients. Enterprise Deal Desk is the flagship workflow, and a second live Confluence template (**Vendor & Procurement Approval Guardrails**) demonstrates how the same engine generalizes across JSM approval queues.

---

## What It Does

1. **Proactive Auto-Triage Before Any Human Opens the Ticket (`avi:jira:created:issue`):**
   * On Jira issue creation, `autoTriage.js` identifies policy/deal/procurement requests, evaluates them against live Confluence guardrails and customer history, applies risk & routing labels (`dealdesk-high-risk`, `routed-...`), and posts an internal audit scorecard comment immediately.

2. **Explainable Jira Issue Panel & Live Confluence Policy Diff (Custom UI + ADS):**
   * Computes a deterministic **Compliance Score ($S \in [0, 100]$)** with an explicit point-by-point **Score Breakdown** (`Discount/Variance vs Cap`, `Payment Terms`, `Operational Incidents`, `Historical Precedent` advisory) and policy-driven **Required Approvers**.
   * Parses live Confluence HTML tables (`LIVE_CONFLUENCE_CQL`) on every load—editing any discount cap or standard payment term in Confluence changes Jira scoring and escalation routing immediately upon refresh.

3. **Teamwork Graph Relationship Intelligence (`teamworkGraphService.js`):**
   * Executes curated Teamwork Graph GraphQL queries (`echo`, `jiraSpaceWorkItems`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `confluencePageContributors`, `confluencePageLinkedConfluencePages`) via `api.asUser().requestTeamworkGraph()` using canonical ARIs.
   * Combines GraphQL signals with sanitized `POST /rest/api/3/search/jql` and Confluence CQL lookups to render a 6-node **Relationship Intelligence** grid linking **Account → Prior Deals → Past Approvers → Confluence Policy → Incidents → Escalation Target**.

4. **Interactive Counter-Offer Simulator + Closed-Loop Workflow Actions:**
   * Approvers test counter-offers via live sliders (`5%–35%`), payment terms selector, or 1-click **Director Cap (`20%, Net-30`)** / **Fast-Track (`15%, Net-30`)** presets while adding an optional **Approver / Negotiation Note** and inspecting live Annual Net Revenue, 3-Year TCV, Gross Margin, and Cash Timing (DSO) deltas.
   * Clicking **Post Counter-Offer & Record Audit** closes the Jira workflow loop: writes a JSM-safe ADF internal comment, applies risk/routing labels, executes matching workflow transitions (`GET/POST /transitions`), assigns an eligible approver (`/user/assignable/search`), and saves full governance provenance in `@forge/kvs`.

5. **Assignable Rovo Agent (`dealdesk-approver-agent`) & External MCP (`rovo:mcp`):**
   * **`DealDesk Context Copilot`** runs inside Jira (`Ask Rovo` / `Agent sessions`) and external clients (VS Code Copilot Agent Mode via `.vscode/mcp.json`, Claude Desktop, Cursor) share the exact same three actions (`fetch-confluence-policy`, `query-customer-graph`, `post-audit-decision`).

6. **1-Click Sandbox Setup (`Initialize Demo Data`):**
   * Seeds two live Confluence policy pages (**Deal Desk Pricing** + **Vendor & Procurement Approvals**) and `Acme Global Corp` precedent into `@forge/kvs` so judges can test immediately on any fresh site.

---

## How We Built It

* **Atlassian Forge Platform:** Built on `nodejs22.x` (`@forge/api@8.6.0`, `@forge/kvs@2.1.4`, `@forge/resolver@2.0.2`), Custom UI (`React 18`, `Vite`, `Lucide`), and an `avi:jira:created:issue` trigger—requiring zero external servers (`RUNS_ON_ATLASSIAN`) and minimal Jira/Confluence/Teamwork Graph scopes.
* **Deterministic Policy & Financial Engine:** Verified across 7 unit assertion suites (`npm test`):
  $$S = 100 - (2.5 \cdot \max(0, D_{\text{req}} - D_{\text{auto}}) + 1.0 \cdot P_{\text{terms}} + 12.0 \cdot I_{\text{open}})$$
* **Teamwork Graph GraphQL + Relational Stitcher:** Curated GraphQL queries using canonical ARIs (`ari:cloud:jira:...`, `ari:cloud:confluence:...`, `ari:cloud:identity::user/...`), gracefully enriched with JQL/CQL and sandbox precedent fallback.

---

## Challenges We Ran Into

1. **Teamwork Graph Schema & Operation Naming Enforcement:** Production logs surfaced strict server validation rules (`[company]_[operation]` query names such as `dealdesk_jiraContext`, and `JiraWorkItem.summary` / `key` / `webUrl` instead of `title`). Aligning our queries unlocked live `TEAMWORK_GRAPH_GRAPHQL` execution.
2. **External Forge MCP (`rovo:mcp`) Governance & OAuth Site Consent:** Custom Forge MCP apps default to disabled site-level exposure, leaving the OAuth site picker empty until enabled under **Apps → Sites → Connected apps → Expose tools to MCP-compatible apps**. Documenting and verifying this enabled clean VS Code OAuth 2.1 execution writing back to `CLSD-6`.
3. **Graceful Workflow Transitions Across Heterogeneous Jira Projects:** Different JSM/Jira boards use distinct status names. We built semantic transition matching (`selectTargetTransition`) and non-blocking workflow steps so comments, labels, and KVS provenance never fail even when workflows vary.
4. **JSM Internal Note ADF & Async Trigger Auth Boundaries:** Event triggers (`avi:jira:created:issue`) execute without user context (`api.asApp()`), whereas interactive UI/Rovo/MCP paths prioritize `api.asUser()`. We engineered explicit auth-mode routing and recorded `authMode` transparently in every audit entry.
5. **Security & Input Sanitization:** Neutralized JQL injection via quote/backslash sanitization, enforced `/^[A-Z][A-Z0-9]+-\d+$/` key checks, bounded rationale payloads to 10k chars, and separated SLA percentages (`99.99%`) from discount extraction.

---

## Accomplishments We're Proud Of

* **Zero-Touch + Closed-Loop:** Proactive `avi:jira:created:issue` pre-triage plus live counter-offer workflow transitions, assignee updates, risk labels, ADF comments, and `@forge/kvs` provenance.
* **Live Confluence Policy Editing:** Editing policy caps or payment term standards directly in Confluence immediately changes Jira scores and routing—zero hardcoded rules.
* **True Multi-Surface Execution Proven End-to-End:** Live Jira Custom UI, live `Atlassian Teamwork Graph` telemetry, Rovo Copilot, and VS Code MCP (`rovo:mcp`) writing back to `CLSD-6` (comment `84946`).

---

## What's Next for DealDesk Context Engine

* **Atlassian Admin Policy Designer UI:** Visual rule mapping for custom JSM request forms beyond table-based Confluence policies.
* **Multi-Currency & Custom Field Sync:** Automatic mapping to Jira Revenue/ACV custom fields and ERP/CRM opportunity connectors.
