import { ExtractedReport, LoanAccount, Enquiry, ApplicantDetails, CreditSummary } from '../types/report';
import { PATTERNS } from './extractors/regex-patterns';
import { calculateAnalysis } from './calculators';

export class ReportEngine {
  private static extractValue(text: string, regex: RegExp, index: number = 1): string {
    const match = text.match(regex);
    return match ? match[index]?.trim() : '';
  }

  private static determineBureau(text: string): ExtractedReport['bureau'] {
    if (text.includes('TRANSUNION') || text.includes('CIBIL')) return 'CIBIL';
    if (text.includes('CRIF') || text.includes('HIGH MARK')) return 'CRIF';
    if (text.includes('EXPERIAN')) return 'Experian';
    if (text.includes('EQUIFAX')) return 'Equifax';
    return 'Unknown';
  }

  public static async processText(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const bureau = this.determineBureau(text);
    
    // Extraction logic based on bureau
    const applicant: ApplicantDetails = {
      name: { value: this.extractValue(text, PATTERNS.CIBIL.NAME), confidence: 95 },
      dob: { value: this.extractValue(text, PATTERNS.CIBIL.DOB), confidence: 90 },
      pan: { value: this.extractValue(text, PATTERNS.CIBIL.PAN), confidence: 98 },
      mobile: { value: this.extractValue(text, PATTERNS.CIBIL.MOBILE), confidence: 95 },
      address: { value: this.extractValue(text, PATTERNS.CIBIL.ADDRESS), confidence: 80 },
    };

    const summary: CreditSummary = {
      score: { value: parseInt(this.extractValue(text, PATTERNS.CIBIL.SCORE)) || 0, confidence: 99 },
      reportDate: { value: this.extractValue(text, PATTERNS.GENERIC.DATE), confidence: 95 },
      totalAccounts: { value: parseInt(this.extractValue(text, PATTERNS.CIBIL.TOTAL_ACCOUNTS)) || 0, confidence: 90 },
      activeAccounts: { value: parseInt(this.extractValue(text, PATTERNS.CIBIL.ACTIVE_ACCOUNTS)) || 0, confidence: 90 },
      closedAccounts: { value: 0, confidence: 50 },
      writtenOffAccounts: { value: 0, confidence: 50 },
      settledAccounts: { value: 0, confidence: 50 },
    };

    // Dummy account extraction (simplified for logic demo)
    const accounts: LoanAccount[] = [];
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
