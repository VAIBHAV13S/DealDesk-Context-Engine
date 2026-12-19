# Privacy Policy — DealDesk Context Engine

**Effective Date:** December 18, 2026  
**Publisher:** Vaibhav Sharma  
**Support Contact:** https://github.com/VAIBHAV13S/DealDesk-Context-Engine/issues

## 1. Runs on Atlassian Architecture (Zero External Data Egress)
DealDesk Context Engine is built natively on **Atlassian Forge** (`nodejs22.x`). All application logic, Custom UI assets, Rovo Agent handlers, and storage run entirely within Atlassian Cloud's Forge runtime. The application does **not** transmit customer, financial, or personal data to any third-party backend servers.

## 2. Data Accessed & Scopes Used
The app operates using the minimum Atlassian Forge permission scopes declared in `manifest.yml`:
* **Jira (`read:jira-work`, `write:jira-work`):** Reads deal and procurement request ticket summaries, descriptions, requester/assignee display context, workflow transitions, assignable users, and related historical issues/incidents (`POST /rest/api/3/search/jql`). On `avi:jira:created:issue` triggers (`api.asApp()`) or user-initiated reviews (`api.asUser()` prioritized), writes structured internal compliance notes and updates risk/routing labels, workflow status transitions, and approver assignments.
* **Confluence (`read:confluence-content.all`, `read:confluence-space.summary`, `search:confluence`, `read:space:confluence`, `read:page:confluence`, `write:page:confluence`):** Reads live pricing and procurement guardrail tables from Confluence. **`write:page:confluence` is used exclusively when a user manually clicks `Initialize Demo Data`** to create the sample `"FY26 Global Deal Desk & Pricing Guardrails"` and `"FY26 Vendor & Procurement Approval Guardrails"` evaluation pages; the automated trigger, Rovo Copilot, and external MCP never write to Confluence.
* **Teamwork Graph (`read:graph:issue:jira`, `read:graph:page:confluence`, `read:graph:user:atlassian`, `read:graph:project:jira`, `read:graph:space:confluence`):** Queries cross-product relationships (work items, recently viewed pages, and policy contributors) under the acting user's permissions (`api.asUser().requestTeamworkGraph()`).

## 3. Data Stored (`@forge/kvs`) & Personal Data Declaration
The app stores the following scoped operational records inside **Atlassian Forge Key-Value Storage (`@forge/kvs`)** (`storage:app`), isolated per customer site and Forge environment:
* **Audit & Decision Provenance (`dealdesk_audit_v1:<issueKey>`):** Stores up to the 20 most recent review records per ticket, including risk tier, counter-offer terms, referenced policy title, precedent keys, financial impact summary, applied workflow actions (labels, status transition, assignee), timestamp, `authMode` (`api.asUser()` vs `api.asApp() trigger` / `fallback`), and acting user's Atlassian Account ID / display name and requester name (`Yes` under Atlassian's Personal Data Declaration for `accountId` persistence > 24 hours, stored exclusively within Forge tenant KVS with zero external egress).
* **Evaluation Sandbox Flag (`dealdesk_demo_seeded_v1`):** Stores whether the demo environment has been initialized and the URL of the seeded Confluence policy page.

## 4. External MCP Access (`rovo:mcp`)
When enabled by a site administrator (**Expose tools to MCP-compatible apps**), external MCP clients (such as VS Code, Claude Desktop, or Cursor) authenticate directly via **Atlassian OAuth 2.1** and execute tool requests strictly under the authenticated user's `api.asUser()` Jira and Confluence permissions.

## 5. Data Retention & Deletion
All stored records reside inside the customer's Atlassian Forge tenant storage. Uninstalling the app removes access to the integration, and tenant data follows Atlassian Forge app storage lifecycle and deletion policies.

## 6. Contact
For privacy inquiries, data deletion questions, or support, open an issue at:  
https://github.com/VAIBHAV13S/DealDesk-Context-Engine/issues
