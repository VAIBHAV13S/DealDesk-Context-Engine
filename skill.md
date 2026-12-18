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
Retrieves corporate pricing guardrails, discount caps, and SLA playbooks from the live Confluence knowledge base.
* **Inputs:**
  * `dealTier` (string, optional): `"Enterprise"`, `"Mid-Market"`, or `"SMB"`
* **Returns:**
  * Active tier guardrails (Max auto-approval discount %, Director cap %, CFO escalation threshold, standard payment terms, SLA floor).
  * Direct URL to the governing Confluence policy page.

### 2. `query-customer-graph`
Traverses the Atlassian Teamwork Graph to discover historical renewals, previous discount precedents, and high-severity support tickets for a specific customer.
* **Inputs:**
  * `customerName` (string, required): e.g., `"Acme Global Corp"`
  * `issueKey` (string, optional): Current Jira issue key if linked
* **Returns:**
  * Discovered historical deals with discount percentages, payment terms, and past approver names.
  * Open and resolved P1/Critical support incidents that may impact renewal negotiations.
  * Historical average discount and precedent variance analysis.

### 3. `post-audit-decision`
Posts an executive compliance audit table and formal deal decision as an internal comment directly into the target Jira ticket.
* **Inputs:**
  * `issueKey` (string, required): e.g., `"CLSD-6"`
  * `riskLevel` (string, required): `"LOW"`, `"MEDIUM"`, or `"HIGH"`
  * `rationaleMarkdown` (string, required): Structured audit reasoning and policy citations
* **Returns:**
  * Status confirmation, comment ID, and recorded audit timestamp.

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

### Example Query in Claude Desktop / Cursor:
> *"Review this draft renewal order form for Acme Global Corp. They are asking for a 28% discount and Net-90 payment terms on a $250k ACV agreement. Verify against our live Atlassian policies."*

### Tool Execution Flow:
1. Agent calls `fetch-confluence-policy(dealTier: "Enterprise")`
   * *Returns:* Max Director Cap = 20%, Standard Terms = Net-30.
2. Agent calls `query-customer-graph(customerName: "Acme Global Corp")`
   * *Returns:* Prior renewal DEAL-104 approved at 18% with Net-45 by David Vance.
3. Agent outputs redline guidance:
   * **🔴 High Risk Violation:** 28% discount breaches Director Cap (20%) by +8%. Net-90 breaches working capital rules.
   * **Counter-Offer Recommendation:** Propose 20% discount with Net-30 terms, or Net-45 (matching DEAL-104 precedent).
