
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
    if (!val || val === '-') return 0;
    const cleaned = val.replace(/[^0-9]/g, '');
    return parseInt(cleaned) || 0;
  }

  private static normalizeText(text: string): string {
    return text.replace(/\s+/g, ' ').replace(/[\u2010-\u2015]/g, '-').trim();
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
    const accountBlockRegex = /ACCOUNT DATES AMOUNTS STATUS([\s\S]*?)(?=ACCOUNT DATES AMOUNTS STATUS|ENQUIRIES:|END OF REPORT|PAGE \d+|$)/gi;
    let match;
    
    while ((match = accountBlockRegex.exec(text)) !== null) {
      const block = match[1];
      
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

      const dpdHistory: DpdRecord[] = [];
      const dpdSectionMatch = block.match(/DAYS PAST DUE\/ASSET CLASSIFICATION\s+([\s\S]*?)(?=ADDRESS|ACCOUNT|ENQUIRIES|PAGE|$)/i);
      
      if (dpdSectionMatch) {
        const dpdSection = dpdSectionMatch[1];
        const dpdRegex = /((?:\d{3}|XXX|STD|SMA|SUB|LSS|DBT))\s+(\d{2}-\d{2})/g;
        let dpdMatch;
        while ((dpdMatch = dpdRegex.exec(dpdSection)) !== null) {
          const val = dpdMatch[1];
          const month = dpdMatch[2];
          
          const monthPart = parseInt(month.split('-')[0]);
          if (monthPart >= 1 && monthPart <= 12) {
            dpdHistory.push({ 
              dpd: val, 
              month: month,
              sourceAccount: type.value || 'Unknown' 
            });
          }
        }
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
          dpdHistory
        });
      }
    }
    return accounts;
  }

  private static extractEnquiries(text: string): Enquiry[] {
    const enquiries: Enquiry[] = [];
    const rowRegex = /([A-Z0-9\s&.,\-]{3,50})\s+(\d{2}-\d{2}-\d{4})\s+([A-Z \-]+)\s+([\d,]+|-)/gi;
    let match;
    while ((match = rowRegex.exec(text)) !== null) {
      enquiries.push({
        institutionName: { value: match[1].trim(), confidence: 90 },
        date: { value: match[2], confidence: 95 },
        purpose: { value: match[3].trim(), confidence: 90 },
        amount: { value: this.parseAmount(match[4]), confidence: 90 }
      });
    }
    return enquiries.sort((a, b) => {
      const dateA = a.date.value.split('-').reverse().join('-');
      const dateB = b.date.value.split('-').reverse().join('-');
      return dateB.localeCompare(dateA);
    });
  }

  public static async processText(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    const bureau = this.determineBureau(normalizedText);
    const reportDateRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.REPORT_DATE);
    const reportDateStr = reportDateRes.value || new Date().toLocaleDateString('en-IN').replace(/\//g, '-');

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
    
    const analysis = calculateAnalysis(accounts, enquiries, reportDateStr, scoreRes.value ? parseInt(scoreRes.value) : null);

    // 1. Profile Completeness (Presence check)
    let totalFields = 0;
    let extractedFields = 0;
    Object.values(applicant).forEach(v => {
      totalFields++;
      if (v.value !== null && v.value !== '' && v.value !== 0) extractedFields++;
    });
    totalFields += 2; // Score + Report Date
    if (scoreRes.value) extractedFields++;
    if (reportDateRes.value) extractedFields++;
    
    analysis.profileCompleteness = Math.round((extractedFields / totalFields) * 100);

    // 2. Real System Confidence (Weighted Module Scoring)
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
    const dpdScore = accounts.some(a => a.dpdHistory.length > 0) ? 95 : 100; // 100 if clean report
    const enquiryScore = enquiries.length > 0 ? 100 : 50;
    const summaryScore = (scoreRes.value ? 50 : 0) + (reportDateRes.value ? 50 : 0);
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
      score: { value: scoreRes.value ? parseInt(scoreRes.value) : null, confidence: scoreRes.confidence },
      reportDate: { value: reportDateStr, confidence: reportDateRes.confidence || 100 },
      totalAccounts: { value: accounts.length, confidence: 100 },
      activeAccounts: { value: analysis.activeLoanCount, confidence: 100 },
      closedAccounts: { value: analysis.closedLoanCount, confidence: 100 },
      writtenOffAccounts: { value: 0, confidence: 100 },
      settledAccounts: { value: 0, confidence: 100 },
      totalOverdue: { value: this.parseAmount(this.extractValue(normalizedText, PATTERNS.SUMMARY.OVERDUE).value), confidence: 90 },
      zeroBalanceAccounts: { value: parseInt(this.extractValue(normalizedText, PATTERNS.SUMMARY.ZERO_BALANCE).value) || 0, confidence: 90 },
      highCreditAmount: { value: this.parseAmount(this.extractValue(normalizedText, PATTERNS.SUMMARY.HIGH_CREDIT).value), confidence: 90 },
      currentOutstanding: { value: this.parseAmount(this.extractValue(normalizedText, PATTERNS.SUMMARY.CURRENT_BALANCE).value), confidence: 90 },
      recentAccountDate: { value: this.extractValue(normalizedText, PATTERNS.SUMMARY.RECENT_ACCOUNT).value, confidence: 90 },
      oldestAccountDate: { value: this.extractValue(normalizedText, PATTERNS.SUMMARY.OLDEST_ACCOUNT).value, confidence: 90 }
    };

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
