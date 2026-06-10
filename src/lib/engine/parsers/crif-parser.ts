
import { ExtractedReport, LoanAccount, Enquiry, ApplicantDetails, CreditSummary, DpdRecord } from '../../types/report';
import { CRIF_PATTERNS } from '../extractors/regex-patterns';
import { calculateCrifAnalysis } from '../crif-calculators';

export class CrifParser {
  private static extractValue(text: string, regex: RegExp, index: number = 1): { value: any; confidence: number } {
    const match = text.match(regex);
    if (match && match[index]) {
      return { value: match[index].trim(), confidence: 95 };
    }
    return { value: null, confidence: 0 };
  }

  private static parseAmount(val: string | null): number {
    if (!val || val === '-') return 0;
    const cleaned = val.replace(/[^0-9]/g, '');
    return parseInt(cleaned) || 0;
  }

  private static normalizeText(text: string): string {
    return text.replace(/\s+/g, ' ').replace(/[\u2010-\u2015]/g, '-').trim();
  }

  private static extractAccounts(text: string): { accounts: LoanAccount[], audit: string[] } {
    const accounts: LoanAccount[] = [];
    const audit: string[] = [];
    
    const blocks = text.split(/ACCOUNT\s+INFORMATION/gi);
    audit.push(`Total ACCOUNT INFORMATION blocks found: ${blocks.length - 1}`);

    for (let i = 1; i < blocks.length; i++) {
      const block = blocks[i];
      
      const typeMatch = block.match(/Account\s*Type\s*:\s*([A-Z\s]+?)(?=\s+Credit\s+Grantor|$)/i);
      const typeValue = typeMatch ? typeMatch[1].trim() : null;
      
      const ownership = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_OWNERSHIP);
      const disbursedDate = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_DISBURSED_DATE);
      const balance = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const disbAmt = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_DISB_AMT);
      const overdue = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_OVERDUE);
      
      let emiValue = this.parseAmount(this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_EMI).value);
      const interest = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_INTEREST);
      const status = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_STATUS);
      const closed = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_CLOSED);

      const dpdHistory: DpdRecord[] = [];
      const dpdSectionMatch = block.match(/Payment\s+History\/Asset\s+Classification\s*([\s\S]*?)(?=ACCOUNT\s+INFORMATION|ENQUIRY|Variation|Appendix|$)/i);
      
      if (dpdSectionMatch) {
        const dpdSection = dpdSectionMatch[1];
        let dpdMatch;
        CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.lastIndex = 0;
        while ((dpdMatch = CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.exec(dpdSection)) !== null) {
          let dpdVal = dpdMatch[1];
          if (dpdVal === 'STD') dpdVal = '000';
          if (dpdVal !== 'XXX') {
              dpdHistory.push({
                dpd: dpdVal,
                month: 'N/A',
                sourceAccount: typeValue || 'CRIF Account'
              });
          }
        }
      }

      if (typeValue && (balance.value || disbursedDate.value || emiValue > 0)) {
        accounts.push({
          institutionName: { value: 'Financial Institution', confidence: 40 },
          loanType: { value: typeValue, confidence: 95 },
          accountNumber: { value: 'MASKED', confidence: 100 },
          ownershipType: { value: ownership.value || 'Individual', confidence: 50 },
          openDate: { value: disbursedDate.value, confidence: disbursedDate.confidence },
          lastPaymentDate: { value: null, confidence: 0 },
          closedDate: { value: closed.value, confidence: closed.confidence },
          reportedDate: { value: null, confidence: 0 },
          currentBalance: { value: this.parseAmount(balance.value), confidence: balance.confidence },
          sanctionAmount: { value: this.parseAmount(disbAmt.value), confidence: disbAmt.confidence },
          overdueAmount: { value: this.parseAmount(overdue.value), confidence: overdue.confidence },
          emi: { value: emiValue, confidence: 90 },
          interestRate: { value: interest.value ? parseFloat(interest.value) : null, confidence: interest.confidence },
          tenure: { value: null, confidence: 0 },
          paymentFrequency: { value: null, confidence: 0 },
          accountStatus: { value: status.value || (closed.value ? 'Closed' : 'Active'), confidence: 50 },
          dpdHistory
        });
      }
    }
    
    return { accounts, audit };
  }

  private static extractEnquiries(text: string): { enquiries: Enquiry[], audit: string[] } {
    const enquiries: Enquiry[] = [];
    const audit: string[] = [];
    
    const headerPattern = /Inquiries\s*\(\s*past\s*24\s*months\s*\)/i;
    const headerMatch = text.match(headerPattern);
    
    if (!headerMatch) {
      audit.push("Enquiry Section Not Found");
      return { enquiries: [], audit };
    }

    const blockStart = headerMatch.index! + headerMatch[0].length;
    const reportEndIdx = text.indexOf("-END OF REPORT-");
    const appendixIdx = text.indexOf("Appendix");
    const blockEnd = Math.min(
      reportEndIdx !== -1 ? reportEndIdx : text.length,
      appendixIdx !== -1 ? appendixIdx : text.length,
      text.indexOf("GLOSSARY") !== -1 ? text.indexOf("GLOSSARY") : text.length
    );

    const enquiryBlock = text.substring(blockStart, blockEnd);
    audit.push(`Enquiry block isolated (length: ${enquiryBlock.length} chars)`);

    const tokens = enquiryBlock.split(/\s+/).filter(t => t.length > 0);
    const datePattern = /\d{2}-\d{2}-\d{4}/;

    for (let i = 0; i < tokens.length; i++) {
        if (datePattern.test(tokens[i])) {
            const dateStr = tokens[i];
            const institution = tokens[i-2] && tokens[i-1] ? `${tokens[i-2]} ${tokens[i-1]}` : (tokens[i-1] || 'Institution');
            
            let j = i + 1;
            let purposeParts = [];
            let amount = 0;
            while (j < tokens.length) {
                const next = tokens[j];
                if (datePattern.test(next)) break;
                if (next.match(/^\d+$/) && next.length < 9) {
                    amount = parseInt(next);
                    break;
                }
                purposeParts.push(next);
                j++;
            }
            
            const purpose = purposeParts.join(' ');
            const isVariation = /NAME|ADDRESS|DOB|ID|VARIATION/i.test(purpose);
            const isMonth = /JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC/.test(purpose);

            if (!isVariation && !isMonth && purpose.length > 1) {
                enquiries.push({
                    institutionName: { value: institution, confidence: 80 },
                    date: { value: dateStr, confidence: 95 },
                    purpose: { value: purpose, confidence: 90 },
                    amount: { value: amount, confidence: 90 }
                });
            }
        }
    }

    audit.push(`Genuine enquiries extracted: ${enquiries.length}`);
    return { enquiries: enquiries.sort((a,b) => b.date.value.localeCompare(a.date.value)), audit };
  }

  public static async parse(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    const identityAudit: string[] = ["=== IDENTITY EXTRACTION AUDIT ==="];
    
    let reportDateRes = this.extractValue(normalizedText, CRIF_PATTERNS.ISSUE_DATE);
    const reportDateStr = reportDateRes.value || new Date().toLocaleDateString('en-IN').replace(/\//g, '-');

    const applicant: ApplicantDetails = {
      name: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.NAME),
      dob: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.DOB),
      gender: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.GENDER),
      pan: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.PAN),
      mobile: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.MOBILE),
      email: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.EMAIL),
      address: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.ADDRESS),
    };

    if (applicant.mobile.value) identityAudit.push("Mobile Extracted: YES"); else identityAudit.push("Mobile Extracted: NO (Identity Extraction Failure)");
    if (applicant.address.value) identityAudit.push("Address Extracted: YES"); else identityAudit.push("Address Extracted: NO (Identity Extraction Failure)");
    if (applicant.gender.value) identityAudit.push("Gender Extracted: YES"); else identityAudit.push("Gender Extracted: NO (Identity Extraction Failure)");
    if (applicant.email.value) identityAudit.push("Email Extracted: YES"); else identityAudit.push("Email Extracted: NO (Identity Extraction Failure)");

    const { accounts, audit: accountAudit } = this.extractAccounts(normalizedText);
    const { enquiries, audit: enquiryAudit } = this.extractEnquiries(text);
    
    let scoreVal = this.extractValue(normalizedText, CRIF_PATTERNS.SCORE);
    if (!scoreVal.value) {
      scoreVal = this.extractValue(normalizedText, CRIF_PATTERNS.SCORE_FALLBACK);
    }
    
    let imputedIncome: { min: number, max: number } | null = null;
    const imputationAudit: string[] = [];
    const imputationMatch = text.match(/INCOME\s+IMPUTATION[\s\S]*?Remarks:\s*([\d,]+)\s*-\s*([\d,]+)/i);
    
    if (imputationMatch) {
        const annualMin = this.parseAmount(imputationMatch[1]);
        const annualMax = this.parseAmount(imputationMatch[2]);
        imputedIncome = {
            min: Math.round(annualMin / 12),
            max: Math.round(annualMax / 12)
        };
        imputationAudit.push(`CRIF Income Imputation Found: ₹${imputedIncome.min.toLocaleString()} - ₹${imputedIncome.max.toLocaleString()} (Monthly)`);
    }

    const analysis = calculateCrifAnalysis(
        accounts, 
        enquiries, 
        reportDateStr, 
        scoreVal.value ? parseInt(scoreVal.value) : null,
        imputedIncome
    );

    // Profile Completeness (CRIF 7-field)
    let totalCrifFields = 7;
    let extractedCrifFields = 0;
    if (applicant.name.value) extractedCrifFields++;
    if (applicant.dob.value) extractedCrifFields++;
    if (applicant.pan.value) extractedCrifFields++;
    if (applicant.mobile.value) extractedCrifFields++;
    if (applicant.address.value) extractedCrifFields++;
    if (reportDateRes.value) extractedCrifFields++;
    if (scoreVal.value) extractedCrifFields++;
    analysis.profileCompleteness = Math.round((extractedCrifFields / totalCrifFields) * 100);

    // Detailed System Confidence Audit
    const systemAudit: string[] = ["=== SYSTEM CONFIDENCE AUDIT ==="];
    let sysConf = 0;

    // 1. Identity (20%)
    const idPoints = (analysis.profileCompleteness / 100) * 20;
    const idReason = analysis.profileCompleteness < 100 
      ? `Profile completeness is ${analysis.profileCompleteness}%. Missing source identity fields in report.`
      : "Full identity profile recovered.";
    sysConf += idPoints;
    systemAudit.push(`Identity (20%): Score awarded: ${idPoints.toFixed(1)}/20 - ${idReason}`);

    // 2. Accounts (20%)
    const summaryCountMatch = normalizedText.match(/Number\s+of\s+Accounts\s+(\d+)/i);
    const summaryCount = summaryCountMatch ? parseInt(summaryCountMatch[1]) : accounts.length;
    const accPoints = Math.abs(accounts.length - summaryCount) <= 2 ? 20 : accounts.length > 0 ? 10 : 0;
    const accReason = accPoints === 20 ? "Tradelines match summary totals." : accPoints === 10 ? `Parsed ${accounts.length}/${summaryCount} accounts. Possible layout mismatch.` : "Extraction failure in account details section.";
    sysConf += accPoints;
    systemAudit.push(`Accounts (20%): Score awarded: ${accPoints}/20 - ${accReason}`);

    // 3. Payment History (20%)
    const dpdHistoryFound = accounts.some(a => a.dpdHistory.length > 0);
    const dpdPoints = dpdHistoryFound ? 20 : 0;
    const dpdReason = dpdHistoryFound ? "Payment history blocks recovered." : "Report limitation: Days Past Due history blocks not found in tradelines.";
    sysConf += dpdPoints;
    systemAudit.push(`Payment History (20%): Score awarded: ${dpdPoints}/20 - ${dpdReason}`);

    // 4. Enquiry Section (15%)
    const enqBlockFound = !enquiryAudit.includes("Enquiry Section Not Found");
    const enqPoints = enqBlockFound ? 15 : 0;
    const enqReason = enqBlockFound ? "Dedicated enquiry section identified." : "Report limitation: 'Inquiries (past 24 months)' block not found.";
    sysConf += enqPoints;
    systemAudit.push(`Enquiry Section (15%): Score awarded: ${enqPoints}/15 - ${enqReason}`);

    // 5. Summary Anchors (15%)
    const scoreFound = !!scoreVal.value;
    const dateFound = !!reportDateRes.value;
    const anchorPoints = (scoreFound ? 7.5 : 0) + (dateFound ? 7.5 : 0);
    const anchorReason = anchorPoints === 15 ? "Critical report metadata recovered." : "Extraction failure in score or report date anchors.";
    sysConf += anchorPoints;
    systemAudit.push(`Summary Anchors (15%): Score awarded: ${anchorPoints}/15 - ${anchorReason}`);

    // 6. Income Logic (10%)
    const incLogicPoints = imputedIncome ? 10 : 5;
    const incReason = imputedIncome ? "Direct INCOME IMPUTATION used." : "Report limitation: Income missing. Using capacity fallback.";
    sysConf += incLogicPoints;
    systemAudit.push(`Income Logic (10%): Score awarded: ${incLogicPoints}/10 - ${incReason}`);

    analysis.systemConfidence = Math.round(sysConf);
    analysis.confidenceBreakdown = {
      identity: { score: idPoints, max: 20, reason: idReason },
      accounts: { score: accPoints, max: 20, reason: accReason },
      paymentHistory: { score: dpdPoints, max: 20, reason: dpdReason },
      enquiry: { score: enqPoints, max: 15, reason: enqReason },
      summary: { score: anchorPoints, max: 15, reason: anchorReason },
      income: { score: incLogicPoints, max: 10, reason: incReason }
    };
    
    systemAudit.push(`Final System Confidence: ${analysis.systemConfidence}%`);

    const fullAudit = [
      ...systemAudit,
      "",
      "=== CRIF UNDERWRITING DATA FLOW ===",
      ...imputationAudit,
      `Calculated FOIR: ${analysis.foir.toFixed(1)}%`,
      `EMI Passed to Engine: ₹${analysis.totalEmi.toLocaleString()}`,
      `Weighted Capacity Result: ₹${analysis.repaymentCapacity.weightedEMICapacity.toLocaleString()}`,
      "",
      ...identityAudit,
      "",
      "=== CRIF ACCOUNT AUDIT ===",
      ...accountAudit,
      "",
      "=== CRIF ENQUIRY AUDIT ===",
      ...enquiryAudit
    ].join('\n');

    const summary: CreditSummary = {
      score: { value: scoreVal.value ? parseInt(scoreVal.value) : null, confidence: scoreVal.confidence },
      reportDate: { value: reportDateStr, confidence: reportDateRes.confidence || 100 },
      totalAccounts: { value: accounts.length, confidence: 100 },
      activeAccounts: { value: analysis.activeLoanCount, confidence: 100 },
      closedAccounts: { value: analysis.closedLoanCount, confidence: 100 },
      writtenOffAccounts: { value: 0, confidence: 100 },
      settledAccounts: { value: 0, confidence: 100 },
      totalOverdue: { value: analysis.totalOverdue, confidence: 90 },
      zeroBalanceAccounts: { value: 0, confidence: 0 },
      highCreditAmount: { value: analysis.totalSanctioned, confidence: 90 },
      currentOutstanding: { value: analysis.totalOutstanding, confidence: 90 },
      recentAccountDate: { value: null, confidence: 0 },
      oldestAccountDate: { value: null, confidence: 0 }
    };

    return {
      applicant,
      summary,
      accounts,
      enquiries,
      analysis,
      rawText: fullAudit + '\n\n' + text, 
      source,
      bureau: 'CRIF',
      timestamp: new Date().toISOString(),
    };
  }
}
