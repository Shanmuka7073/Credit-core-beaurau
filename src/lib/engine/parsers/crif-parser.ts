
import { ExtractedReport, LoanAccount, Enquiry, ApplicantDetails, CreditSummary, DpdRecord } from '../../types/report';
import { CRIF_PATTERNS } from '../extractors/regex-patterns';
import { calculateAnalysis } from '../calculators';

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
    
    const summaryCountMatch = text.match(CRIF_PATTERNS.SUMMARY.TOTAL_ACCOUNTS);
    const expectedCount = summaryCountMatch ? parseInt(summaryCountMatch[1]) : 0;
    audit.push(`Bureau Summary Expected Accounts: ${expectedCount}`);

    // Split report by "ACCOUNT INFORMATION" anchor
    const blocks = text.split(/ACCOUNT\s+INFORMATION/gi);
    audit.push(`Total ACCOUNT INFORMATION blocks found: ${blocks.length - 1}`);

    for (let i = 1; i < blocks.length; i++) {
      const block = blocks[i];
      
      const type = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_TYPE);
      const ownership = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_OWNERSHIP);
      const disbursedDate = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_DISBURSED_DATE);
      const balance = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const disbAmt = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_DISB_AMT);
      const overdue = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_OVERDUE);
      const emi = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_EMI);
      const interest = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_INTEREST);
      const status = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_STATUS);
      const closed = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_CLOSED);

      const dpdHistory: DpdRecord[] = [];
      const dpdSectionMatch = block.match(/Payment\s+History\/Asset\s+Classification\s*([\s\S]*?)(?=ACCOUNT\s+INFORMATION|ENQUIRY|Variation|Variation|$)/i);
      
      if (dpdSectionMatch) {
        const dpdSection = dpdSectionMatch[1];
        let dpdMatch;
        CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.lastIndex = 0;
        while ((dpdMatch = CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.exec(dpdSection)) !== null) {
          let dpdVal = dpdMatch[1];
          if (dpdVal === 'STD') dpdVal = '000';
          
          dpdHistory.push({
            dpd: dpdVal,
            month: 'N/A',
            sourceAccount: type.value || 'CRIF Account'
          });
        }
      }

      // Validation: Block must contain enough markers to be a tradeline
      const markers = [
        type.value, 
        balance.value, 
        disbursedDate.value, 
        dpdHistory.length > 0, 
        this.parseAmount(emi.value) > 0
      ].filter(Boolean).length;
      
      if (markers >= 2) {
        accounts.push({
          institutionName: { value: 'Financial Institution', confidence: 40 },
          loanType: { value: type.value || 'Account', confidence: type.confidence || 50 },
          accountNumber: { value: 'MASKED', confidence: 100 },
          ownershipType: { value: ownership.value || 'Individual', confidence: ownership.confidence || 50 },
          openDate: { value: disbursedDate.value, confidence: disbursedDate.confidence },
          lastPaymentDate: { value: null, confidence: 0 },
          closedDate: { value: closed.value, confidence: closed.confidence },
          reportedDate: { value: null, confidence: 0 },
          currentBalance: { value: this.parseAmount(balance.value), confidence: balance.confidence },
          sanctionAmount: { value: this.parseAmount(disbAmt.value), confidence: disbAmt.confidence },
          overdueAmount: { value: this.parseAmount(overdue.value), confidence: overdue.confidence },
          emi: { value: this.parseAmount(emi.value), confidence: emi.confidence },
          interestRate: { value: interest.value ? parseFloat(interest.value) : null, confidence: interest.confidence },
          tenure: { value: null, confidence: 0 },
          paymentFrequency: { value: null, confidence: 0 },
          accountStatus: { value: status.value || (closed.value ? 'Closed' : 'Active'), confidence: 50 },
          dpdHistory
        });
      }
    }

    if (expectedCount > 0 && accounts.length < (expectedCount * 0.8)) {
      audit.push(`WARNING: CRIF account extraction incomplete. Extracted ${accounts.length}/${expectedCount}`);
    } else {
      audit.push(`CRIF Account Extraction Success: Found ${accounts.length} valid tradelines.`);
    }
    
    return { accounts, audit };
  }

  private static extractEnquiries(text: string): { enquiries: Enquiry[], audit: string[] } {
    const enquiries: Enquiry[] = [];
    const audit: string[] = [];
    
    // 1. Locate the absolute end boundary
    const endMarkers = ["-END OF REPORT-", "Appendix", "GLOSSARY"];
    let endIdx = -1;
    for (const marker of endMarkers) {
      const idx = text.indexOf(marker);
      if (idx !== -1 && (endIdx === -1 || idx < endIdx)) {
        endIdx = idx;
      }
    }
    const textUpToEnd = endIdx !== -1 ? text.substring(0, endIdx) : text;
    if (endIdx !== -1) audit.push(`End marker found at index ${endIdx}`);

    // 2. Locate the dedicated enquiry section header
    const sectionHeaders = [
      /Inquiries\s*\(past\s*24\s*months\)/i,
      /ENQUIRY\s+DETAILS/i,
      /INQUIRY\s+DETAILS/i,
      /ENQUIRY\s+HISTORY/i,
      /Member\s+Inquiries/i
    ];

    let startIdx = -1;
    for (const header of sectionHeaders) {
      const match = textUpToEnd.match(header);
      if (match) {
        startIdx = match.index! + match[0].length;
        audit.push(`Enquiry block header found: "${match[0]}"`);
        break;
      }
    }

    if (startIdx === -1) {
      audit.push("Enquiry section located = NO (Enquiry section not found)");
      return { enquiries: [], audit };
    }

    // 3. Isolate the block strictly between header and end/next section
    const textAfterHeader = textUpToEnd.substring(startIdx);
    const nextSectionMatch = textAfterHeader.match(/ACCOUNT\s+INFORMATION/i);
    const enquiryBlockLimit = nextSectionMatch ? nextSectionMatch.index! : textAfterHeader.length;
    const enquirySectionContent = textAfterHeader.substring(0, enquiryBlockLimit);
    
    audit.push(`Enquiry block located = YES (Length: ${enquirySectionContent.length} chars)`);

    // 4. Parse rows inside the isolated block
    // Pattern accounts for: Institution | [Type] | Date | Purpose | Amount
    const altRowRegex = /([A-Z0-9\s&.,\-]{2,50})\s+(?:[A-Z]{2,3}\s+)?(\d{2}[-/]\d{2}[-/]\d{4})\s+([A-Z0-9\s&.,\-]+?)\s+([\d,]+|-)/gi;
    const rowRegex = /(\d{2}[-/]\d{2}[-/]\d{4})\s+([A-Z0-9\s&.,\-]+?)\s+([\d,]+|-)/gi;

    const parsedDates: string[] = [];

    let match;
    altRowRegex.lastIndex = 0;
    while ((match = altRowRegex.exec(enquirySectionContent)) !== null) {
      const institution = match[1].trim();
      const dateStr = match[2];
      const purpose = match[3].trim();
      const amountVal = this.parseAmount(match[4]);

      if (this.isValidEnquiryRow(purpose, amountVal)) {
        enquiries.push({
          institutionName: { value: institution, confidence: 90 },
          date: { value: dateStr, confidence: 95 },
          purpose: { value: purpose, confidence: 90 },
          amount: { value: amountVal, confidence: 90 }
        });
        parsedDates.push(dateStr);
      }
    }

    if (enquiries.length === 0) {
      rowRegex.lastIndex = 0;
      while ((match = rowRegex.exec(enquirySectionContent)) !== null) {
        const dateStr = match[1];
        const purpose = match[2].trim();
        const amountVal = this.parseAmount(match[3]);

        if (this.isValidEnquiryRow(purpose, amountVal)) {
          enquiries.push({
            institutionName: { value: 'Financial Institution', confidence: 60 },
            date: { value: dateStr, confidence: 95 },
            purpose: { value: purpose, confidence: 90 },
            amount: { value: amountVal, confidence: 90 }
          });
          parsedDates.push(dateStr);
        }
      }
    }

    audit.push(`Enquiry rows extracted = ${enquiries.length}`);
    if (parsedDates.length > 0) audit.push(`Enquiry dates parsed: ${parsedDates.join(', ')}`);

    return { 
      enquiries: enquiries.sort((a, b) => b.date.value.split(/[-/]/).reverse().join('-').localeCompare(a.date.value.split(/[-/]/).reverse().join('-'))), 
      audit 
    };
  }

  private static isValidEnquiryRow(purpose: string, amount: number): boolean {
    const isMonthTable = /JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC/i.test(purpose);
    const isYearLabel = amount >= 2015 && amount <= 2035;
    const isVariation = /VARIATION|REPORTED|NAME|ADDRESS|PHONE|DATE\s+OF|ID\s+DETAILS|EMAIL|MOBILE/i.test(purpose);
    const isMetadata = /GRANTOR|ACCOUNT\s+TYPE|TYPE\s+OF|REMARK|ACCOUNT\s+INFORMATION/i.test(purpose);

    return !isMonthTable && !isYearLabel && !isVariation && !isMetadata && purpose.length >= 2;
  }

  public static async parse(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    
    // Reference Date Extraction (Date of Issue / Date of Request)
    let reportDateRes = this.extractValue(normalizedText, CRIF_PATTERNS.ISSUE_DATE);
    if (!reportDateRes.value) {
      reportDateRes = this.extractValue(normalizedText, /Date\s+of\s+Request:\s*(\d{2}-\d{2}-\d{4})/i);
    }
    const reportDateStr = reportDateRes.value || new Date().toLocaleDateString('en-IN').replace(/\//g, '-');

    const applicant: ApplicantDetails = {
      name: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.NAME),
      dob: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.DOB),
      gender: { value: null, confidence: 0 },
      pan: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.PAN),
      mobile: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.MOBILE),
      email: { value: null, confidence: 0 },
      address: { value: null, confidence: 0 },
    };

    const { accounts, audit: accountAudit } = this.extractAccounts(normalizedText);
    const { enquiries, audit: enquiryAudit } = this.extractEnquiries(normalizedText);
    
    let scoreVal = this.extractValue(normalizedText, CRIF_PATTERNS.SCORE);
    if (!scoreVal.value) {
      scoreVal = this.extractValue(normalizedText, CRIF_PATTERNS.SCORE_FALLBACK);
    }
    
    const analysis = calculateAnalysis(accounts, enquiries, reportDateStr, scoreVal.value ? parseInt(scoreVal.value) : null);

    // Sanity check for enquiry extraction
    if (accounts.length > 0 && analysis.vintage > 0 && enquiries.length === 0) {
      enquiryAudit.push("Possible enquiry extraction failure: Profile has active history but 0 enquiries parsed.");
    }

    // Profile Completeness
    let totalFields = 0;
    let extractedFields = 0;
    Object.values(applicant).forEach(v => {
      if (v.value !== null) {
        totalFields++;
        if (v.value !== '' && v.value !== 0) extractedFields++;
      }
    });
    totalFields += 2; // Score + Report Date
    if (scoreVal.value) extractedFields++;
    if (reportDateRes.value) extractedFields++;
    
    analysis.profileCompleteness = Math.round((extractedFields / totalFields) * 100);

    // System Confidence
    const weights = {
      identity: 0.20,
      accounts: 0.20,
      dpd: 0.20,
      enquiry: 0.15,
      summary: 0.15,
      income: 0.10
    };

    const identityScore = analysis.profileCompleteness;
    const accountScore = accounts.length > 0 ? 100 : 0;
    const dpdScore = accounts.some(a => a.dpdHistory.length > 0) ? 95 : 100;
    const enquiryScore = enquiries.length > 0 ? 100 : (enquiryAudit.some(a => a.includes("located = NO")) ? 0 : 50);
    const summaryScore = (scoreVal.value ? 50 : 0) + (reportDateRes.value ? 50 : 0);
    const incomeScore = analysis.estimatedIncome.confidence === 'High' ? 100 : analysis.estimatedIncome.confidence === 'Medium' ? 75 : 50;

    analysis.systemConfidence = Math.round(
      (identityScore * weights.identity) +
      (accountScore * weights.accounts) +
      (dpdScore * weights.dpd) +
      (enquiryScore * weights.enquiry) +
      (summaryScore * weights.summary) +
      (incomeScore * weights.income)
    );

    const summary: CreditSummary = {
      score: { value: scoreVal.value ? parseInt(scoreVal.value) : null, confidence: scoreVal.confidence },
      reportDate: { value: reportDateStr, confidence: reportDateRes.confidence || 100 },
      totalAccounts: { value: accounts.length, confidence: 100 },
      activeAccounts: { value: analysis.activeLoanCount, confidence: 100 },
      closedAccounts: { value: analysis.closedLoanCount, confidence: 100 },
      writtenOffAccounts: { value: 0, confidence: 100 },
      settledAccounts: { value: 0, confidence: 100 },
      totalOverdue: { value: this.parseAmount(this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.TOTAL_OVERDUE_AMT).value), confidence: 90 },
      zeroBalanceAccounts: { value: 0, confidence: 0 },
      highCreditAmount: { value: this.parseAmount(this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.TOTAL_SANCTIONED).value), confidence: 90 },
      currentOutstanding: { value: this.parseAmount(this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.TOTAL_BALANCE).value), confidence: 90 },
      recentAccountDate: { value: null, confidence: 0 },
      oldestAccountDate: { value: null, confidence: 0 }
    };

    const fullAudit = [
      "=== CRIF ACCOUNT AUDIT ===",
      ...accountAudit,
      "",
      "=== CRIF ENQUIRY AUDIT ===",
      ...enquiryAudit
    ].join('\n');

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
