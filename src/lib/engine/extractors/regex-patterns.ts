
export const CIBIL_PATTERNS = {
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
    REPORT_DATE: /DATE:\s*(\d{2}-\d{2}-\d{4})/i,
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
    DPD_SECTION: /DAYS PAST DUE\/ASSET CLASSIFICATION\s+([\s\S]*?)(?=ADDRESS|ACCOUNT|ENQUIRIES|PAGE|$)/i,
    DPD_CAPTURE: /((?:\d{3}|XXX|STD|SMA|SUB|LSS|DBT))\s+(\d{2}-\d{2})/g
  },
  ENQUIRIES: {
    ROW: /([A-Z0-9\s&.,\-]{3,50})\s+(\d{2}-\d{2}-\d{4})\s+([A-Z \-]+)\s+([\d,]+|-)/gi
  }
};

export const CRIF_PATTERNS = {
  IDENTITY: {
    PAN: /[A-Z]{5}[0-9]{4}[A-Z]/i,
    DOB: /\b\d{2}[-/]\d{2}[-/]\d{4}\b/,
    MOBILE: /\b[6-9]\d{9}\b/,
    EMAIL: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i
  },
  SUMMARY: {
    SCORE: /(?:CRIF\s+SCORE|CREDIT\s+SCORE|HIGH\s+MARK\s+SCORE)\s*[:-]?\s*(\d{3})/i,
    REPORT_DATE: /(?:DATE|REPORT\s+DATE)\s*[:-]?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    OVERDUE: /OVERDUE(?:\s+AMOUNT)?[:\s₹]*([\d,]+)/i,
    CURRENT_BALANCE: /CURRENT\s+BALANCE[:\s₹]*([\d,]+)/i
  },
  ACCOUNTS: {
    SECTION_START: /ACCOUNT\s+DETAILS/i,
    BLOCK_SPLITTER: /ACCOUNT\s+DETAILS([\s\S]*?)(?=ACCOUNT\s+DETAILS|ENQUIRY\s+DETAILS|INQUIRY\s+DETAILS|END\s+OF\s+REPORT|$)/gi,
    FIELD_INSTITUTION: /(?:ACCOUNT|INSTITUTION|LENDER)\s*[:-]?\s*([A-Z0-9\s&]{3,50})/i,
    FIELD_TYPE: /(?:ACCOUNT|LOAN)\s+TYPE\s*[:-]?\s*([A-Z ]+)/i,
    FIELD_STATUS: /ACCOUNT\s+STATUS\s*[:-]?\s*([A-Z\s]+?)(?=\s+[A-Z]+:|$)/i,
    FIELD_OPENED: /DATE\s+OPENED\s*[:-]?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    FIELD_CLOSED: /(?:DATE\s+CLOSED|CLOSE\s+DATE)\s*[:-]?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    FIELD_DISBURSED: /(?:SANCTIONED|DISBURSED|HIGH\s+CREDIT)\s+AMOUNT[:\s₹]*([\d,]+)/i,
    FIELD_BALANCE: /CURRENT\s+BALANCE[:\s₹]*([\d,]+)/i,
    FIELD_OVERDUE: /OVERDUE\s+AMOUNT[:\s₹]*([\d,]+)/i,
    FIELD_EMI: /EMI\s*[:-]?\s*([\d,]+)/i,
    PAYMENT_HISTORY_SECTION: /(?:PAYMENT\s+HISTORY|PAYMENT\s+TRACK|DAYS\s+PAST\s+DUE)\s*[:-]?\s*([\s\S]*?)(?=ADDRESS|ACCOUNT|ENQUIRIES|INQUIRIES|PAGE|$)/i,
    DPD_CAPTURE: /\b(000|030|060|090|120|150|180|210|240|270|300|330|360|STD|SMA|SUB|DBT|LSS|XXX)\b/g
  },
  ENQUIRIES: {
    SECTION_START: /(?:ENQUIRY|INQUIRY)\s+DETAILS/i,
    ROW: /(\d{2}[-/]\d{2}[-/]\d{4})\s+([A-Z\s]+?)\s+([\d,]+|-)/gi
  }
};
