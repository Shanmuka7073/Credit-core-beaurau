
import { ExtractedReport, LoanAccount, Enquiry, ApplicantDetails, CreditSummary, DpdRecord } from '../../types/report';
import { CRIF_PATTERNS } from '../extractors/regex-patterns';
import { calculateCrifAnalysis } from '../crif-calculators';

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

    const blocks = text.split(/ACCOUNT\s+INFORMATION/gi);
    audit.push(`Total ACCOUNT INFORMATION blocks found: ${blocks.length - 1}`);

    for (let i = 1; i < blocks.length; i++) {
      const block = blocks[i];
      
      const typeMatch = block.match(/Account\s*Type\s*:\s*([A-Z\s]+?)(?=\s+Credit\s+Grantor|$)/i);
      const typeValue = typeMatch ? typeMatch[1].trim() : null;
      
      const ownership = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_OWNERSHIP);
      const disbursedDate = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_DISBURSED_DATE);
      const balance = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_BALANCE);
      const disbAmt = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_DISB_AMT);
      const overdue = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_OVERDUE);
      
      // Support multiple installment field names
      let emiValue = this.parseAmount(this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_EMI).value);
      if (emiValue === 0) {
          const altEmiMatch = block.match(/Installment\s*Amount\s*:\s*([\d,]+)/i);
          if (altEmiMatch) emiValue = this.parseAmount(altEmiMatch[1]);
      }
      
      const interest = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_INTEREST);
      const status = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_STATUS);
      const closed = this.extractValue(block, CRIF_PATTERNS.ACCOUNTS.FIELD_CLOSED);

      const dpdHistory: DpdRecord[] = [];
      const dpdSectionMatch = block.match(/Payment\s+History\/Asset\s+Classification\s*([\s\S]*?)(?=ACCOUNT\s+INFORMATION|ENQUIRY|Variation|Appendix|Variation|$)/i);
      
      if (dpdSectionMatch) {
        const dpdSection = dpdSectionMatch[1];
        let dpdMatch;
        CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.lastIndex = 0;
        while ((dpdMatch = CRIF_PATTERNS.ACCOUNTS.DPD_CAPTURE.exec(dpdSection)) !== null) {
          let dpdVal = dpdMatch[1];
          // CRIF DPD Normalization: STD/000 are clean
          if (dpdVal === 'STD') dpdVal = '000';
          if (dpdVal !== 'XXX') {
              dpdHistory.push({
                dpd: dpdVal,
                month: 'N/A', // CRIF multiline tables often separate month and status
                sourceAccount: typeValue || 'CRIF Account'
              });
          }
        }
      }

      // Validation: Require at least type and balance or date
      if (typeValue && (balance.value || disbursedDate.value || emiValue > 0)) {
        accounts.push({
          institutionName: { value: 'Financial Institution', confidence: 40 },
          loanType: { value: typeValue, confidence: 95 },
          accountNumber: { value: 'MASKED', confidence: 100 },
          ownershipType: { value: ownership.value || 'Individual', confidence: 50 },
          openDate: { value: disbursedDate.value, confidence: disbursedDate.confidence },
          lastPaymentDate: { value: null, confidence: 0 },
          closedDate: { value: closed.value, confidence: closed.confidence },
          reportedDate: { value: null, confidence: 0 },
          currentBalance: { value: this.parseAmount(balance.value), confidence: balance.confidence },
          sanctionAmount: { value: this.parseAmount(disbAmt.value), confidence: disbAmt.confidence },
          overdueAmount: { value: this.parseAmount(overdue.value), confidence: overdue.confidence },
          emi: { value: emiValue, confidence: 90 },
          interestRate: { value: interest.value ? parseFloat(interest.value) : null, confidence: interest.confidence },
          tenure: { value: null, confidence: 0 },
          paymentFrequency: { value: null, confidence: 0 },
          accountStatus: { value: status.value || (closed.value ? 'Closed' : 'Active'), confidence: 50 },
          dpdHistory
        });
      }
    }
    
    return { accounts, audit };
  }

  private static extractEnquiries(text: string): { enquiries: Enquiry[], audit: string[] } {
    const enquiries: Enquiry[] = [];
    const audit: string[] = [];
    
    const headers = [
      /Inquiries\s*\(\s*past\s*24\s*months\s*\)/i,
      /Inquiries\s*\(\s*past\s*24\s*months\s*\)/i, // Catch variations in whitespace
      /ENQUIRY\s+DETAILS/i
    ];

    let blockStart = -1;
    for (const h of headers) {
      const m = text.match(h);
      if (m) {
        blockStart = m.index! + m[0].length;
        audit.push(`Enquiry block header found: "${m[0]}"`);
        break;
      }
    }

    if (blockStart === -1) {
      audit.push("Enquiry section header not located.");
      return { enquiries: [], audit };
    }

    const reportEndIdx = text.indexOf("-END OF REPORT-");
    const appendixIdx = text.indexOf("Appendix");
    const blockEnd = Math.min(
      reportEndIdx !== -1 ? reportEndIdx : text.length,
      appendixIdx !== -1 ? appendixIdx : text.length
    );

    const enquiryBlock = text.substring(blockStart, blockEnd);
    audit.push(`Enquiry block isolated (length: ${enquiryBlock.length})`);

    // Tokenize block
    const tokens = enquiryBlock.split(/\s+/).filter(t => t.length > 0);
    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];
        const dateMatch = token.match(/\d{2}-\d{2}-\d{4}/);
        if (dateMatch) {
            const dateStr = dateMatch[0];
            // CRIF Token Row: [Grantor] [Type] [Date] [Purpose] [Amount]
            const grantor = tokens[i-2] && tokens[i-1] ? `${tokens[i-2]} ${tokens[i-1]}` : (tokens[i-1] || 'Unknown');
            
            // Look ahead for purpose and amount
            let j = i + 1;
            let purposeParts = [];
            let amount = 0;
            while (j < tokens.length) {
                const next = tokens[j];
                if (next.match(/^\d+$/) && !next.match(/\d{4}/)) { // Amount found, not a year
                    amount = parseInt(next.replace(/,/g, ''));
                    break;
                }
                if (next.match(/\d{2}-\d{2}-\d{4}/)) break; // Next record start
                purposeParts.push(next);
                j++;
            }
            
            const purpose = purposeParts.join(' ');
            const isVariation = /NAME|ADDRESS|DOB|ID|VARIATION/i.test(purpose);
            
            if (!isVariation && purpose.length > 2) {
                enquiries.push({
                    institutionName: { value: grantor, confidence: 80 },
                    date: { value: dateStr, confidence: 95 },
                    purpose: { value: purpose, confidence: 90 },
                    amount: { value: amount, confidence: 90 }
                });
            }
        }
    }

    audit.push(`Total valid enquiries extracted: ${enquiries.length}`);
    return { enquiries, audit };
  }

  public static async parse(text: string, source: ExtractedReport['source']): Promise<ExtractedReport> {
    const normalizedText = this.normalizeText(text);
    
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
    const { enquiries, audit: enquiryAudit } = this.extractEnquiries(text);
    
    let scoreVal = this.extractValue(normalizedText, CRIF_PATTERNS.SCORE);
    if (!scoreVal.value) {
      scoreVal = this.extractValue(normalizedText, CRIF_PATTERNS.SCORE_FALLBACK);
    }
    
    // CRIF INCOME IMPUTATION EXTRACTION
    let imputedIncome: { min: number, max: number } | null = null;
    const imputationAudit: string[] = [];
    const imputationMatch = text.match(/INCOME\s+IMPUTATION[\s\S]*?Remarks:\s*([\d,]+)\s*-\s*([\d,]+)/i);
    
    if (imputationMatch) {
        const annualMin = this.parseAmount(imputationMatch[1]);
        const annualMax = this.parseAmount(imputationMatch[2]);
        imputedIncome = {
            min: Math.round(annualMin / 12),
            max: Math.round(annualMax / 12)
        };
        imputationAudit.push(`CRIF Income Imputation Found: ${imputationMatch[1]} - ${imputationMatch[2]}`);
        imputationAudit.push(`Interpreted Monthly Range: ₹${imputedIncome.min.toLocaleString()} - ₹${imputedIncome.max.toLocaleString()}`);
    } else {
        imputationAudit.push("CRIF Income Imputation NOT found in report.");
    }

    const analysis = calculateCrifAnalysis(
        accounts, 
        enquiries, 
        reportDateStr, 
        scoreVal.value ? parseInt(scoreVal.value) : null,
        imputedIncome
    );

    // Profile Completeness
    let totalFields = 0;
    let extractedFields = 0;
    Object.values(applicant).forEach(v => {
      if (v.value !== null) {
        totalFields++;
        if (v.value !== '' && v.value !== 0) extractedFields++;
      }
    });
    totalFields += 2;
    if (scoreVal.value) extractedFields++;
    if (reportDateRes.value) extractedFields++;
    
    analysis.profileCompleteness = Math.round((extractedFields / totalFields) * 100);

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
    const incomeScore = analysis.estimatedIncome.confidence === 'High' ? 100 : 50;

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
      totalOverdue: { value: analysis.totalOverdue, confidence: 90 },
      zeroBalanceAccounts: { value: 0, confidence: 0 },
      highCreditAmount: { value: analysis.totalSanctioned, confidence: 90 },
      currentOutstanding: { value: analysis.totalOutstanding, confidence: 90 },
      recentAccountDate: { value: null, confidence: 0 },
      oldestAccountDate: { value: null, confidence: 0 }
    };

    const fullAudit = [
      "=== CRIF UNDERWRITING AUDIT ===",
      ...imputationAudit,
      `Calculated FOIR: ${analysis.foir.toFixed(1)}%`,
      `Estimation Method: ${analysis.estimatedIncome.methodsUsed.join(', ')}`,
      "",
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
