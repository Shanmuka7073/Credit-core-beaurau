
export const PATTERNS = {
  BUREAU_DETECTION: {
    CIBIL: /(?:CIBIL|TRANSUNION|TRANS UNION|TU CIBIL|CREDITVISION)/i,
    CRIF: /(?:CRIF|HIGH MARK|HIGHMARK|CHM)/i,
    EXPERIAN: /EXPERIAN/i,
    EQUIFAX: /EQUIFAX/i
  },
  IDENTITY: {
    NAME: /NAME:\s*(.*?)\s*DATE OF BIRTH:/i,
    DOB: /DATE OF BIRTH:\s*(\d{2}-\d{2}-\d{4})/i,
    GENDER: /GENDER:\s*(MALE|FEMALE)/i,
    PAN: /INCOME TAX ID NUMBER \(PAN\)\s*([A-Z]{5}[0-9]{4}[A-Z])/i,
    MOBILE: /(?:MOBILE PHONE(?:\(e\))?)\s*(\d{10})/i,
    EMAIL: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    ADDRESS: /ADDRESS(?:\s*\(e\))?\s*:?(.*?)CATEGORY:/is
  },
  SUMMARY: {
    SCORE: /CREDITVISION®?\s*SCORE\s+(\d{3})/i,
    TOTAL_ACCOUNTS: /TOTAL:\s*(\d+)/i,
    ZERO_BALANCE: /ZERO-BALANCE:\s*(\d+)/i,
    HIGH_CREDIT: /HIGH CR\/SANC\.\s*AMT:\s*([\d,]+)/i,
    CURRENT_BALANCE: /CURRENT:\s*([\d,]+)/i,
    OVERDUE: /OVERDUE:\s*([\d,]+)/i,
    RECENT_ACCOUNT: /RECENT:\s*(\d{2}-\d{2}-\d{4})/i,
    OLDEST_ACCOUNT: /OLDEST:\s*(\d{2}-\d{2}-\d{4})/i
  },
  ACCOUNTS: {
    // High-fidelity block splitter for TransUnion CIBIL Consumer CIR
    BLOCK_SPLITTER: /ACCOUNT DATES AMOUNTS STATUS([\s\S]*?)(?=ACCOUNT DATES AMOUNTS STATUS|ENQUIRIES:|END OF REPORT)/gi,
    
    FIELD_INSTITUTION: /ACCOUNT\s+([A-Z0-9\s&]{3,50})\s+(?:DATES|D\b)/i,
    FIELD_TYPE: /TYPE:\s*([A-Z ]+)/i,
    FIELD_OWNERSHIP: /OWNERSHIP:\s*([A-Z]+)/i,
    FIELD_STATUS: /STATUS:\s*([A-Z\s]+?)(?=\s+[A-Z]+:|$)/i,
    FIELD_OPENED: /OPENED:\s*(\d{2}-\d{2}-\d{4})/i,
    FIELD_LAST_PAYMENT: /LAST PAYMENT:\s*(\d{2}-\d{2}-\d{4})/i,
    FIELD_CLOSED: /CLOSED:\s*(\d{2}-\d{2}-\d{4})/i,
    FIELD_REPORTED: /REPORTED AND CERTIFIED:\s*(\d{2}-\d{2}-\d{4})/i,
    FIELD_SANCTIONED: /SANCTIONED:\s*([\d,]+)/i,
    FIELD_BALANCE: /CURRENT BALANCE:\s*([\d,]+)/i,
    FIELD_OVERDUE: /OVERDUE:\s*([\d,]+)/i,
    FIELD_EMI: /EMI:\s*([\d,]+)/i,
    FIELD_INTEREST: /INTEREST RATE:\s*([\d.]+)/i,
    FIELD_TENURE: /REPAYMENT TENURE:\s*(\d+)/i,
    FIELD_PMT_FREQ: /PMT FREQ:\s*([A-Z]+)/i,
    
    // Structured DPD Capture: Value and Month
    DPD_CAPTURE: /((?:\d{3}|XXX))\s*(\d{2}-\d{2})/g
  },
  ENQUIRIES: {
    COUNT: /All Enquiries\s+(\d+)\s+\d+\s+\d+\s+\d+\s+\d{2}-\d{2}-\d{4}/i,
    RECENT_DATE: /All Enquiries.*?(\d{2}-\d{2}-\d{4})/i
  }
};
