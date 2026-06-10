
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
    
    // First isolate the Account Details section
    const sectionMatch = text.match(CRIF_PATTERNS.ACCOUNTS.SECTION_BOUNDARY);
    if (!sectionMatch) {
      audit.push("CRITICAL: Account Details section boundary not found.");
      return { accounts: [], audit };
    }

    const sectionContent = sectionMatch[1];
    audit.push(`Account section found. Content length: ${sectionContent.length}`);

    // Reset regex state
    CRIF_PATTERNS.ACCOUNTS.BLOCK_SPLITTER.lastIndex = 0;
    let match;
    let blockCount = 0;
    let summaryBlocksCount = 0;
    let validAccountsCount = 0;

    while ((match = CRIF_PATTERNS.ACCOUNTS.BLOCK_SPLITTER.exec(sectionContent)) !== null) {
      const block = match[0];
      blockCount++;
      
      // 1. Check for Summary Block (Ignore blocks that are just aggregates)
      const summaryIndicators = [
        "Number of Accounts",
        "Active Accounts",
        "Overdue Accounts",
        "Secured Accounts",
        "UnSecured Accounts",
        "Total Current Balance",
        "Total Sanctioned Amount",
        "Total Disbursed Amount"
      ];

      const isSummary = summaryIndicators.some(indicator => 
        new RegExp(indicator.replace(/\s+/g, '\\s+'), 'i').test(block)
      );

      if (isSummary) {
        summaryBlocksCount++;
        audit.push(`Block ${blockCount} identified as SUMMARY - skipping.`);
        continue;
      }

      const inst = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_INSTITUTION);
      const type = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_TYPE);
      const status = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_STATUS);
      const opened = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_OPENED);
      const closed = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_CLOSED);
      const sanctioned = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_DISBURSED);
      const balStr = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const overdueStr = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_OVERDUE);
      const emiStr = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_EMI);

      const dpdHistory: DpdRecord[] = [];
      const dpdSectionMatch = block.match(CRIF_PATTERNS.ACCOUNTS.DPD_SECTION);
      
      if (dpdSectionMatch) {
        const dpdSection = dpdSectionMatch[1];
        let dpdMatch;
        CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.lastIndex = 0;
        while ((dpdMatch = CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.exec(dpdSection)) !== null) {
          const val = dpdMatch[1];
          dpdHistory.push({ 
            dpd: val, 
            month: 'N/A', 
            sourceAccount: type.value || 'CRIF Account' 
          });
        }
      }

      // 2. Validate Account Record (Must contain at least TWO key tradeline indicators)
      let indicatorsCount = 0;
      if (opened.value) indicatorsCount++;
      if (type.value) indicatorsCount++;
      if (balStr.value && this.parseAmount(balStr.value) > 0) indicatorsCount++;
      if (sanctioned.value && this.parseAmount(sanctioned.value) > 0) indicatorsCount++;
      if (status.value) indicatorsCount++;
      if (dpdHistory.length > 0) indicatorsCount++;

      if (indicatorsCount >= 2 && (inst.value || type.value)) {
        accounts.push({
          institutionName: { value: inst.value || 'Institution', confidence: inst.confidence || 40 },
          loanType: { value: type.value || 'Account', confidence: type.confidence || 50 },
          accountNumber: { value: 'MASKED', confidence: 100 },
          ownershipType: { value: 'Individual', confidence: 50 },
          openDate: { value: opened.value, confidence: opened.confidence },
          lastPaymentDate: { value: null, confidence: 0 },
          closedDate: { value: closed.value, confidence: closed.confidence },
          reportedDate: { value: null, confidence: 0 },
          currentBalance: { value: this.parseAmount(balStr.value), confidence: balStr.confidence },
          sanctionAmount: { value: this.parseAmount(sanctioned.value), confidence: sanctioned.confidence },
          overdueAmount: { value: this.parseAmount(overdueStr.value), confidence: overdueStr.confidence },
          emi: { value: this.parseAmount(emiStr.value), confidence: emiStr.confidence },
          interestRate: { value: null, confidence: 0 },
          tenure: { value: null, confidence: 0 },
          paymentFrequency: { value: null, confidence: 0 },
          accountStatus: { value: status.value || 'Active', confidence: status.confidence },
          dpdHistory
        });
        validAccountsCount++;
        audit.push(`Block ${blockCount}: VALID TRADELINE extracted (${inst.value || 'Unknown'}).`);
      } else {
        audit.push(`Block ${blockCount} discarded: Insufficient tradeline indicators (${indicatorsCount}).`);
      }
    }
    
    audit.push(`--- CRIF EXTRACTION SUMMARY ---`);
    audit.push(`Summary Blocks Found (and ignored): ${summaryBlocksCount}`);
    audit.push(`Valid Tradelines Extracted: ${validAccountsCount}`);
    audit.push(`Total Blocks Scanned: ${blockCount}`);
    
    return { accounts, audit };
  }

  private static extractEnquiries(text: string): Enquiry[] {
    const enquiries: Enquiry[] = [];
    let match;
    CRIF_PATTERNS.ENQUIRIES.ROW.lastIndex = 0;
    while ((match = CRIF_PATTERNS.ENQUIRIES.ROW.exec(text)) !== null) {
      enquiries.push({
        institutionName: { value: 'Financial Institution', confidence: 60 },
        date: { value: match[1], confidence: 95 },
        purpose: { value: match[2].trim(), confidence: 90 },
        amount: { value: this.parseAmount(match[3]), confidence: 90 }
      });
    }
    return enquiries;
  }

  public static async parse(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    
    // Use Date of Issue as reference date
    const reportDateRes = this.extractValue(normalizedText, CRIF_PATTERNS.ISSUE_DATE);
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

    const { accounts, audit } = this.extractAccounts(normalizedText);
    const enquiries = this.extractEnquiries(normalizedText);
    
    let scoreVal = this.extractValue(normalizedText, CRIF_PATTERNS.SCORE);
    if (!scoreVal.value) {
      scoreVal = this.extractValue(normalizedText, CRIF_PATTERNS.SCORE_FALLBACK);
    }
    
    const analysis = calculateAnalysis(accounts, enquiries, reportDateStr, scoreVal.value ? parseInt(scoreVal.value) : null);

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
    const enquiryScore = enquiries.length > 0 ? 100 : 50;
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
      totalOverdue: { value: this.parseAmount(this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.OVERDUE_ACCOUNTS).value), confidence: 90 },
      zeroBalanceAccounts: { value: 0, confidence: 0 },
      highCreditAmount: { value: this.parseAmount(this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.TOTAL_SANCTIONED).value), confidence: 90 },
      currentOutstanding: { value: this.parseAmount(this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.TOTAL_BALANCE).value), confidence: 90 },
      recentAccountDate: { value: null, confidence: 0 },
      oldestAccountDate: { value: null, confidence: 0 }
    };

    return {
      applicant,
      summary,
      accounts,
      enquiries,
      analysis,
      rawText: audit.join('\n') + '\n\n' + text, // Include audit at top of raw text for visibility
      source,
      bureau: 'CRIF',
      timestamp: new Date().toISOString(),
    };
  }
}
