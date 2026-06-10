
export interface ConfidentValue<T> {
  value: T;
  confidence: number;
}

export interface DpdRecord {
  dpd: string;
  month: string;
  sourceAccount?: string;
}

export interface LoanAccount {
  institutionName: ConfidentValue<string>;
  loanType: ConfidentValue<string>;
  accountNumber: ConfidentValue<string>;
  ownershipType: ConfidentValue<string>;
  openDate: ConfidentValue<string | null>;
  lastPaymentDate: ConfidentValue<string | null>;
  closedDate: ConfidentValue<string | null>;
  reportedDate: ConfidentValue<string | null>;
  currentBalance: ConfidentValue<number>;
  sanctionAmount: ConfidentValue<number>;
  overdueAmount: ConfidentValue<number>;
  emi: ConfidentValue<number>;
  interestRate: ConfidentValue<number | null>;
  tenure: ConfidentValue<number | null>;
  paymentFrequency: ConfidentValue<string | null>;
  accountStatus: ConfidentValue<string>;
  dpdHistory: DpdRecord[];
  dpdStrings?: string[];
}

export interface Enquiry {
  institutionName: ConfidentValue<string>;
  date: ConfidentValue<string>;
  amount: ConfidentValue<number>;
  purpose: ConfidentValue<string>;
}

export interface CreditSummary {
  score: ConfidentValue<number | null>;
  reportDate: ConfidentValue<string | null>;
  totalAccounts: ConfidentValue<number>;
  activeAccounts: ConfidentValue<number>;
  closedAccounts: ConfidentValue<number>;
  writtenOffAccounts: ConfidentValue<number>;
  settledAccounts: ConfidentValue<number>;
  totalOverdue: ConfidentValue<number>;
  zeroBalanceAccounts: ConfidentValue<number>;
  highCreditAmount: ConfidentValue<number>;
  currentOutstanding: ConfidentValue<number>;
  recentAccountDate: ConfidentValue<string | null>;
  oldestAccountDate: ConfidentValue<string | null>;
}

export interface ApplicantDetails {
  name: ConfidentValue<string | null>;
  dob: ConfidentValue<string | null>;
  gender: ConfidentValue<string | null>;
  pan: ConfidentValue<string | null>;
  mobile: ConfidentValue<string | null>;
  address: ConfidentValue<string | null>;
  email: ConfidentValue<string | null>;
}

export interface EnquiryAnalysis {
  total: number;
  last1Month: number;
  last3Months: number;
  last6Months: number;
  last12Months: number;
  last24Months: number;
  last36Months: number;
  typeCounts: {
    personalLoan: number;
    creditCard: number;
    autoLoan: number;
    consumerLoan: number;
    other: number;
  };
  recentDate: string | null;
}

export interface RepaymentCapacity {
  currentEMI: number;
  historicalEMI: number;
  weightedEMICapacity: number;
  estimatedIncome40: number;
  estimatedIncome50: number;
  estimatedIncome60: number;
  estimatedIncome70: number;
}

export interface EstimatedIncome {
  min: number;
  max: number;
  confidence: 'Low' | 'Medium' | 'High';
  methodsUsed: string[];
}

export type RiskAssessmentStatus = 'Low Risk' | 'Moderate Risk' | 'High Risk' | 'Very High Risk';
export type BureauStrength = 'Very Strong' | 'Strong' | 'Average' | 'Weak' | 'Very Weak';

export interface ConfidenceComponent {
  score: number;
  max: number;
  reason: string;
}

export interface CreditAnalysis {
  foir: number;
  historicalRisk: string;
  recentRisk: string;
  recoveryTrend: string;
  enquiryRisk: 'Low' | 'Medium' | 'High' | 'Very High';
  settlementRisk: 'Low' | 'High';
  vintage: number;
  creditUtilization: number;
  activeLoanCount: number;
  activePersonalLoans: number;
  activeGoldLoans: number;
  activeConsumerLoans: number;
  activeAutoLoans: number;
  activeCreditCards: number;
  closedLoanCount: number;
  maxDpd: number;
  activeAccountPeakDPD: number;
  dpdLast12Months: number;
  totalEmi: number;
  totalOutstanding: number;
  totalSanctioned: number;
  unsecuredExposure: number;
  securedExposure: number;
  totalOverdue: number;
  activeDelinquentAccounts: number;
  enquiryAnalysis: EnquiryAnalysis;
  estimatedIncome: EstimatedIncome;
  repaymentCapacity: RepaymentCapacity;
  profileCompleteness: number;
  systemConfidence: number;
  confidenceBreakdown?: {
    identity: ConfidenceComponent;
    accounts: ConfidenceComponent;
    paymentHistory: ConfidenceComponent;
    enquiry: ConfidenceComponent;
    summary: ConfidenceComponent;
    income: ConfidenceComponent;
  };
  riskAssessment: {
    status: RiskAssessmentStatus;
    reasons: string[];
    recommendation?: string;
  };
  strengthScore: {
    level: BureauStrength;
    value: number; // 0-100
  };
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
