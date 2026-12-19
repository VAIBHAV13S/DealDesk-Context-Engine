# Devpost Submission: DealDesk Context Engine

> **One-Line Pitch:** A policy-aware approval engine for Jira & JSM that scores discount and procurement requests against live Confluence policies, surfaces Teamwork Graph precedent, and closes workflows automatically before a human opens the ticket.

## Project Information
* **Project Name:** DealDesk Context Engine
* **Track:** Apps for Business Teams
* **Bonus Prizes Targeted:**
  1. 🏆 **Best Agents** (Proactive `avi:jira:created:issue` Trigger + Assignable Rovo Copilot & Workflow Actions)
  2. 🌐 **Best Apps with Teamwork Graph Integration** (`api.asUser().requestTeamworkGraph()` + JQL/CQL Enrichment)
  3. 🔌 **Best App with Atlassian MCP** (`rovo:mcp` + `skill.md` + `.vscode/mcp.json` for External AI Clients)
* **Key Links:**
  * **GitHub Repository:** `https://github.com/VAIBHAV13S/DealDesk-Context-Engine`
  * **Forge App ID:** `ari:cloud:ecosystem::app/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
  * **External MCP Server (`rovo:mcp`):** `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
  * **Public Distribution Install Link:** *(Paste from Developer Console → Distribution → Sharing)*
  * **Demo Video URL:** *(Paste recorded walkthrough link)*

---

## Built With (Every Atlassian Forge & Platform Capability Used)
* **Atlassian Forge Runtime:** `nodejs22.x` (`Runs on Atlassian` native hosting, zero external backend servers)
* **Forge Modules:** `jira:issuePanel` (Custom UI), `trigger` (`avi:jira:created:issue`), `rovo:agent` (`DealDesk Context Copilot`), `action` (`fetch-confluence-policy`, `query-customer-graph`, `post-audit-decision`), `rovo:mcp` (`dealdesk-mcp-server`)
* **Forge SDKs & Storage:** `@forge/api@8.6.0` (`requestTeamworkGraph`, `requestJira`, `requestConfluence`), `@forge/kvs@2.1.4` (`storage:app`), `@forge/resolver@2.0.2`, `@forge/bridge` (`invoke`, `view.theme.enable()`, `router.open()`)
* **Atlassian Cloud APIs:** Jira REST v3 (`/issue`, `/search/jql`, `/transitions`, `/assignee`, ADF internal comments `sd.public.comment`), Confluence REST v2 (`/spaces`, `/pages?body-format=storage`) & CQL Search, Atlassian Teamwork Graph GraphQL (`jiraSpaceWorkItems`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `confluencePageContributors`, `confluencePageLinkedConfluencePages`)
* **Frontend:** React 18, Vite 5, Lucide React, Atlassian Design System light & dark tokens (`[data-color-mode='dark']`)

---

## Architecture Diagram (One Engine Feeding Four Surfaces)

![DealDesk Context Engine Architecture](docs/architecture.svg)

---

## Visual Showcase (Captioned Screenshots Checklist)
*(Upload these 6 captioned screenshots in your Devpost Image Gallery — see `docs/` or capture directly from your live `CLSD-6` / `CLSD-8` / VS Code session):*
1. **Explainable Jira Issue Scorecard:** `CLSD-6` showing `High Risk · 46/100`, 4-column KPI bar, explicit **Score Breakdown**, and policy-driven **Required Approvers** (`CFO & VP Finance + Treasury & VP Legal`).
2. **Teamwork Graph Relationship Intelligence:** **`Atlassian Teamwork Graph`** badge + `TWG Queries` telemetry, 6-node Relationship Intelligence grid (`Account → Prior Deals → Past Approvers → Confluence Policy → Incidents → Escalation`), and historical precedent cards.
3. **Live Policy Edit + Procurement Generalization:** Side-by-side Confluence policy page (`FY26 Global Deal Desk & Pricing Guardrails` edited live + `FY26 Vendor & Procurement Approval Guardrails` driving `CLSD-8` at `88/100`).
4. **Counter-Offer Simulator & Closed-Loop Audit:** `Director Cap (20%, Net-30)` saving **`+$27,778/yr`** (`+$83,333` 3-yr TCV, `60d faster` cash) with workflow confirmation (`Comment #84950`, risk labels, status transition, assignee) and `@forge/kvs` provenance in the **Audit** tab.
5. **Assignable Rovo Agent Multi-Step Workflow:** `DealDesk Context Copilot` in **Ask Rovo** calling `fetch-confluence-policy` → `query-customer-graph` → scorecard & counter-offer → user-confirmed `post-audit-decision`.
6. **External MCP Contract Redline Review (VS Code):** Copilot Agent Mode connected via `.vscode/mcp.json` evaluating `Acme_Renewal_Agreement.md` (`$284,722` counter-offer ACV) and posting audit comment `84946` back to `CLSD-6`.

---

## Inspiration & What It Does

Across Jira Service Management (JSM), high-stakes policy approvals—enterprise sales discounts (`28% off, Net-90`), custom SLAs, and vendor procurement renewals—stall because approvers must hunt across Confluence policy pages, old Jira tickets, and incident histories before updating labels, assignees, and workflow statuses by hand.

**DealDesk Context Engine** turns Atlassian into a **proactive, policy-aware approval engine**:
1. **Proactive Auto-Triage Before Human Open (`avi:jira:created:issue`):** Automatically detects incoming deal and procurement requests, scores them against live Confluence policies, applies risk labels, transitions matching statuses, and posts an internal triage comment within seconds of creation (observed live on `CLSD-7` and `CLSD-8`).
2. **Live Confluence Policy Diff (`LIVE_CONFLUENCE_V2`):** Reads Confluence storage tables directly via REST v2 (`<tr ...>` attribute-safe parser) with zero search-index lag—editing any cap or payment term in Confluence changes Jira scoring and routing immediately on refresh.
3. **Generalizes Across JSM Workflows:** Ships with both **`FY26 Global Deal Desk & Pricing Guardrails`** (Enterprise / Mid-Market / SMB) and **`FY26 Vendor & Procurement Approval Guardrails`** (`Cloud Infrastructure` / `SaaS Software` / `Consulting Services`) evaluated by the exact same engine.
4. **Closed-Loop Counter-Offer Simulator + Audit Provenance:** Quantifies Annual Net Revenue, 3-Year TCV, Gross Margin, and Cash Timing (DSO) deltas live, then writes JSM internal comments, updates risk/routing labels, transitions workflows, assigns reviewers, and persists immutable `@forge/kvs` provenance.

---

## Trust & Governance Model

![DealDesk Trust & Governance Model](docs/trust-model.svg)

* **Deterministic Scoring (No Opaque AI Verdicts):** Compliance scores ($S \in [0, 100]$), margin deltas, and routing rules come strictly from deterministic JS equations ([`riskScoringEngine.js`](src/services/riskScoringEngine.js)), never LLM guesswork.
* **Permission-Aware Actions (`api.asUser()`):** Interactive UI, Teamwork Graph, Rovo, external MCP (OAuth 2.1), and Simulator actions run under the acting user's permissions (`api.asApp()` is limited to async `avi:jira:created:issue` triggers and documented fallbacks, transparently tagged in `authMode`).
* **Full Audit Trail:** Records requester, actor, live policy consulted, checked precedent keys, reviewer note, Jira comment ID, and applied workflow mutations in `@forge/kvs`.
* **What the Agent Never Does on Its Own:** **`autoTriage.js`**, **`uiResolver.js`**, **`DealDesk Context Copilot`** (`rovo:agent`), and external MCP clients **strictly enforce `allowTerminalTransitions: false`** — they **never** transition tickets to `Approved`, `Done`, `Resolved`, `Completed`, or `Closed`, never grant final commercial approval, and never modify Confluence policies (`write:page:confluence` is used exclusively by the manual `Initialize Demo Data` button). Every approval remains **human-in-the-loop**.
* **Runs on Atlassian Hosting:** Zero third-party servers, zero customer data egress, and **14 minimal Forge scopes**.

---

## Live Verification & Author Sanity Benchmark

* **Live Production Tests (`one-atlas-zoum.atlassian.net`):**
  * **`CLSD-6` (Deal Desk High Risk):** Live Confluence REST v2 edit verified (`v2` `30%` → `v3` `20%`), VS Code external MCP (`rovo:mcp`) evaluated `Acme_Renewal_Agreement.md` and posted comment **`#84946`**, and the Simulator logged comment **`#84950`**, labels (`dealdesk-medium-risk`, `routed-vp-sales-director`), review status transition (`Work in progress`), assignee, and `@forge/kvs` provenance.
  * **`CLSD-7` (Proactive Auto-Triage):** Fresh issue auto-scored (`46/100`, `HIGH`), labeled, and commented (`#84947`) via `avi:jira:created:issue` with idempotency protection.
  * **`CLSD-8` (Procurement Template):** `Vendor Procurement Request: Snowflake` auto-matched **`FY26 Vendor & Procurement Approval Guardrails`** (`Net-45` standard = `0` penalty, `88/100`, `MEDIUM`, `#84949`).
* **Author Sanity Benchmark (`npm run benchmark` — [benchmarkEvaluation.js](test/benchmarkEvaluation.js)):** Tested **26 author-written cases** (**18 Deal Desk & Procurement tickets + 8 realistic negative controls** like `"Add contract tests"`, `"SLA monitoring alert"`, `"Update vendor SDK"`, `"Renew TLS/SSL certificate"`, `"ARR chart rounding bug"`, and `"referral discount FAQ"`). All 26 passed (`26/26` trigger precision, `18/18` domain/tier, risk, and primary routing). Because these cases are author-written, treat `100%` strictly as **regression consistency against our own rules**, not an independent accuracy study.
* **Before/After Time Comparison:** *(Add one real stopwatch run before submitting — e.g., `"~X min manually vs ~Y s automated, single author run"` — rather than citing an unmeasured estimate.)*

### Practitioner Feedback *(Add Genuine User Validation Before Submitting)*
> *"Replace this slot with 1–2 genuine quotes from finance / RevOps / procurement practitioners after giving them a 10-minute test session (use real names only with explicit permission)."*

---

## Judging Criteria Mapping

* **Innovation & Idea (20%):** Moves beyond static AI summaries to a **proactive, generalized policy-aware approval engine** unifying deterministic scoring, cross-product Teamwork Graph traversal, live Confluence policy sync, and closed-loop workflow mutations across Deal Desk and Procurement.
* **Technical Implementation (20%):** Orchestrates 5 Forge capabilities (`jira:issuePanel`, `trigger`, `rovo:agent`, `action`, `rovo:mcp`) on `nodejs22.x` (`Runs on Atlassian`) with 14 minimal scopes (`write:page:confluence` only for manual demo seeding), trigger idempotency, strict non-terminal `allowTerminalTransitions: false`, JQL sanitization, 7 unit suites (`npm test`), and a 26-case author sanity benchmark (`npm run benchmark`).
* **Design & Usability (20%):** Features native Atlassian Design System styling supporting **Jira Light & Dark Mode** (`view.theme.enable()`), keyboard `:focus-visible` accessibility, narrow-panel responsiveness, explicit loading/empty/retry states, and 1-click sandbox initialization (`Initialize Demo Data`).
* **Potential Impact (20%):** Eliminates multi-tab approval bottlenecks for Sales, Finance, Legal, Treasury, RevOps, and Procurement teams across Jira & JSM—quantified with live Annual Net Revenue, 3-Year TCV, Gross Margin, and DSO deltas and verified live on `CLSD-6`, `CLSD-7`, and `CLSD-8`.
* **Presentation & Demo (20%):** Opens immediately with the proactive outcome in the first 10 seconds, presents the one-engine architecture + Trust model cleanly, proves non-staged intelligence via a live Confluence policy edit, demonstrates multi-step Rovo tool calls and external VS Code MCP write-back (`CLSD-6` #84946), and closes on workflow impact.
