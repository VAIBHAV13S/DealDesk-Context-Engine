# Privacy Policy — DealDesk Context Engine

**Effective Date:** December 16, 2026  
**Publisher:** Vaibhav Sharma  
**Support Contact:** https://github.com/VAIBHAV13S/DealDesk-Context-Engine/issues

## 1. Runs on Atlassian Architecture (Zero External Data Egress)
DealDesk Context Engine is built natively on **Atlassian Forge** (`nodejs22.x`). All application logic, Custom UI assets, Rovo Agent handlers, and storage run entirely within Atlassian Cloud's Forge runtime. The application does **not** transmit customer, financial, or personal data to any third-party backend servers.

## 2. Data Accessed & Scopes Used
The app operates using the minimum Atlassian Forge permission scopes declared in `manifest.yml`:
* **Jira (`read:jira-work`, `write:jira-work`):** Reads deal request ticket summaries, descriptions, requester/assignee display context, and related historical issues/incidents (`POST /rest/api/3/search/jql`). Writes structured compliance audit notes to Jira issues when triggered by an authorized user or Rovo session (`api.asUser()` prioritized).
* **Confluence (`read:confluence-content.all`, `read:confluence-space.summary`, `search:confluence`, `read:space:confluence`, `read:page:confluence`, `write:page:confluence`):** Reads pricing guardrail tables from Confluence and, when explicitly triggered via the **Initialize Demo Data** button, creates the sample `"FY26 Global Deal Desk & Pricing Guardrails"` evaluation page.
* **Teamwork Graph (`read:graph:issue:jira`, `read:graph:page:confluence`, `read:graph:user:atlassian`, `read:graph:project:jira`, `read:graph:space:confluence`):** Queries cross-product relationships (work items, recently viewed pages, and policy contributors) under the acting user's permissions (`api.asUser().requestTeamworkGraph()`).

## 3. Data Stored (`@forge/kvs`)
The app stores the following scoped operational records inside **Atlassian Forge Key-Value Storage (`@forge/kvs`)** (`storage:app`), isolated per customer site and Forge environment:
* **Audit & Decision Provenance (`dealdesk_audit_v1:<issueKey>`):** Stores up to the 20 most recent review records per ticket, including risk tier, counter-offer terms, referenced policy title, precedent keys, financial impact summary, timestamp, and acting user's Atlassian Account ID / requester display name.
* **Evaluation Sandbox Flag (`dealdesk_demo_seeded_v1`):** Stores whether the demo environment has been initialized and the URL of the seeded Confluence policy page.

## 4. Data Retention & Deletion
All stored records reside inside the customer's Atlassian Forge tenant storage. Uninstalling the app removes access to the integration, and tenant data follows Atlassian Forge app storage lifecycle and deletion policies.

## 5. Contact
For privacy inquiries, data deletion questions, or support, open an issue at:  
https://github.com/VAIBHAV13S/DealDesk-Context-Engine/issues
