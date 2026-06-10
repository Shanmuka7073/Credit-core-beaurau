
import { ExtractedReport, LoanAccount, Enquiry, ApplicantDetails, CreditSummary } from '../types/report';
import { PATTERNS } from './extractors/regex-patterns';
import { calculateAnalysis } from './calculators';

export class ReportEngine {
  private static extractValue(text: string, regex: RegExp, index: number = 1): { value: string; confidence: number } {
    const match = text.match(regex);
    if (match && match[index]) {
      return { value: match[index].trim(), confidence: 95 };
    }
    return { value: '', confidence: 0 };
  }

  private static parseAmount(val: string): number {
    if (!val) return 0;
    return parseInt(val.replace(/,/g, '')) || 0;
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
    const sectionParts = text.split(PATTERNS.ACCOUNTS.SECTION);
    
    if (sectionParts.length < 2) return [];
    
    // Take text after the section header
    const sectionText = sectionParts[1];
    
    // Split into individual account blocks using common start anchors
    const blocks = sectionText.split(PATTERNS.ACCOUNTS.BLOCK_START).filter(b => b.trim().length > 50);

    blocks.forEach(block => {
      const inst = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_INSTITUTION);
      const type = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_TYPE);
      const balStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const sanctionStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_SANCTION);
      const emiStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_EMI);
      const status = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_STATUS);
      const date = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_DATE);

      if (inst.value || type.value) {
        accounts.push({
          institutionName: inst,
          loanType: type,
          accountNumber: { value: 'REDACTED', confidence: 100 },
          ownershipType: { value: 'Individual', confidence: 50 },
          openDate: date,
          currentBalance: { value: this.parseAmount(balStr.value), confidence: balStr.confidence },
          sanctionAmount: { value: this.parseAmount(sanctionStr.value), confidence: sanctionStr.confidence },
          emi: { value: this.parseAmount(emiStr.value), confidence: emiStr.confidence },
          accountStatus: status,
          dpdStrings: [] // Requires advanced grid parsing, left as secondary extraction
        });
      }
    });

    return accounts;
  }

  public static async processText(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const bureau = this.determineBureau(text);
    
    const applicant: ApplicantDetails = {
      name: this.extractValue(text, PATTERNS.IDENTITY.NAME),
      dob: this.extractValue(text, PATTERNS.IDENTITY.DOB),
      pan: this.extractValue(text, PATTERNS.IDENTITY.PAN),
      mobile: this.extractValue(text, PATTERNS.IDENTITY.MOBILE),
      address: this.extractValue(text, PATTERNS.IDENTITY.ADDRESS),
    };

    const scoreStr = this.extractValue(text, PATTERNS.SUMMARY.SCORE);
    const totalAccStr = this.extractValue(text, PATTERNS.SUMMARY.TOTAL_ACCOUNTS);
    const activeAccStr = this.extractValue(text, PATTERNS.SUMMARY.ACTIVE_ACCOUNTS);

    const summary: CreditSummary = {
      score: { value: parseInt(scoreStr.value) || 0, confidence: scoreStr.confidence },
      reportDate: this.extractValue(text, PATTERNS.SUMMARY.REPORT_DATE),
      totalAccounts: { value: parseInt(totalAccStr.value) || 0, confidence: totalAccStr.confidence },
      activeAccounts: { value: parseInt(activeAccStr.value) || 0, confidence: activeAccStr.confidence },
      closedAccounts: { value: 0, confidence: 0 },
      writtenOffAccounts: { value: 0, confidence: 0 },
      settledAccounts: { value: 0, confidence: 0 },
    };

    const accounts = this.extractAccounts(text);
    const enquiries: Enquiry[] = [];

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
