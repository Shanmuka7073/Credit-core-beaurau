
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

  private static extractAccounts(text: string): LoanAccount[] {
    const accounts: LoanAccount[] = [];
    let match;
    
    while ((match = CRIF_PATTERNS.ACCOUNTS.BLOCK_SPLITTER.exec(text)) !== null) {
      const block = match[1];
      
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
      const paymentSectionMatch = block.match(CRIF_PATTERNS.ACCOUNTS.PAYMENT_HISTORY_SECTION);
      
      if (paymentSectionMatch) {
        const paymentSection = paymentSectionMatch[1];
        let dpdMatch;
        // CRIF often lists DPD as a sequence of numbers or asset classes
        while ((dpdMatch = CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.exec(paymentSection)) !== null) {
          const val = dpdMatch[1];
          // CRIF DPD mapping: if numeric, it's the DPD. If asset class, map it.
          // Note: month extraction for CRIF can be tricky in OCR; we'll try to find nearby dates or infer.
          dpdHistory.push({ 
            dpd: val, 
            month: 'N/A', // Simple inference or placeholder
            sourceAccount: type.value || 'CRIF Account' 
          });
        }
      }

      if (inst.value || type.value || balStr.value) {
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
      }
    }
    return accounts;
  }

  private static extractEnquiries(text: string): Enquiry[] {
    const enquiries: Enquiry[] = [];
    let match;
    while ((match = CRIF_PATTERNS.ENQUIRIES.ROW.exec(text)) !== null) {
      enquiries.push({
        institutionName: { value: 'Financial Institution', confidence: 50 }, // CRIF layout varies
        date: { value: match[1], confidence: 95 },
        purpose: { value: match[2].trim(), confidence: 90 },
        amount: { value: this.parseAmount(match[3]), confidence: 90 }
      });
    }
    return enquiries;
  }

  public static async parse(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    const reportDateRes = this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.REPORT_DATE);
    const reportDateStr = reportDateRes.value || new Date().toLocaleDateString('en-IN').replace(/\//g, '-');

    const applicant: ApplicantDetails = {
      name: { value: 'CRIF Applicant', confidence: 50 }, // Dynamic extraction needed for CRIF layout
      dob: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.DOB),
      gender: { value: null, confidence: 0 },
      pan: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.PAN),
      mobile: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.MOBILE),
      email: this.extractValue(normalizedText, CRIF_PATTERNS.IDENTITY.EMAIL),
      address: { value: null, confidence: 0 },
    };

    const accounts = this.extractAccounts(normalizedText);
    const enquiries = this.extractEnquiries(normalizedText);
    const scoreRes = this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.SCORE);
    
    const analysis = calculateAnalysis(accounts, enquiries, reportDateStr, scoreRes.value ? parseInt(scoreRes.value) : null);
    
    // Confidence calculations
    analysis.profileCompleteness = 50; // Placeholder for CRIF identity mapping
    analysis.systemConfidence = 70; // Placeholder for CRIF engine maturity

    const summary: CreditSummary = {
      score: { value: scoreRes.value ? parseInt(scoreRes.value) : null, confidence: scoreRes.confidence },
      reportDate: { value: reportDateStr, confidence: reportDateRes.confidence || 100 },
      totalAccounts: { value: accounts.length, confidence: 100 },
      activeAccounts: { value: analysis.activeLoanCount, confidence: 100 },
      closedAccounts: { value: analysis.closedLoanCount, confidence: 100 },
      writtenOffAccounts: { value: 0, confidence: 100 },
      settledAccounts: { value: 0, confidence: 100 },
      totalOverdue: { value: this.parseAmount(this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.OVERDUE).value), confidence: 90 },
      zeroBalanceAccounts: { value: 0, confidence: 0 },
      highCreditAmount: { value: 0, confidence: 0 },
      currentOutstanding: { value: this.parseAmount(this.extractValue(normalizedText, CRIF_PATTERNS.SUMMARY.CURRENT_BALANCE).value), confidence: 90 },
      recentAccountDate: { value: null, confidence: 0 },
      oldestAccountDate: { value: null, confidence: 0 }
    };

    return {
      applicant,
      summary,
      accounts,
      enquiries,
      analysis,
      rawText: text,
      source,
      bureau: 'CRIF',
      timestamp: new Date().toISOString(),
    };
  }
}
