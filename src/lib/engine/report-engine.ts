
import { ExtractedReport, LoanAccount, Enquiry, ApplicantDetails, CreditSummary } from '../types/report';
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
    // Strip everything except numbers
    const cleaned = val.replace(/[^0-9]/g, '');
    return parseInt(cleaned) || 0;
  }

  private static normalizeText(text: string): string {
    return text
      .replace(/\s+/g, ' ') // Replace multiple spaces/newlines with single space
      .replace(/[\u2010-\u2015]/g, '-') // Normalize dashes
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
    
    // 1. Find the bounds of the account section
    const startMatch = text.match(PATTERNS.ACCOUNTS.SECTION_START);
    if (!startMatch || startMatch.index === undefined) return [];

    const endMatch = text.slice(startMatch.index).match(PATTERNS.ACCOUNTS.SECTION_END);
    const accountSectionText = endMatch && endMatch.index !== undefined
      ? text.slice(startMatch.index, startMatch.index + endMatch.index)
      : text.slice(startMatch.index);

    // 2. Split into blocks based on repeating field labels
    // We look for "Member Name" or "Account Type" as markers for a new loan entry
    const rawBlocks = accountSectionText.split(PATTERNS.ACCOUNTS.BLOCK_DELIMITER);
    
    // Filter out very small fragments that aren't real accounts
    const blocks = rawBlocks.filter(b => b.length > 50);

    blocks.forEach(block => {
      const inst = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_INSTITUTION);
      const type = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_TYPE);
      const balStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const sanctionStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_SANCTION);
      const emiStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_EMI);
      const status = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_STATUS);
      const date = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_DATE);
      const dpdMatches = block.match(PATTERNS.ACCOUNTS.DPD_STRING);

      // If we found at least an institution or a type, we consider it an account
      if (inst.value || type.value || balStr.value) {
        accounts.push({
          institutionName: { value: inst.value || 'Bank Member', confidence: inst.confidence || 30 },
          loanType: { value: type.value || 'Account', confidence: type.confidence || 30 },
          accountNumber: { value: 'MASKED', confidence: 100 },
          ownershipType: { value: 'Individual', confidence: 50 },
          openDate: { value: date.value, confidence: date.confidence },
          currentBalance: { value: this.parseAmount(balStr.value), confidence: balStr.confidence },
          sanctionAmount: { value: this.parseAmount(sanctionStr.value), confidence: sanctionStr.confidence },
          emi: { value: this.parseAmount(emiStr.value), confidence: emiStr.confidence },
          accountStatus: { value: status.value || 'Active', confidence: status.confidence },
          dpdStrings: dpdMatches || []
        });
      }
    });

    return accounts;
  }

  private static extractEnquiries(text: string): Enquiry[] {
    const enquiries: Enquiry[] = [];
    const startMatch = text.match(PATTERNS.ACCOUNTS.SECTION_END);
    if (!startMatch || startMatch.index === undefined) return [];

    const enquirySection = text.slice(startMatch.index);
    
    // Look for patterns like "15-12-2023 BANK_NAME 5,000" or similar tabular formats
    const lines = enquirySection.split(/\n| {3,}/); // Split by newline or large gaps

    lines.forEach(line => {
      const dateMatch = line.match(/\b\d{2}[-/]\d{2}[-/]\d{4}\b/);
      const amountMatch = line.match(/[\d,]{3,}/);
      
      if (dateMatch) {
        enquiries.push({
          institutionName: { 
            value: line.replace(dateMatch[0], '').replace(amountMatch ? amountMatch[0] : '', '').trim().substring(0, 40) || 'Bank', 
            confidence: 40 
          },
          date: { value: dateMatch[0], confidence: 95 },
          amount: { value: amountMatch ? this.parseAmount(amountMatch[0]) : 0, confidence: amountMatch ? 80 : 0 },
          purpose: { value: 'Credit Inquiry', confidence: 20 }
        });
      }
    });

    return enquiries;
  }

  public static async processText(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    const bureau = this.determineBureau(normalizedText);
    
    const applicant: ApplicantDetails = {
      name: this.extractValue(normalizedText, PATTERNS.IDENTITY.NAME),
      dob: this.extractValue(normalizedText, PATTERNS.IDENTITY.DOB),
      pan: this.extractValue(normalizedText, PATTERNS.IDENTITY.PAN),
      mobile: this.extractValue(normalizedText, PATTERNS.IDENTITY.MOBILE),
      address: this.extractValue(normalizedText, PATTERNS.IDENTITY.ADDRESS),
    };

    const accounts = this.extractAccounts(normalizedText);
    const enquiries = this.extractEnquiries(normalizedText);

    const scoreRes = this.extractValue(normalizedText, PATTERNS.SUMMARY.SCORE);
    
    const active = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('active') || a.accountStatus.value.toLowerCase().includes('open')).length;
    const closed = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('closed')).length;
    const settled = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('settled')).length;
    const writtenOff = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('written off')).length;

    const summary: CreditSummary = {
      score: { value: parseInt(scoreRes.value) || null, confidence: scoreRes.confidence },
      reportDate: { value: this.extractValue(normalizedText, PATTERNS.SUMMARY.REPORT_DATE).value, confidence: 95 },
      totalAccounts: { value: accounts.length, confidence: 100 },
      activeAccounts: { value: active, confidence: 100 },
      closedAccounts: { value: closed, confidence: 100 },
      writtenOffAccounts: { value: writtenOff, confidence: 100 },
      settledAccounts: { value: settled, confidence: 100 },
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
