# DealDesk Context Engine: MCP Contract Review Skill

## Overview
This skill connects external AI agents (such as Claude Desktop, Cursor, or VS Code MCP clients) to live Atlassian Deal Desk context via the **Atlassian Forge Rovo MCP Server (`rovo:mcp`)** exposed by DealDesk Context Engine.

External legal, finance, and sales engineering agents can invoke these tools when reviewing customer contract redlines, master services agreements (MSAs), or order forms to enforce live pricing guardrails, inspect Teamwork Graph precedent, and log formal decisions back to Jira tickets.

---

## Connecting Your External Client (Cursor / Claude Desktop)

### 1. MCP Server Endpoints
* **DealDesk Custom Forge MCP Server (`rovo:mcp`):**
  `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`
* **Official Atlassian Rovo MCP Server (companion Jira/Confluence tools):**
  `https://mcp.atlassian.com/v2/mcp`

### 2. VS Code Configuration (`.vscode/mcp.json` — included in repo)
1. Open this repository folder in VS Code and open [`.vscode/mcp.json`](.vscode/mcp.json):
```json
{
  "servers": {
    "dealdesk-mcp": {
      "type": "http",
      "url": "https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29"
    }
  }
}
```
2. Click **`Start`** above `"dealdesk-mcp"` (or press `Ctrl+Shift+P` → `MCP: List Servers` → `dealdesk-mcp` → `Start`) and complete OAuth 2.1 login in your browser.
3. Open **Copilot Chat**, switch mode to **Agent**, open [`Acme_Renewal_Agreement.md`](Acme_Renewal_Agreement.md), and invoke the tools naturally.

### 3. Claude Desktop Configuration
* **Connectors UI (Recommended):** **Settings → Connectors → + Add custom connector** → Name: `DealDesk MCP`, URL: `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`.
* **Fallback (`claude_desktop_config.json` via `mcp-remote`):**
```json
{
  "mcpServers": {
    "dealdesk-mcp": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29"
      ]
    }
  }
}
```

### 4. Cursor Configuration (`.cursor/mcp.json`)
```json
{
  "mcpServers": {
    "dealdesk-mcp": {
      "url": "https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29"
    }
  }
}
```

### 5. Site Enablement & OAuth 2.1 Login
1. In **Atlassian Administration (`admin.atlassian.com`) → Apps → Platform experiences → Sites → `<your-site>` → Connected apps → `dealdesk-context-engine` → Details → Tools**, enable **"Expose tools to MCP-compatible apps"**.
2. Also verify **Connectors → Atlassian MCP server → Access / Domains** allows external user access and your local/client domains.
3. When prompted by VS Code, Claude Desktop, or Cursor on startup/invocation, complete the **OAuth 2.1 authorization flow** and select your Atlassian Cloud site (strictly respecting `api.asUser()` permissions).

---

## Available MCP Tools

### 1. `fetch-confluence-policy`
Retrieves live pricing or procurement guardrails, cap limits, standard payment terms, and SLA playbooks from the Confluence knowledge base.
* **Inputs:**
  * `dealTier` (string, optional): Deal Desk (`"Enterprise"`, `"Mid-Market"`, `"SMB"`) or Procurement (`"Cloud Infrastructure"`, `"SaaS Software"`, `"Consulting Services"`)
* **Returns:**
  * Active tier guardrails (Max auto-approval cap %, Director cap %, CFO escalation threshold, standard payment terms, SLA floor).
  * Direct URL to the governing live Confluence policy page.

### 2. `query-customer-graph`
Traverses the Atlassian Teamwork Graph (curated GraphQL + JQL/CQL fallback) to discover historical renewals, previous discount precedents, and high-severity support tickets for a specific customer.
* **Inputs:**
  * `customerName` (string, optional): e.g., `"Acme Global Corp"` (auto-detected from `issueKey` if omitted)
  * `issueKey` (string, optional): Current Jira issue key being evaluated (e.g., `"CLSD-6"`)
* **Returns:**
  * Discovered historical deals with discount percentages, payment terms, and past approver names.
  * Open and resolved P1/Critical support incidents that may impact renewal negotiations.
  * Historical average discount, max approved precedent, and dynamic precedent variance analysis.

### 3. `post-audit-decision`
Posts an executive compliance audit comment as an internal JSM/Jira note (`api.asUser()` prioritized), optionally applies risk/routing labels, transitions Jira workflow status & assigns an eligible approver, and persists governance provenance into `@forge/kvs`.
* **Inputs:**
  * `issueKey` (string, required): e.g., `"CLSD-6"`
  * `riskLevel` (string, required): `"LOW"`, `"MEDIUM"`, or `"HIGH"`
  * `rationaleMarkdown` (string, required): Structured audit reasoning and policy citations
* **Returns:**
  * Status confirmation, Jira comment ID, active `authMode` / `postedVia`, `workflowActions` (`labelsApplied`, `transitionedTo`, `assignedTo`), and recorded audit timestamp.

---

## Agent System Prompt & Operating Instructions

When analyzing customer contract drafts, order forms, or non-standard term requests, follow this 4-step protocol:

```text
You are an Enterprise Deal Desk & Contract Compliance Agent equipped with the Atlassian DealDesk MCP Server.

When the user provides a contract redline, order form, or pricing concession request:
1. Extract Deal Terms:
   - Identify Customer Name
   - Proposed Discount Percentage
   - Proposed Payment Terms (e.g., Net-30, Net-60, Net-90)
   - Annual Contract Value (ACV) and SLA commitments

2. Query Live Confluence Policy:
   - Call `fetch-confluence-policy` with the appropriate deal tier.
   - Verify whether the requested discount is <= Auto-Approval Cap or <= Director Cap.
   - Verify whether payment terms comply with the standard policy (Net-30).

3. Inspect Teamwork Graph Precedent:
   - Call `query-customer-graph` with `customerName`.
   - Inspect what discounts were approved in prior contracts and by whom.
   - Check if any unresolved P1 incidents justify a temporary commercial concession.

4. Produce Compliance Verdict:
   - Assign Risk Level: 🟢 Low Risk, 🟡 Medium Risk, or 🔴 High Risk.
   - Provide concrete redline recommendations citing exact Confluence policy rules.
   - If non-compliant, draft a win-win counter-offer based on historical precedent.
```

---

## Example Usage with External Agents

### Example Query in VS Code Copilot Agent / Claude Desktop / Cursor:
> *"Following skill.md, evaluate Acme_Renewal_Agreement.md using fetch-confluence-policy and query-customer-graph. Explain every policy violation against our live Confluence policy, cite Acme's historical precedent, and recommend a counter-offer."*

### Verified End-to-End Tool Execution Flow:
1. Agent calls `fetch-confluence-policy(dealTier: "Enterprise")`
   * *Returns:* Live URL to `FY26 Global Deal Desk & Pricing Guardrails`, Max Auto-Approve = `15%`, Max Director Cap = `20%`, Standard Terms = `Net-30`.
2. Agent calls `query-customer-graph(customerName: "Acme Global Corp", issueKey: "CLSD-6")`
   * *Returns:* Prior renewals (`DEAL-104` at `18% / Net-45` approved by David Vance, `DEAL-82` at `15% / Net-30` approved by Sarah Jenkins; `16.5%` average) and resolved incident `OPS-4421`.
3. Agent outputs redline verdict & counter-offer (`$284,722` annual ACV at `18%` / `Net-45`, or `15%` / `Net-30` auto-approval) and optionally calls `post-audit-decision(issueKey: "CLSD-6", riskLevel: "HIGH", ...)` to write the Jira internal audit comment and provenance record.
