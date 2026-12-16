# DRAFT ORDER FORM — CONFIDENTIAL (FOR EXTERNAL MCP REDLINE REVIEW)

**Document Reference:** OF-2026-ACME-009  
**Customer:** Acme Global Corp  
**Deal Type:** Cloud Enterprise 3-Year Renewal & Expansion  
**Linked Jira Ticket:** CLSD-6  
**Prepared By:** Sales Account Executive  
**Date:** December 2026  

---

## 1. Commercial & Pricing Summary

| Line Item | Description | List Price (Annual) | Proposed Discount | Net Annual Fee (ACV) |
|---|---|---:|---:|---:|
| 1 | Enterprise Cloud Platform Subscription (500 Seats) | $277,778 | **28%** | **$200,000** |
| 2 | Dedicated EU Cluster & Priority Telemetry Add-On | $69,444 | **28%** | **$50,000** |
| **Total** | **Annual Contract Value (ACV)** | **$347,222** | **28% Blended** | **$250,000 / yr** |

* **Contract Term:** 36 Months (3-Year Total Contract Value: **$750,000**)
* **Billing & Payment Terms:** **Net-90** from invoice date (no late fee escalation for first 15 days)

---

## 2. Service Level Agreement (SLA) Addendum (Non-Standard Redline)

1. **Uptime Guarantee:** Provider guarantees **99.99% monthly uptime** across all EU and US production clusters (increased from standard 99.9% Enterprise SLA floor).
2. **Incident Response:** Maximum **15-minute response time** for P1/Severity-1 incidents.
3. **Service Credits:** Customer may claim 15% monthly fee credits if monthly latency or availability drops below 99.99%, referencing historical incident `OPS-4421`.

---

## 3. Redline Questions for DealDesk MCP Verification
*(Use this draft in Cursor or Claude Desktop with `skill.md` and `https://mcp.atlassian.com/forge/a9ecd0f9-ed70-4e0a-8dda-284a414c7c29`)*

1. Check `fetch-confluence-policy(dealTier: "Enterprise")` — does **28% discount**, **Net-90**, and **99.99% SLA** comply with our live Atlassian policy?
2. Check `query-customer-graph(customerName: "Acme Global Corp", issueKey: "CLSD-6")` — what discounts were approved historically (`DEAL-104`, `DEAL-82`), and does `OPS-4421` remain resolved?
3. Draft a compliant redline counter-offer and call `post-audit-decision` on `CLSD-6` once reviewed.
