
import { ExtractedReport, LoanAccount, Enquiry, ApplicantDetails, CreditSummary, DpdRecord } from '../types/report';
import { PATTERNS } from './extractors/regex-patterns';
import { calculateAnalysis } from './calculators';

export class ReportEngine {
  private static extractValue(text: string, regex: RegExp, index: number = 1): { value: any; confidence: number } {
    const match = text.match(regex);
    if (match && match[index]) {
      return { value: match[index].trim(), confidence: 95 };
    }
    return { value: null, confidence: 0 };
  }

  private static parseAmount(val: string | null): number {
    if (!val) return 0;
    const cleaned = val.replace(/[^0-9]/g, '');
    return parseInt(cleaned) || 0;
  }

  private static normalizeText(text: string): string {
    return text
      .replace(/\s+/g, ' ') 
      .replace(/[\u2010-\u2015]/g, '-')
      .trim();
  }

  private static determineBureau(text: string): ExtractedReport['bureau'] {
    if (PATTERNS.BUREAU_DETECTION.CIBIL.test(text)) return 'CIBIL';
    if (PATTERNS.BUREAU_DETECTION.CRIF.test(text)) return 'CRIF';
    if (PATTERNS.BUREAU_DETECTION.EXPERIAN.test(text)) return 'Experian';
    if (PATTERNS.BUREAU_DETECTION.EQUIFAX.test(text)) return 'Equifax';
    return 'Unknown';
  }

  private static extractAccounts(text: string): LoanAccount[] {
    const accounts: LoanAccount[] = [];
    
    // Use the provided production-grade BLOCK_SPLITTER
    const accountBlockRegex = new RegExp(PATTERNS.ACCOUNTS.BLOCK_SPLITTER.source, 'gi');
    let match;
    
    while ((match = accountBlockRegex.exec(text)) !== null) {
      const block = match[1] || match[0];
      
      const inst = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_INSTITUTION);
      const type = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_TYPE);
      const ownership = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_OWNERSHIP);
      const status = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_STATUS);
      const opened = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_OPENED);
      const lastPay = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_LAST_PAYMENT);
      const closed = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_CLOSED);
      const reported = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_REPORTED);
      const sanctioned = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_SANCTIONED);
      const balStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const overdueStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_OVERDUE);
      const emiStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_EMI);
      const interest = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_INTEREST);
      const tenure = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_TENURE);
      const freq = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_PMT_FREQ);

      // Structured DPD history extraction
      const dpdHistory: DpdRecord[] = [];
      const dpdRegex = new RegExp(PATTERNS.ACCOUNTS.DPD_CAPTURE.source, 'g');
      let dpdMatch;
      while ((dpdMatch = dpdRegex.exec(block)) !== null) {
        dpdHistory.push({
          dpd: dpdMatch[1],
          month: dpdMatch[2]
        });
      }

      if (inst.value || type.value || balStr.value) {
        accounts.push({
          institutionName: { value: inst.value || 'Institution', confidence: inst.confidence || 40 },
          loanType: { value: type.value || 'Account', confidence: type.confidence || 50 },
          accountNumber: { value: 'MASKED', confidence: 100 },
          ownershipType: { value: ownership.value || 'Individual', confidence: ownership.confidence || 50 },
          openDate: { value: opened.value, confidence: opened.confidence },
          lastPaymentDate: { value: lastPay.value, confidence: lastPay.confidence },
          closedDate: { value: closed.value, confidence: closed.confidence },
          reportedDate: { value: reported.value, confidence: reported.confidence },
          currentBalance: { value: this.parseAmount(balStr.value), confidence: balStr.confidence },
          sanctionAmount: { value: this.parseAmount(sanctioned.value), confidence: sanctioned.confidence },
          overdueAmount: { value: this.parseAmount(overdueStr.value), confidence: overdueStr.confidence },
          emi: { value: this.parseAmount(emiStr.value), confidence: emiStr.confidence },
          interestRate: { value: interest.value ? parseFloat(interest.value) : null, confidence: interest.confidence },
          tenure: { value: tenure.value ? parseInt(tenure.value) : null, confidence: tenure.confidence },
          paymentFrequency: { value: freq.value, confidence: freq.confidence },
          accountStatus: { value: status.value || 'Active', confidence: status.confidence },
          dpdHistory,
          dpdStrings: dpdHistory.map(d => d.dpd)
        });
      }
    }

    return accounts;
  }

  private static extractEnquiries(text: string): Enquiry[] {
    const enquiries: Enquiry[] = [];
    const countMatch = text.match(PATTERNS.ENQUIRIES.COUNT);
    const count = countMatch ? parseInt(countMatch[1]) : 0;
    
    if (count === 0) return [];

    // Search for the Enquiry section context
    const startMatch = text.match(/ENQUIRY INFORMATION|ENQUIRIES/i);
    if (!startMatch || startMatch.index === undefined) return [];

    const enquirySection = text.slice(startMatch.index);
    const lines = enquirySection.split('\n').filter(l => l.trim().length > 10);

    for (const line of lines) {
      const dateMatch = line.match(/\b\d{2}-\d{2}-\d{4}\b/);
      if (dateMatch) {
        enquiries.push({
          institutionName: { value: line.replace(dateMatch[0], '').trim().substring(0, 30), confidence: 40 },
          date: { value: dateMatch[0], confidence: 95 },
          amount: { value: 0, confidence: 0 },
          purpose: { value: 'Inquiry', confidence: 20 }
        });
      }
      if (enquiries.length >= count) break;
    }

    return enquiries;
  }

  public static async processText(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    const bureau = this.determineBureau(normalizedText);
    
    const applicant: ApplicantDetails = {
      name: this.extractValue(normalizedText, PATTERNS.IDENTITY.NAME),
      dob: this.extractValue(normalizedText, PATTERNS.IDENTITY.DOB),
      gender: this.extractValue(normalizedText, PATTERNS.IDENTITY.GENDER),
      pan: this.extractValue(normalizedText, PATTERNS.IDENTITY.PAN),
      mobile: this.extractValue(normalizedText, PATTERNS.IDENTITY.MOBILE),
      email: this.extractValue(normalizedText, PATTERNS.IDENTITY.EMAIL),
      address: this.extractValue(normalizedText, PATTERNS.IDENTITY.ADDRESS),
    };

    const accounts = this.extractAccounts(normalizedText);
    const enquiries = this.extractEnquiries(normalizedText);

    const scoreRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.SCORE);
    const totalOverdueRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.OVERDUE);
    const zeroBalanceRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.ZERO_BALANCE);
    const highCreditRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.HIGH_CREDIT);
    const currentOutstandingRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.CURRENT_BALANCE);
    const recentAccRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.RECENT_ACCOUNT);
    const oldestAccRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.OLDEST_ACCOUNT);
    
    const active = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('active') || a.accountStatus.value.toLowerCase().includes('open')).length;
    const closed = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('closed')).length;
    const settled = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('settled')).length;
    const writtenOff = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('written off')).length;

    const summary: CreditSummary = {
      score: { value: parseInt(scoreRes.value) || null, confidence: scoreRes.confidence },
      reportDate: { value: new Date().toLocaleDateString('en-IN'), confidence: 100 },
      totalAccounts: { value: accounts.length, confidence: 100 },
      activeAccounts: { value: active, confidence: 100 },
      closedAccounts: { value: closed, confidence: 100 },
      writtenOffAccounts: { value: writtenOff, confidence: 100 },
      settledAccounts: { value: settled, confidence: 100 },
      totalOverdue: { value: this.parseAmount(totalOverdueRes.value), confidence: totalOverdueRes.confidence },
      zeroBalanceAccounts: { value: parseInt(zeroBalanceRes.value) || 0, confidence: zeroBalanceRes.confidence },
      highCreditAmount: { value: this.parseAmount(highCreditRes.value), confidence: highCreditRes.confidence },
      currentOutstanding: { value: this.parseAmount(currentOutstandingRes.value), confidence: currentOutstandingRes.confidence },
      recentAccountDate: { value: recentAccRes.value, confidence: recentAccRes.confidence },
      oldestAccountDate: { value: oldestAccRes.value, confidence: oldestAccRes.confidence }
    };

    const analysis = calculateAnalysis(accounts, enquiries);

    return {
      applicant,
      summary,
      accounts,
      enquiries,
      analysis,
      rawText: text,
      source,
      bureau,
      timestamp: new Date().toISOString(),
    };
  }
}
