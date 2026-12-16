# Devpost Submission: DealDesk Context Engine

## Project Information
* **Project Name:** DealDesk Context Engine
* **Tagline:** Autonomous Rovo Deal Desk Copilot & Teamwork Graph Precedent Engine for Enterprise Sales Approvals in Jira & JSM.
* **Track:** Apps for Business Teams
* **Bonus Prizes Targeted:**
  1. 🏆 **Best Agents** (Assignable Rovo Agent & Reusable Actions)
  2. 🌐 **Best Apps with Teamwork Graph Integration** (GraphQL Traversal with Relational JQL/CQL Fallback)
  3. 🔌 **Best App with Atlassian MCP** (`rovo:mcp` + `skill.md` for External Agents)

---

## Inspiration: The "Toggling Tax" in Enterprise Deal Approvals

When an enterprise Sales Representative requests a non-standard discount (e.g., 28% off) or custom SLA in Jira Service Management, approvers across Finance, Legal, and RevOps face severe context fragmentation. Approvers must manually:
1. Search **Confluence** across dozens of spaces for the active quarterly pricing policy, discount matrices, and SLA playbooks.
2. Search **Jira** for past renewals, historical concessions, and recent operational incidents for that client.
3. Track down who previously approved exceptions on prior contracts.

This "toggling tax" turns a 5-minute approval into a 4-day bottleneck, stalling deals right at the end of the quarter.

We built the **DealDesk Context Engine** to eliminate this bottleneck by uniting Jira, Confluence, Atlassian Rovo, and the Teamwork Graph into an autonomous, auditable Deal Desk intelligence platform.

---

## What It Does

1. **Explainable Jira Issue Panel Scorecard (Forge Custom UI):**
   * Computes a deterministic **Compliance Score ($S/100$)** with an explicit point-by-point **Risk Breakdown** (`Discount excess penalty`, `Payment terms breach`, `Open incidents`, `Historical customer precedent variance`).
   * Recommends explicit **Approval Routing** (`CFO & VP Finance`, `Treasury & VP Legal`, `VP Engineering`, `VP / Sales Director`, or `RevOps Auto-Approve`) instead of simply flagging deals red.
   * Compares requested terms side-by-side with clickable live Confluence policy guardrails.

2. **Teamwork Graph Relationship Intelligence:**
   * Executes curated Teamwork Graph GraphQL queries (`jiraSpaceWorkItems`, `atlassianUserAssignedJiraWorkItems`, `atlassianUserRecentlyViewed`, `confluencePageContributors`, `confluencePageLinkedConfluencePages`) via `api.asUser().requestTeamworkGraph()` (`@forge/api` 8.6+) with sanitized `POST /rest/api/3/search/jql` & Confluence CQL fallback.
   * Visually maps **Customer ↔ Historical Deals (`DEAL-104`, `DEAL-82`) ↔ Prior Approvers (`David Vance`, `Sarah Jenkins`) ↔ Confluence Policies & Contributors ↔ Operational Incidents (`OPS-4421`) ↔ Escalation Target**.

3. **Assignable Rovo Agent (`dealdesk-approver-agent`):**
   * Acts as a human-in-the-loop Deal Desk copilot accessible via **Ask Rovo** or **Agent sessions** (*"DealDesk Context Copilot"*).
   * Invokes modular Rovo Actions (`fetch-confluence-policy`, `query-customer-graph`, `post-audit-decision`) computing dynamic historical variance per ticket.
   * Writes internal Jira audit comments prioritizing `api.asUser()` permissions and records `authMode` provenance.

4. **Interactive Counter-Offer & Actual Financial Impact Simulator:**
   * Approvers drag interactive sliders or apply 1-click **Director Cap (`20% / Net-30`)** and **Fast-Track (`15% / Net-30`)** offers, watching the Compliance Score, Risk Breakdown, and Approval Route recalculate live.
   * Quantifies **Actual Financial Impact** side-by-side against the requested deal: Annual Net Revenue Saved (`+$27,778/yr` to `+$45,139/yr`), 3-Year TCV Preserved (`+$83,333` to `+$135,417`), Gross Margin Gain (`+3.1%` to `+4.7%`), and Working Capital DSO acceleration (`60 days faster`).

5. **Audit Trail & Decision Provenance (`@forge/kvs`):**
   * Captures and displays full governance provenance per ticket: who requested the deal, which Confluence policies were consulted, which historical records were checked, what counter-offer was recommended, and who logged the final decision (with Jira Comment ID and `api.asUser()` verification).

6. **External Contract Review via Atlassian MCP (`rovo:mcp`):**
   * Exposes all 3 enterprise tools (`fetch-confluence-policy`, `query-customer-graph`, `post-audit-decision`) over `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`.
   * Legal teams reviewing contract redlines in Claude Desktop or Cursor can validate terms and record Jira audit notes via [skill.md](file:///D:/D/DealDesk/skill.md).

7. **1-Click Judge Demo Seeder:**
   * Eliminates empty-sandbox problems by provisioning live Confluence pricing guardrails and Acme Corp historical precedent into `@forge/kvs` in 1 click.

---

## How We Built It

* **Atlassian Forge Platform:** Built on Forge Node.js 22 (`nodejs22.x`) using `@forge/api@8.6.0`, `@forge/kvs@2.1.4`, `@forge/resolver@2.0.2`, and Custom UI (`static/dealdesk-ui`) with React 18, Vite, and Atlassian Design tokens.
* **Teamwork Graph Integration:** Curated GraphQL queries via `api.asUser().requestTeamworkGraph()` using canonical ARIs (`ari:cloud:jira:...`, `ari:cloud:confluence:...`, `ari:cloud:identity::user/...`), backed by `POST /rest/api/3/search/jql` and Confluence CQL stitching.
* **Deterministic Risk Scoring Engine:** Mathematical model balancing discount excess, payment term penalties, and open incident counts:
  $$S = 100 - (2.5 \cdot \max(0, D_{\text{req}} - D_{\text{max}}) + 1.0 \cdot P_{\text{terms}} + 12.0 \cdot I_{\text{open}})$$
* **Atlassian Rovo:** Defined `rovo:agent` (`dealdesk-approver-agent`) and reusable `action` modules in `manifest.yml`.
* **Model Context Protocol (`rovo:mcp`):** Configured MCP server endpoint with open-source `skill.md` guide for Cursor and Claude Desktop.

---

## Challenges We Ran Into

1. **Sandboxes with Empty Graph Topologies:** In fresh judge sandboxes, Teamwork Graph preview APIs often return empty nodes. We engineered an automatic fallback mechanism that seamlessly stitches JQL and CQL results into the exact same JSON schema, guaranteeing judges never experience an empty or broken screen.
2. **Deterministic Trust vs. LLM Hallucinations:** In enterprise finance, an AI that hallucinates discount math or misquotes policy is unacceptable. We combined deterministic mathematical calculations for margins and scores with Rovo's qualitative natural language reasoning and audit comment generation.
3. **Auditable RBAC:** Ensuring every comment and workflow transition records the genuine acting identity rather than an opaque app bot by strictly enforcing `api.asUser()`.
4. **JSM Internal Note Formatting & Visibility:** In Jira Service Management projects, comments require strict Atlassian Document Format (ADF) node structure (no raw newlines within text nodes) and `sd.public.comment` internal note properties to prevent exposing sensitive Deal Desk discussions to customer portals. We engineered a 6-tier comment posting cascade with automatic payload negotiation.
5. **Enterprise Security & Injection Prevention:** Deal summaries and customer names originate from free-text user entry. We implemented strict input sanitization to neutralize JQL injection risks and added regex boundary guards on ACV extraction.

---

## Accomplishments We're Proud Of

* **Dual-Mode Graph Traversal:** Seamlessly switching between Teamwork Graph GraphQL and Relational fallback.
* **Interactive Counter-Offer Simulator:** Turning a static scorecard into an actionable negotiation tool inside Jira.
* **Frictionless Judge Onboarding:** The **"Initialize Demo Data"** strip makes judging the app instant and foolproof.
* **Full MCP Contract Skill:** Extending Atlassian context out of Jira and into external developer/legal IDEs.

---

## What We Learned

* How to design modular, reusable Rovo Actions that serve both internal Forge UI resolvers and external MCP clients simultaneously.
* Best practices for designing high-performance Forge Custom UI panels using Atlassian Design System tokens.
* How to leverage the Teamwork Graph to uncover hidden cross-product relationships that traditional relational queries miss.

---

## What's Next for DealDesk Context Engine

* **Automated Workflow Transitions:** Auto-routing tickets to Finance or Legal queues based on risk tier thresholds.
* **ERP / CRM Integration:** Extending the Teamwork Graph to include Salesforce Opportunity data and NetSuite billing terms.
* **Expansion to HR & Procurement:** Adapting the policy engine for non-standard compensation approvals and vendor security reviews.
