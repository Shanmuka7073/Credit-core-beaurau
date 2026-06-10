export interface ConfidentValue<T> {
  value: T;
  confidence: number;
}

export interface LoanAccount {
  institutionName: ConfidentValue<string>;
  loanType: ConfidentValue<string>;
  accountNumber: ConfidentValue<string>;
  ownershipType: ConfidentValue<string>;
  openDate: ConfidentValue<string>;
  currentBalance: ConfidentValue<number>;
  sanctionAmount: ConfidentValue<number>;
  emi: ConfidentValue<number>;
  accountStatus: ConfidentValue<string>;
  dpdStrings?: string[];
}

export interface Enquiry {
  institutionName: ConfidentValue<string>;
  date: ConfidentValue<string>;
  amount: ConfidentValue<number>;
  purpose: ConfidentValue<string>;
}

export interface CreditSummary {
  score: ConfidentValue<number>;
  reportDate: ConfidentValue<string>;
  totalAccounts: ConfidentValue<number>;
  activeAccounts: ConfidentValue<number>;
  closedAccounts: ConfidentValue<number>;
  writtenOffAccounts: ConfidentValue<number>;
  settledAccounts: ConfidentValue<number>;
}

export interface ApplicantDetails {
  name: ConfidentValue<string>;
  dob: ConfidentValue<string>;
  pan: ConfidentValue<string>;
  mobile: ConfidentValue<string>;
  address: ConfidentValue<string>;
}

export interface CreditAnalysis {
  foir: number;
  dpdRisk: 'Low' | 'Medium' | 'High';
  enquiryRisk: 'Low' | 'Medium' | 'High';
  settlementRisk: 'Low' | 'Medium' | 'High';
  vintage: number; // in months
  creditUtilization: number; // percentage
  activeLoanCount: number;
  totalEmi: number;
  totalOutstanding: number;
  unsecuredExposure: number;
  securedExposure: number;
}

export interface ExtractedReport {
  applicant: ApplicantDetails;
  summary: CreditSummary;
  accounts: LoanAccount[];
  enquiries: Enquiry[];
  analysis: CreditAnalysis;
  rawText?: string;
  source: 'PDF' | 'Image' | 'ScannedPDF';
  bureau: 'CIBIL' | 'CRIF' | 'Experian' | 'Equifax' | 'Unknown';
  timestamp: string;
}
