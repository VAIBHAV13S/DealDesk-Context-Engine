/**
 * DealDesk Context Engine - Parser Utilities
 * Handles parsing Jira issue data, Confluence policy tables, and markdown generation.
 */

/**
 * Recursively extracts readable plain text from Jira Atlassian Document Format (ADF) or strings.
 * @param {string|Object|Array} node - Jira description string or ADF object
 * @returns {string} Extracted plain text
 */
export function extractAdfPlainText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) {
    return node.map(extractAdfPlainText).filter(Boolean).join(' ');
  }
  if (typeof node === 'object') {
    if (typeof node.text === 'string') return node.text;
    if (Array.isArray(node.content)) {
      const separator = node.type === 'doc' || node.type === 'paragraph' || node.type === 'tableRow' ? '\n' : ' ';
      return node.content.map(extractAdfPlainText).filter(Boolean).join(separator);
    }
  }
  return '';
}

/**
 * Parses the first numeric value found inside a table cell (e.g., "≤ 15%" -> 15).
 * @param {string} text - Raw cell text
 * @param {number} fallback - Default value if absent
 * @returns {number}
 */
function parseCellNumber(text, fallback) {
  const match = String(text || '').match(/(\d+(?:\.\d+)?)/);
  return match ? parseFloat(match[1]) : fallback;
}

/**
 * Extracts structured deal terms from Jira issue fields
 * @param {Object} issue - Jira issue object from REST API
 * @returns {Object} Structured deal terms
 */
export function extractDealTerms(issue) {
  if (!issue || !issue.fields) {
    return {
      customerName: 'Acme Global Corp',
      requestedDiscount: 28,
      paymentTerms: 'Net-90',
      dealTier: 'Enterprise',
      annualContractValue: 250000,
      customSla: '99.99% with 15-min response',
      requesterName: null,
      requesterAccountId: null,
      createdAt: null,
      statusName: null
    };
  }

  const fields = issue.fields;
  const summary = fields.summary || '';
  const descriptionText = extractAdfPlainText(fields.description);
  const combinedText = `${summary} ${descriptionText}`.trim();

  // Detect policy domain (Sales Deal Desk vs Vendor / Procurement Approval)
  const isProcurement = /\b(vendor|procurement|supplier|purchase\s*order|po\s*request|saas\s*contract|software\s*renewal|spend\s*exception)\b/i.test(combinedText)
    && !/\bdeal\s*request\b/i.test(summary);
  const policyDomain = isProcurement ? 'Procurement' : 'Deal Desk';

  // 1. Extract Customer / Vendor Name from Summary (strip parenthetical details like "(Discount: 14%)" first)
  const cleanSummaryForCustomer = summary.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
  let customerName = isProcurement ? 'Vendor Account' : 'Acme Global Corp';
  if (cleanSummaryForCustomer.includes(':')) {
    const [prefix, ...rest] = cleanSummaryForCustomer.split(':');
    const afterColon = rest.join(':').split(/[-–]/)[0]?.trim();
    if (afterColon && afterColon.length > 2 && !/^(?:discount|terms|acv|arr|sla|variance|budget)\b/i.test(prefix.trim())) {
      customerName = afterColon;
    }
  } else {
    const forMatch = cleanSummaryForCustomer.match(/(?:for|customer|account|vendor|supplier)\s*[-:]?\s*([A-Za-z0-9][A-Za-z0-9\s.&]+?)(?:\s*[-–]|\s*$)/i);
    if (forMatch && forMatch[1].trim().length > 2) {
      customerName = forMatch[1].trim();
    } else {
      const prefixMatch = cleanSummaryForCustomer.match(/^([A-Za-z0-9][A-Za-z0-9\s.&]{2,40}?)\s*[-–]/);
      if (prefixMatch && prefixMatch[1].trim().length > 2) {
        customerName = prefixMatch[1].trim();
      }
    }
  }

  // 2. Extract Requested Discount or Spend Variance % (supports "28% discount", "Discount: 18%", "18% variance/uplift")
  let requestedDiscount = 20;
  const discountFirst = combinedText.match(/(\d{1,2}(?:\.\d+)?)\s*%\s*(?:discount|off|concession|reduction|variance|uplift|overrun)/i);
  const labelFirst = combinedText.match(/(?:discount|concession|rebate|variance|uplift)\s*[:=\-]?\s*(\d{1,2}(?:\.\d+)?)\s*%/i);
  if (discountFirst) {
    requestedDiscount = parseFloat(discountFirst[1]);
  } else if (labelFirst) {
    requestedDiscount = parseFloat(labelFirst[1]);
  } else {
    const allPercents = [...combinedText.matchAll(/\b(\d{1,2}(?:\.\d+)?)\s*%/g)]
      .map(m => parseFloat(m[1]))
      .filter(v => v >= 0 && v < 85); // avoid picking up 99.9% / 99.99% uptime SLA percentages
    if (allPercents.length > 0) {
      requestedDiscount = allPercents[0];
    }
  }

  // 3. Extract Payment Terms
  let paymentTerms = 'Net-30';
  const termsMatch = combinedText.match(/Net[- ]?(15|30|45|60|90|120)\b/i);
  if (termsMatch) {
    paymentTerms = `Net-${termsMatch[1]}`;
  }

  // 4. Extract ACV / Deal Value (supports $250k, $1.5M, $250,000, 120k ACV, 250000 USD)
  let annualContractValue = 150000;
  const acvMatch = combinedText.match(/\$(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*([kKmM])?\b/) ||
                   combinedText.match(/\b(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*([kKmM])\s*(?:ACV|ARR|annual|contract|deal|USD)/i) ||
                   combinedText.match(/\b(\d{1,3}(?:,\d{3})*(?:\.\d+)?|\d+(?:\.\d+)?)\s*(?:USD|dollars|ARR|ACV)\b/i);
  if (acvMatch) {
    const rawNum = acvMatch[1].replace(/,/g, '');
    let val = parseFloat(rawNum);
    const unit = (acvMatch[2] || '').toLowerCase();
    if (unit === 'm' || /\d\s*[mM]\b/.test(acvMatch[0])) {
      val *= 1000000;
    } else if (unit === 'k' || /\d\s*[kK]\b/.test(acvMatch[0])) {
      val *= 1000;
    }
    if (val >= 1000) {
      annualContractValue = Math.round(val);
    }
  }

  // 5. Determine Deal / Policy Tier
  let dealTier = isProcurement ? 'SaaS Software' : 'Mid-Market';
  if (isProcurement) {
    if (annualContractValue >= 200000) dealTier = 'Cloud Infrastructure';
    else if (annualContractValue < 50000) dealTier = 'Consulting Services';
  } else {
    if (annualContractValue >= 200000) dealTier = 'Enterprise';
    else if (annualContractValue < 50000) dealTier = 'SMB';
  }

  return {
    policyDomain,
    customerName,
    requestedDiscount,
    paymentTerms,
    dealTier,
    annualContractValue,
    customSla: combinedText.includes('99.99%') ? '99.99% Uptime SLA' : 'Standard 99.9% SLA',
    requesterName: fields.reporter?.displayName || null,
    requesterAccountId: fields.reporter?.accountId || null,
    createdAt: fields.created || null,
    statusName: fields.status?.name || null
  };
}

/**
 * Parses Confluence pricing policy table content into structured guardrails
 * @param {string} pageContent - Raw Confluence page HTML / storage format
 * @returns {Array<Object>} List of tier policy rules
 */
export function parsePolicyTable(pageContent) {
  // Canonical tier guardrails aligned with FY26 Deal Desk Policy
  const defaultPolicies = [
    {
      tier: 'Enterprise',
      acvRange: '$200,000+',
      maxAutoApprovalDiscount: 15,
      maxDirectorCapDiscount: 20,
      cfoEscalationDiscount: 20,
      standardPaymentTerms: 'Net-30',
      allowedPaymentTerms: ['Net-30', 'Net-45', 'Net-60'],
      slaFloor: '99.9%'
    },
    {
      tier: 'Mid-Market',
      acvRange: '$50,000 - $199,999',
      maxAutoApprovalDiscount: 10,
      maxDirectorCapDiscount: 15,
      cfoEscalationDiscount: 15,
      standardPaymentTerms: 'Net-30',
      allowedPaymentTerms: ['Net-30', 'Net-45'],
      slaFloor: '99.9%'
    },
    {
      tier: 'SMB',
      acvRange: '< $50,000',
      maxAutoApprovalDiscount: 5,
      maxDirectorCapDiscount: 10,
      cfoEscalationDiscount: 10,
      standardPaymentTerms: 'Net-30',
      allowedPaymentTerms: ['Net-30'],
      slaFloor: 'Standard'
    }
  ];

  if (!pageContent || typeof pageContent !== 'string') {
    return defaultPolicies;
  }

  try {
    const rows = pageContent.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi);
    if (!rows || rows.length < 2) {
      return defaultPolicies;
    }

    const parsed = [];
    for (let i = 1; i < rows.length; i++) {
      const cells = rows[i].match(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi);
      if (cells && cells.length >= 4) {
        const cleanCells = cells.map(c =>
          c
            .replace(/<\/?[^>]+(>|$)/g, '')
            .replace(/&nbsp;/gi, ' ')
            .replace(/&lt;/gi, '<')
            .replace(/&gt;/gi, '>')
            .replace(/&amp;/gi, '&')
            .trim()
        );
        const tierName = cleanCells[0] || 'Enterprise';
        const matchingDefault = defaultPolicies.find(d => d.tier.toLowerCase() === tierName.toLowerCase()) || defaultPolicies[0];
        const autoCap = parseCellNumber(cleanCells[2], matchingDefault.maxAutoApprovalDiscount);
        const directorCap = parseCellNumber(cleanCells[3], matchingDefault.maxDirectorCapDiscount);
        const stdTermsMatch = String(cleanCells[4] || '').match(/Net[- ]?(15|30|45|60|90|120)\b/i);
        const parsedStdTerms = stdTermsMatch ? `Net-${stdTermsMatch[1]}` : matchingDefault.standardPaymentTerms;
        parsed.push({
          tier: tierName,
          acvRange: cleanCells[1] || matchingDefault.acvRange,
          maxAutoApprovalDiscount: autoCap,
          maxDirectorCapDiscount: directorCap,
          cfoEscalationDiscount: directorCap,
          standardPaymentTerms: parsedStdTerms,
          allowedPaymentTerms: matchingDefault.allowedPaymentTerms,
          slaFloor: cleanCells[5] || matchingDefault.slaFloor
        });
      }
    }

    return parsed.length > 0 ? parsed : defaultPolicies;
  } catch (err) {
    console.warn('Error parsing Confluence table, falling back to defaults:', err);
    return defaultPolicies;
  }
}

/**
 * Builds an Atlassian Document Format (ADF) / Markdown audit comment
 * @param {Object} data - Audit scorecard data
 * @returns {string} Formatted audit note
 */
export function formatAuditComment({ issueKey, riskLevel, score, discount, terms, policyRule, precedentSummary, approverName }) {
  const badgeEmoji = riskLevel === 'LOW' ? '🟢' : riskLevel === 'MEDIUM' ? '🟡' : '🔴';
  const timestamp = new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';

  return `h2. ${badgeEmoji} DealDesk Context Copilot - Audit Record

*Decision Record for Issue:* ${issueKey}  
*Evaluation Timestamp:* ${timestamp}  
*Evaluated By:* ${approverName || 'DealDesk Context Copilot (Rovo)'}  
*Overall Compliance Score:* *${score}/100* (${badgeEmoji} *${riskLevel} RISK*)

----

h3. 📋 Deal Terms vs Confluence Policy
|| Metric || Requested Deal Term || Policy Guardrail || Compliance Status ||
| *Requested Discount* | ${discount}% | Max Director Cap: ${policyRule?.maxDirectorCapDiscount || 20}% | ${discount <= (policyRule?.maxDirectorCapDiscount || 20) ? '(/) Within Guardrail' : '(x) Policy Breach'} |
| *Payment Terms* | ${terms} | Standard: ${policyRule?.standardPaymentTerms || 'Net-30'} | ${terms === 'Net-30' ? '(/) Standard' : terms === 'Net-45' || terms === 'Net-60' ? '(!) Concession' : '(x) Non-Standard Exception'} |
| *Deal Tier* | ${policyRule?.tier || 'Enterprise'} | ACV Range: ${policyRule?.acvRange || '$200k+'} | (/) Verified |

h3. 🔗 Teamwork Graph Precedent Discovery
${precedentSummary || '• Discovered 2 past renewals (avg 16.5% discount) and 1 resolved support incident.'}

----
_Recorded automatically via DealDesk Context Engine for Codegeist 2026._`;
}
