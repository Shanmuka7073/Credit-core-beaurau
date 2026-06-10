
export const PATTERNS = {
  BUREAU_DETECTION: {
    CIBIL: /(?:CIBIL|TRANSUNION|TRANS UNION|TU CIBIL|CREDITVISION)/i,
    CRIF: /(?:CRIF|HIGH MARK|HIGHMARK|CHM)/i,
    EXPERIAN: /EXPERIAN/i,
    EQUIFAX: /EQUIFAX/i
  },
  IDENTITY: {
    NAME: /NAME:\s*([A-Z\s\.]{2,50})/i,
    DOB: /(?:DATE OF BIRTH|DOB):\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    GENDER: /GENDER:\s*(MALE|FEMALE|OTHER)/i,
    PAN: /(?:INCOME TAX ID NUMBER \(PAN\)|PAN)\s+([A-Z]{5}[0-9]{4}[A-Z])/i,
    MOBILE: /(?:MOBILE PHONE|MOBILE|CELL|PHONE)(?:\s*\(e\))?\s+(\d{10})/i,
    EMAIL: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
    ADDRESS: /ADDRESS(?:\s*\(e\))?\s*:?\s*(.*?)\s+CATEGORY:/is
  },
  SUMMARY: {
    SCORE: /(?:CREDITVISION® SCORE|CIBIL TransUnion Score|Score)\s+(\d{3})/i,
    TOTAL_ACCOUNTS: /TOTAL:\s*(\d+)/i,
    ZERO_BALANCE: /ZERO-BALANCE:\s*(\d+)/i,
    HIGH_CREDIT: /HIGH CR\/SANC\. AMT:\s*([\d,]+)/i,
    CURRENT_BALANCE: /CURRENT:\s*([\d,]+)/i,
    OVERDUE: /OVERDUE:\s*([\d,]+)/i
  },
  ACCOUNTS: {
    SECTION_START: /ACCOUNT\s+DATES\s+AMOUNTS\s+STATUS/i,
    SECTION_END: /ENQUIRY INFORMATION|ENQUIRIES/i,
    // Using the user suggested high-precision account block splitter
    BLOCK_SPLITTER: /ACCOUNT\s+DATES\s+AMOUNTS\s+STATUS(.*?)(?=ACCOUNT\s+DATES\s+AMOUNTS\s+STATUS|PAGE\s+\d+|$)/is,
    
    FIELD_INSTITUTION: /ACCOUNT\s+([A-Z0-9\s&]{3,50})\s+(?:DATES|D\b)/i,
    FIELD_TYPE: /TYPE:\s*([A-Z\s]+?)(?=\s+[A-Z]+:|$)/i,
    FIELD_STATUS: /STATUS:\s*([A-Z\s]+?)(?=\s+[A-Z]+:|$)/i,
    FIELD_OPENED: /OPENED:\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    FIELD_LAST_PAYMENT: /LAST PAYMENT:\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    FIELD_REPORTED: /REPORTED AND CERTIFIED:\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    FIELD_SANCTIONED: /SANCTIONED:\s*([\d,]+)/i,
    FIELD_BALANCE: /CURRENT BALANCE:\s*([\d,]+)/i,
    FIELD_OVERDUE: /OVERDUE:\s*([\d,]+)/i,
    FIELD_EMI: /EMI:\s*([\d,]+)/i,
    FIELD_INTEREST: /INTEREST RATE:\s*([\d\.]+)/i,
    FIELD_TENURE: /REPAYMENT TENURE:\s*(\d+)/i,
    
    DPD_VALUES: /(?:XXX|STD|SMA|DBT|LSS|\d{3})\s+\d{2}-\d{2}/g
  },
  ENQUIRIES: {
    COUNT: /All Enquiries\s+(\d+)/i,
    RECENT_DATE: /All Enquiries.*?(\d{2}[-/]\d{2}[-/]\d{4})/i
  }
};
