# Devpost Submission: DealDesk Context Engine

## Project Information
* **Project Name:** DealDesk Context Engine
* **Tagline:** Autonomous Rovo Deal Desk Copilot & Teamwork Graph Precedent Engine for Enterprise Sales Approvals in Jira & JSM.
* **Track:** Apps for Business Teams
* **Bonus Prizes Targeted:**
  1. 🏆 **Best Agents** (Assignable Rovo Agent & Reusable Actions)
  2. 🌐 **Best Apps with Teamwork Graph Integration** (Curated GraphQL + Relational JQL/CQL Fallback)
  3. 🔌 **Best App with Atlassian MCP** (`rovo:mcp` + `skill.md` + `.vscode/mcp.json` for External AI Clients)
* **Key Links:**
  * **GitHub Repository:** `https://github.com/VAIBHAV13S/DealDesk-Context-Engine`
  * **Forge App ID:** `ari:cloud:ecosystem::app/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
  * **External MCP Server (`rovo:mcp`):** `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
  * **Public Distribution Install Link:** *(Paste from Developer Console → Distribution → Sharing)*
  * **Demo Video URL:** *(Paste recorded walkthrough link)*

---

## Inspiration: The "Toggling Tax" in Enterprise Deal Approvals

When an enterprise Sales Representative requests a non-standard discount (e.g., 28% off), Net-90 terms, or a custom SLA in Jira Service Management, approvers across Finance, Legal, and RevOps face severe context fragmentation. Approvers must manually:
1. Search **Confluence** across spaces for the active quarterly pricing policy, discount matrices, and SLA playbooks.
2. Search **Jira** for past renewals, historical concessions, and recent operational incidents for that client.
3. Track down who previously approved exceptions on prior contracts and calculate margin/cash-flow impact manually.

This "toggling tax" turns a 5-minute decision into a quarter-end bottleneck. We built **DealDesk Context Engine** natively on Atlassian Forge (`nodejs22.x`, Runs on Atlassian) to unite Jira, Confluence, Rovo, Teamwork Graph, and external MCP clients into one explainable, auditable Deal Desk platform.

---

## What It Does

1. **Explainable Jira Issue Panel Scorecard (Forge Custom UI + Atlassian Design System):**
   * Computes a deterministic **Compliance Score ($S \in [0, 100]$)** with a structured **Score Breakdown** (`Discount vs Policy Cap`, `Payment Terms Policy`, `Operational Incidents`, and `Historical Customer Precedent` advisory variance).
   * Recommends policy-driven **Required Approvers** (`CFO & VP Finance`, `Treasury & VP Legal`, `VP Engineering`, `VP / Sales Director`, or `RevOps Auto-Approve`) directly inside a unified escalation callout.
   * Compares ticket terms side-by-side in the **Policy** matrix with a clickable link (`router.open()`) to the live Confluence policy page.

2. **Teamwork Graph Relationship Intelligence (`teamworkGraphService.js`):**
   * Executes curated Teamwork Graph GraphQL queries (`echo`, `jiraSpaceWorkItems`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `confluencePageContributors`, `confluencePageLinkedConfluencePages`) via `api.asUser().requestTeamworkGraph()` using canonical Atlassian Resource Identifiers (ARIs).
   * Enriches results via sanitized `POST /rest/api/3/search/jql` and Confluence CQL searches (with live clickable Jira `webUrl` links) and renders a 6-node **Relationship Intelligence** grid connecting **Account → Prior Deals → Past Approvers → Confluence Policy → Incidents → Escalation Target**.

3. **Assignable Rovo Agent (`dealdesk-approver-agent`):**
   * Operates as **`DealDesk Context Copilot`** via **Ask Rovo** or **Agent sessions** directly on any Jira issue.
   * Invokes modular Rovo Actions (`fetch-confluence-policy`, `query-customer-graph`, `post-audit-decision`) computing dynamic historical averages and deviation percentages per ticket.

4. **Interactive Counter-Offer & Financial Impact Simulator:**
   * Approvers test counter-offers via sliders (`5%–35%`), payment terms selector (`Net-30` to `Net-90`), or 1-click **Director Cap (`20%, Net-30`)** and **Fast-Track (`15%, Net-30`)** presets while adding an optional **Approver / Negotiation Note**.
   * Quantifies **Actual Financial Impact** side-by-side against the requested deal: Annual Net Revenue Saved (`+$27,778/yr` to `+$45,139/yr`), 3-Year TCV Preserved (`+$83,333` to `+$135,417`), Gross Margin Gain (`+3.1%` to `+4.7%`), and Cash Timing DSO acceleration (`60 days faster`).

5. **Audit Trail & Decision Provenance (`@forge/kvs`):**
   * Persists full governance provenance per ticket (`dealdesk_audit_v1:<issueKey>`): requester, policy consulted, historical records checked, recommendation + note, approval route, financial delta, Jira Comment ID, and explicit `authMode` (`api.asUser()` vs `api.asApp() fallback`).

6. **External Contract Review via Atlassian MCP (`rovo:mcp`):**
   * Exposes `fetch-confluence-policy`, `query-customer-graph`, and `post-audit-decision` over `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`, pre-configured in [`.vscode/mcp.json`](.vscode/mcp.json) and documented for Claude Desktop & Cursor in [`skill.md`](skill.md).
   * Verified end-to-end in VS Code Copilot Agent Mode evaluating [`Acme_Renewal_Agreement.md`](Acme_Renewal_Agreement.md) against live Confluence/Jira context and posting audit comment `84946` back to `CLSD-6`.

7. **1-Click Sandbox Seeding (`Initialize Demo Data`):**
   * Creates `"FY26 Global Deal Desk & Pricing Guardrails"` in Confluence and initializes `Acme Global Corp` precedent in `@forge/kvs` so judges never see an empty evaluation site.

---

## How We Built It

* **Atlassian Forge Platform:** Built on `nodejs22.x` (`@forge/api@8.6.0`, `@forge/kvs@2.1.4`, `@forge/resolver@2.0.2`) and Custom UI (`static/dealdesk-ui`) using React 18, Vite, Lucide icons, and Atlassian Design System tokens.
* **Teamwork Graph GraphQL + Relational Stitcher:** Curated GraphQL queries using canonical ARIs (`ari:cloud:jira:...`, `ari:cloud:confluence:...`, `ari:cloud:identity::user/...`) backed by `POST /rest/api/3/search/jql` and Confluence CQL.
* **Deterministic Risk & Financial Engine:** Mathematical scorecard and TCV/DSO delta model verified by 6 unit assertion suites (`npm test`):
  $$S = 100 - (2.5 \cdot \max(0, D_{\text{req}} - D_{\text{auto}}) + 1.0 \cdot P_{\text{terms}} + 12.0 \cdot I_{\text{open}})$$
* **Atlassian Rovo & MCP:** Shared action handlers in `src/actions/` power the in-Jira Rovo Agent, Custom UI actions, and external OAuth 2.1 MCP clients simultaneously.

---

## Challenges We Ran Into

1. **Teamwork Graph Operation Naming & Live Schema Alignment:** Live production logs caught two GraphQL validation requirements in Atlassian's Teamwork Graph endpoint: operation names must follow `[company]_[operation]` (`dealdesk_jiraContext`), and `JiraWorkItem` exposes `summary`, `key`, and `webUrl` rather than `title`. Updating the queries in `teamworkGraphService.js` unlocked verified `TEAMWORK_GRAPH_GRAPHQL` execution (`Atlassian Teamwork Graph` telemetry).
2. **External Forge MCP (`rovo:mcp`) Consent & Governance:** Custom Forge MCP servers default to disabled tool exposure per site, causing empty OAuth site pickers until enabled under **Apps → Sites → Connected apps → Expose tools to MCP-compatible apps**. Documenting this cleanly in `skill.md` ensures seamless OAuth 2.1 authorization across VS Code, Claude Desktop, and Cursor.
3. **Sandboxes with Empty Graph Topologies:** Fresh judge sandboxes often lack historical issues. Our dual-mode graph resolver seamlessly stitches live Teamwork Graph / JQL / CQL results alongside `DEMO_PRECEDENTS_ENGINE` using one unified schema.
4. **JSM Internal Note ADF & Auth Cascading:** Jira Service Management rejects comments containing raw `\n` inside ADF text nodes and hides app-only writes behind bot identities unless user-context is enforced. We built a 6-tier comment cascade prioritizing `api.asUser()` with `sd.public.comment` internal note properties and explicit `authMode` provenance logging.
5. **Security & Input Sanitization:** Neutralized JQL injection via quote/backslash stripping, enforced strict `/^[A-Z][A-Z0-9]+-\d+$/` key validation, bounded rationale payloads to 10k chars, and separated SLA percentages (`99.99%`) from discount extraction.

---

## Accomplishments We're Proud Of

* **Real Cross-Platform Execution Proven End-to-End:** Live Confluence CQL parsing, live `Atlassian Teamwork Graph` curated GraphQL telemetry, 6-tier JSM internal audit comments, and live VS Code MCP invocation writing back to Jira (`CLSD-6` comment `84946`).
* **First-Party Atlassian UX:** Single-line segmented navigation tabs, tabular KPI metrics, structured Score Breakdown rows, and a 3-column Relationship Intelligence grid engineered for narrow Jira panels.
* **Verified Test Coverage:** 6 deterministic unit assertion suites (`test/verifyScorecard.js`) validating policy parsing, multi-scenario extraction, scoring math, dynamic precedent variance, ARI construction, and financial comparison deltas.

---

## What We Learned

* Designing shared Forge `action` handlers so the Custom UI, Rovo Copilot (`rovo:agent`), and external MCP clients (`rovo:mcp`) stay 100% consistent on policy rules and audit logging.
* Navigating Atlassian's Teamwork Graph curated GraphQL schema rules and OAuth 2.1 site-level MCP governance controls.
* Building compact, zero-clutter React Custom UI cards that honor narrow Jira panel widths with `minmax(0, 1fr)` grids and single-line lozenges.

---

## What's Next for DealDesk Context Engine

* **Automated Queue & Approval Routing Transitions:** Auto-assign Finance/Legal approvers and transition Jira Service Management workflows based on Risk Tier.
* **Multi-Currency & Multi-Year Escalation Rules:** Support regional price books and stepped multi-year discount schedules inside Confluence tables.
* **CRM & Billing Context Connectors:** Extend Teamwork Graph relationships to CRM opportunity stages and billing telemetry.
