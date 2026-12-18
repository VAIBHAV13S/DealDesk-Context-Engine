# DealDesk Context Engine: Technical Architecture & Implementation Reference

**Track:** Apps for Business Teams  
**Bonus Prizes Targeted:**
1. **Best Agents** (`avi:jira:created:issue` Trigger + Assignable Rovo Agent & Workflow Actions)
2. **Best Apps with Teamwork Graph Integration** (`api.asUser().requestTeamworkGraph()` + JQL/CQL Enrichment)
3. **Best App with Atlassian MCP** (`rovo:mcp` + `skill.md` + `.vscode/mcp.json`)

---

## 1. Executive Summary

**DealDesk Context Engine** is a **policy-aware approval engine for Jira & Jira Service Management (JSM)** built natively on **Atlassian Forge (`nodejs22.x`, Runs on Atlassian)**.

Enterprise Deal Desk (pricing discounts, Net-90 terms, custom SLAs) is the flagship workflow, while a second seeded Confluence template (**`FY26 Vendor & Procurement Approval Guardrails`**) demonstrates how the same unified backend evaluates any JSM policy-governed request against live Confluence tables and Teamwork Graph precedent.

One backend engine powers four surfaces:
1. **Proactive Forge Event Trigger (`avi:jira:created:issue`):** Auto-triages incoming deal/procurement issues before a human opens them.
2. **Jira Issue Panel (`jira:issuePanel` Custom UI):** React 18 dashboard with 5 single-line views (**Overview**, **Policy**, **Graph**, **Simulator**, **Audit**).
3. **Assignable Rovo Agent (`rovo:agent`):** **DealDesk Context Copilot** accessible from **Ask Rovo** and **Agent sessions**.
4. **External MCP Server (`rovo:mcp`):** OAuth 2.1 endpoint (`https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`) for VS Code Copilot Agent Mode, Claude Desktop, and Cursor.

---

## 2. Manifest Modules & Minimal Scopes (`manifest.yml`)

* **Runtime:** `nodejs22.x` (`@forge/api@8.6.0`, `@forge/kvs@2.1.4`, `@forge/resolver@2.0.2`).
* **Modules:**
  * `jira:issuePanel`: `dealdesk-scorecard-panel` (`static/dealdesk-ui/build` → `uiResolver`).
  * `rovo:agent`: `dealdesk-approver-agent` (**DealDesk Context Copilot**) wired to `fetch-confluence-policy`, `query-customer-graph`, `post-audit-decision`.
  * `action`: 3 shared actions (`fetchPolicyFn`, `queryGraphFn`, `postDecisionFn`).
  * `rovo:mcp`: `dealdesk-mcp-server` exposing all 3 tools over OAuth 2.1.
  * `trigger`: `dealdesk-auto-triage-trigger` listening to `avi:jira:created:issue` (`autoTriageFn`).
* **Minimal Scopes (14):**
  * Jira: `read:jira-work`, `write:jira-work`
  * Confluence: `read:confluence-content.all`, `read:confluence-space.summary`, `search:confluence`, `read:space:confluence`, `read:page:confluence`, `write:page:confluence`
  * Storage: `storage:app` (`@forge/kvs`)
  * Teamwork Graph: `read:graph:issue:jira`, `read:graph:page:confluence`, `read:graph:user:atlassian`, `read:graph:project:jira`, `read:graph:space:confluence`

---

## 3. Core Subsystems & Data Flow

### 3.1 Multi-Domain Parser (`src/utils/parser.js`)
* **`extractAdfPlainText(node)`:** Recursively flattens Atlassian Document Format (ADF) descriptions into clean text.
* **`extractDealTerms(issue)`:** Detects domain (`Deal Desk` vs `Procurement`), extracts customer/vendor name cleanly (stripping parenthetical metrics), parses percentage concessions/variances (excluding SLA values such as `99.99%`), normalizes `Net-XX` payment terms, parses multi-format ACV (`$250k`, `$1.5M`, `$250,000`), and assigns the matching policy tier (`Enterprise`/`Mid-Market`/`SMB` or `Cloud Infrastructure`/`SaaS Software`/`Consulting Services`).
* **`parsePolicyTable(html)`:** Parses live Confluence storage XHTML tables on every request (`LIVE_CONFLUENCE_CQL`) so edits to discount caps or `Standard Payment Terms` in Confluence immediately alter Jira scoring and routing.

### 3.2 Deterministic Risk, Routing & Financial Engine (`src/services/riskScoringEngine.js`)
* **Formula:**
  $$S = \operatorname{clamp}\Big(0,\ 100,\ \operatorname{round}\big(100 - (2.5 \cdot \max(0, D_{\text{req}} - D_{\text{auto}}) + 1.0 \cdot P_{\text{terms}} + 12.0 \cdot I_{\text{open}})\big)\Big)$$
* **Live Terms Awareness (`computeTermsPenalty`):** Compares requested `Net-XX` days against the live policy's `standardPaymentTerms` (`0` penalty if within standard; `5` for Net-45, `10` for Net-60, `22` for Net-90, `35` for Net-120 above standard).
* **Approval Routing (`computeApprovalRouting`):** Produces ordered reviewer routes (`CFO & VP Finance`, `VP / Sales Director`, `Treasury & VP Legal`, `Commercial Finance Director`, `VP Engineering`, or `RevOps Auto-Approve`).
* **Financial Comparison (`calculateFinancialComparison`):** Computes net ACV delta, 3-year TCV delta, gross margin percentage/dollars (`78%` list margin floor), and DSO cash acceleration days.

### 3.3 Teamwork Graph & Relational Stitcher (`src/services/teamworkGraphService.js`)
* **Curated GraphQL (`api.asUser().requestTeamworkGraph()`):** Uses valid `[company]_[operation]` operation names (`dealdesk_twgPing`, `dealdesk_jiraContext`, `dealdesk_userWork`, `dealdesk_confPage`) querying `echo`, `jiraSpaceWorkItems`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `confluencePageContributors`, and `confluencePageLinkedConfluencePages`.
* **Relational Enrichment & Graceful Fallback:** Runs sanitized `POST /rest/api/3/search/jql` and Confluence CQL searches (`webUrl` attached for clickable Jira/Confluence cards) and falls back cleanly to `DEMO_PRECEDENTS_ENGINE` when sandboxes lack historical data.
* **Visual Relationship Topology (`buildRelationshipGraph`):** Outputs connected nodes and edges (`Account → Prior Deals → Past Approvers → Confluence Policy → Incidents → Escalation Target`).

### 3.4 Proactive Triage & Closed-Loop Workflow (`src/triggers/autoTriage.js`, `src/actions/postDecision.js`)
* **Zero-Touch Pre-Triage (`autoTriageHandler`):** Triggered on `avi:jira:created:issue`; filters out non-policy tasks via `isPolicyApprovalIssue()`, evaluates live Confluence guardrails (`api.asApp()`), applies labels, transitions status when matched, and logs an internal audit comment + provenance entry.
* **Closed-Loop Decision Posting (`postDecisionHandler`):**
  1. Executes a 6-tier Jira ADF comment cascade prioritizing `api.asUser()` with JSM internal note properties (`sd.public.comment`), falling back cleanly to `api.asApp()` only when needed.
  2. Applies `dealdesk-<risk>-risk` and `routed-<approver>` labels (`PUT /rest/api/3/issue/{key}`).
  3. Transitions Jira workflow status via semantic matching (`selectTargetTransition` on `GET/POST /transitions`).
  4. Assigns an eligible approver via `GET /rest/api/3/user/assignable/search` + `PUT /assignee`.
  5. Persists up to 20 immutable governance records per ticket in `@forge/kvs` (`dealdesk_audit_v1:<issueKey>`).

---

## 4. Verification & Test Suite (`test/verifyScorecard.js`)

Run `npm test` to verify all **7 deterministic assertion suites**:
1. **Test 1:** Policy table HTML parser & `cfoEscalationDiscount` consistency.
2. **Test 2:** Multi-scenario ADF & multi-format deal extraction (`High` / `Low` / `Mid-Market`).
3. **Test 3:** Scorecard & simulator math parity.
4. **Test 4:** Dynamic `summarizeGraphPrecedent()` variance calculation.
5. **Test 5:** Multi-scenario scoring, `buildAtlassianAris()`, and `extractTwgMatches()` (`key`, `summary`, `webUrl`).
6. **Test 6:** Stage 3 explainability breakdown, routing, TCV/DSO deltas, and relationship graph nodes/edges.
7. **Test 7:** Proactive trigger filter (`isPolicyApprovalIssue`), `Procurement` template & domain detection, live `computeTermsPenalty()` policy standard support, and semantic workflow transitions (`selectTargetTransition`).
