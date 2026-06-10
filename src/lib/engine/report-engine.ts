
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
    const cleaned = val.replace(/[^0-9]/g, '');
    return parseInt(cleaned) || 0;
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
    const sectionParts = text.split(PATTERNS.ACCOUNTS.SECTION_START);
    if (sectionParts.length < 2) return [];
    
    const accountSectionText = sectionParts[1].split(PATTERNS.ACCOUNTS.ENQUIRY_START)[0];
    const blocks = accountSectionText.split(PATTERNS.ACCOUNTS.BLOCK_START_CIBIL).filter(b => b.trim().length > 30);

    blocks.forEach(block => {
      const inst = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_INSTITUTION);
      const type = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_TYPE);
      const balStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const sanctionStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_SANCTION);
      const emiStr = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_EMI);
      const status = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_STATUS);
      const date = this.extractValue(block, PATTERNS.ACCOUNTS.FIELD_DATE);
      const dpdMatches = block.match(PATTERNS.ACCOUNTS.DPD_STRING);

      if (inst.value || type.value) {
        accounts.push({
          institutionName: { value: inst.value || 'Unknown Institution', confidence: inst.confidence },
          loanType: { value: type.value || 'General Account', confidence: type.confidence },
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
    const parts = text.split(PATTERNS.ACCOUNTS.ENQUIRY_START);
    if (parts.length < 2) return [];

    const enquirySection = parts[1];
    const enquiryLines = enquirySection.split('\n').filter(l => l.match(/\d{2}[-/]\d{2}[-/]\d{4}/));

    enquiryLines.forEach(line => {
      const dateMatch = line.match(/\d{2}[-/]\d{2}[-/]\d{4}/);
      const amountMatch = line.match(/[\d,]{3,}/);
      if (dateMatch) {
        enquiries.push({
          institutionName: { value: line.replace(dateMatch[0], '').replace(amountMatch ? amountMatch[0] : '', '').trim().substring(0, 30) || 'Bank Member', confidence: 40 },
          date: { value: dateMatch[0], confidence: 95 },
          amount: { value: amountMatch ? this.parseAmount(amountMatch[0]) : 0, confidence: amountMatch ? 80 : 0 },
          purpose: { value: 'Credit Inquiry', confidence: 20 }
        });
      }
    });

    return enquiries;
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

    const accounts = this.extractAccounts(text);
    const enquiries = this.extractEnquiries(text);

    const scoreRes = this.extractValue(text, PATTERNS.SUMMARY.SCORE);
    
    // Calculate status counts based on REAL accounts
    const active = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('active') || a.accountStatus.value.toLowerCase().includes('open')).length;
    const closed = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('closed')).length;
    const settled = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('settled')).length;
    const writtenOff = accounts.filter(a => a.accountStatus.value.toLowerCase().includes('written off')).length;

    const summary: CreditSummary = {
      score: { value: parseInt(scoreRes.value) || null, confidence: scoreRes.confidence },
      reportDate: { value: this.extractValue(text, PATTERNS.SUMMARY.REPORT_DATE).value, confidence: 95 },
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
