
import { ExtractedReport, LoanAccount, Enquiry, ApplicantDetails, CreditSummary, DpdRecord } from '../../types/report';
import { CIBIL_PATTERNS } from '../extractors/regex-patterns';
import { calculateAnalysis } from '../calculators';

export class CibilParser {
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
    
    while ((match = CIBIL_PATTERNS.ACCOUNTS.BLOCK_SPLITTER.exec(text)) !== null) {
      const block = match[1];
      
      const inst = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_INSTITUTION);
      const type = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_TYPE);
      const ownership = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_OWNERSHIP);
      const status = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_STATUS);
      const opened = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_OPENED);
      const lastPay = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_LAST_PAYMENT);
      const closed = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_CLOSED);
      const reported = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_REPORTED);
      const sanctioned = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_SANCTIONED);
      const balStr = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const overdueStr = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_OVERDUE);
      const emiStr = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_EMI);
      const interest = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_INTEREST);
      const tenure = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_TENURE);
      const freq = this.extractValue(block, CIBIL_PATTERNS.ACCOUNTS.FIELD_PMT_FREQ);

      const dpdHistory: DpdRecord[] = [];
      const dpdSectionMatch = block.match(CIBIL_PATTERNS.ACCOUNTS.DPD_SECTION);
      
      if (dpdSectionMatch) {
        const dpdSection = dpdSectionMatch[1];
        let dpdMatch;
        while ((dpdMatch = CIBIL_PATTERNS.ACCOUNTS.DPD_CAPTURE.exec(dpdSection)) !== null) {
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
          lastPaymentDate: { value: null, confidence: 0 },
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
    let match;
    while ((match = CIBIL_PATTERNS.ENQUIRIES.ROW.exec(text)) !== null) {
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

  public static async parse(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    const reportDateRes = this.extractValue(normalizedText, CIBIL_PATTERNS.SUMMARY.REPORT_DATE);
    const reportDateStr = reportDateRes.value || new Date().toLocaleDateString('en-IN').replace(/\//g, '-');

    const applicant: ApplicantDetails = {
      name: this.extractValue(normalizedText, CIBIL_PATTERNS.IDENTITY.NAME),
      dob: this.extractValue(normalizedText, CIBIL_PATTERNS.IDENTITY.DOB),
      gender: this.extractValue(normalizedText, CIBIL_PATTERNS.IDENTITY.GENDER),
      pan: this.extractValue(normalizedText, CIBIL_PATTERNS.IDENTITY.PAN),
      mobile: this.extractValue(normalizedText, CIBIL_PATTERNS.IDENTITY.MOBILE),
      email: this.extractValue(normalizedText, CIBIL_PATTERNS.IDENTITY.EMAIL),
      address: this.extractValue(normalizedText, CIBIL_PATTERNS.IDENTITY.ADDRESS),
    };

    const accounts = this.extractAccounts(normalizedText);
    const enquiries = this.extractEnquiries(normalizedText);
    const scoreRes = this.extractValue(normalizedText, CIBIL_PATTERNS.SUMMARY.SCORE);
    
    const analysis = calculateAnalysis(accounts, enquiries, reportDateStr, scoreRes.value ? parseInt(scoreRes.value) : null);

    // Profile Completeness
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

    // Populate confidenceBreakdown for CIBIL
    analysis.confidenceBreakdown = {
      identity: { 
        score: identityScore * weights.identity, 
        max: 20, 
        reason: identityScore === 100 ? "Full identity profile recovered." : `Profile completeness is ${identityScore}%.` 
      },
      accounts: { 
        score: accountScore * weights.accounts, 
        max: 20, 
        reason: accountScore === 100 ? "Tradeline details extracted." : "No accounts found in report." 
      },
      paymentHistory: { 
        score: dpdScore * weights.dpd, 
        max: 20, 
        reason: dpdScore >= 95 ? "Payment history blocks identified." : "Limited payment history found." 
      },
      enquiry: { 
        score: enquiryScore * weights.enquiry, 
        max: 15, 
        reason: enquiryScore === 100 ? "Enquiry section identified." : "No enquiries found or section missing." 
      },
      summary: { 
        score: summaryScore * weights.summary, 
        max: 15, 
        reason: summaryScore === 100 ? "Critical summary anchors recovered." : "Partial summary extraction." 
      },
      income: { 
        score: incomeScore * weights.income, 
        max: 10, 
        reason: `Income confidence rated as ${analysis.estimatedIncome.confidence}.` 
      }
    };

    const summary: CreditSummary = {
      score: { value: scoreRes.value ? parseInt(scoreRes.value) : null, confidence: scoreRes.confidence },
      reportDate: { value: reportDateStr, confidence: reportDateRes.confidence || 100 },
      totalAccounts: { value: accounts.length, confidence: 100 },
      activeAccounts: { value: analysis.activeLoanCount, confidence: 100 },
      closedAccounts: { value: analysis.closedLoanCount, confidence: 100 },
      writtenOffAccounts: { value: 0, confidence: 100 },
      settledAccounts: { value: 0, confidence: 100 },
      totalOverdue: { value: this.parseAmount(this.extractValue(normalizedText, CIBIL_PATTERNS.SUMMARY.OVERDUE).value), confidence: 90 },
      zeroBalanceAccounts: { value: parseInt(this.extractValue(normalizedText, CIBIL_PATTERNS.SUMMARY.ZERO_BALANCE).value) || 0, confidence: 90 },
      highCreditAmount: { value: this.parseAmount(this.extractValue(normalizedText, CIBIL_PATTERNS.SUMMARY.HIGH_CREDIT).value), confidence: 90 },
      currentOutstanding: { value: this.parseAmount(this.extractValue(normalizedText, CIBIL_PATTERNS.SUMMARY.CURRENT_BALANCE).value), confidence: 90 },
      recentAccountDate: { value: this.extractValue(normalizedText, CIBIL_PATTERNS.SUMMARY.RECENT_ACCOUNT).value, confidence: 90 },
      oldestAccountDate: { value: this.extractValue(normalizedText, CIBIL_PATTERNS.SUMMARY.OLDEST_ACCOUNT).value, confidence: 90 }
    };

    return {
      applicant,
      summary,
      accounts,
      enquiries,
      analysis,
      rawText: text,
      source,
      bureau: 'CIBIL',
      timestamp: new Date().toISOString(),
    };
  }
}
