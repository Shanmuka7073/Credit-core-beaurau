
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
  DETECTION: /CRIF\s+HM\s+Score|CRIF\s+HIGH\s+MARK|Credit\s+Information\s+Report/i,
  CHM_REF: /CHM\s+Ref\s+#:\s*([A-Z0-9]+)/i,
  APP_ID: /Application\s+ID:\s*([A-Z0-9-]+)/i,
  ISSUE_DATE: /Date\s+of\s+Issue:\s*(\d{2}-\d{2}-\d{4})/i,
  IDENTITY: {
    NAME: /Name:\s*(.*?)\sDOB\/Age:/is,
    DOB: /DOB\/Age:\s*(\d{2}-\d{2}-\d{4})/i,
    PAN: /([A-Z]{5}[0-9]{4}[A-Z])\s*PAN/i,
    MOBILE: /\b[6-9]\d{9}\b/
  },
  SCORE: /PERFORM\s+CONSUMER\s+2.0\s+300-900\s+(\d{3})/i,
  SCORE_FALLBACK: /CRIF\s+HM\s+ScoreS.*?(\d{3})/is,
  SUMMARY: {
    TOTAL_ACCOUNTS: /Number\s+of\s+Accounts\s+(\d+)/i,
    ACTIVE_ACCOUNTS: /Active\s+Accounts\s+(\d+)/i,
    OVERDUE_ACCOUNTS: /Overdue\s+Accounts\s+(\d+)/i,
    SECURED_ACCOUNTS: /Secured\s+Accounts\s+(\d+)/i,
    UNSECURED_ACCOUNTS: /UnSecured\s+Accounts\s+(\d+)/i,
    TOTAL_BALANCE: /Total\s+Current\s+Balance\s+([\d,]+)/i,
    TOTAL_SANCTIONED: /Total\s+Sanctioned\s+Amount\s+([\d,]+)/i,
    TOTAL_DISBURSED: /Total\s+Disbursed\s+Amount\s+([\d,]+)/i,
    NUM_GRANTORS: /NUM-GRANTORS\s+(\d+)/i,
    NUM_GRANTORS_ACTIVE: /NUM-GRANTORS-ACTIVE\s+(\d+)/i,
    NUM_GRANTORS_DELINQ: /NUM-GRANTORS-DELINQ\s+(\d+)/i
  },
  ACCOUNTS: {
    SECTION_BOUNDARY: /(?:ACCOUNT\s+DETAILS|LOAN\s+DETAILS|ACCOUNT\s+SUMMARY)([\s\S]*?)(?=ENQUIRY\s+DETAILS|INQUIRY\s+DETAILS|ENQUIRIES|INQUIRIES|END\s+OF\s+REPORT|$)/i,
    BLOCK_SPLITTER: /(?:INSTITUTION|LENDER|ACCOUNT)\s*[:-]?\s*([A-Z0-9\s&]{3,50})[\s\S]*?(?=(?:INSTITUTION|LENDER|ACCOUNT)\s*[:-]|ENQUIRY\s+DETAILS|INQUIRY\s+DETAILS|END\s+OF\s+REPORT|$)/gi,
    FIELD_INSTITUTION: /(?:ACCOUNT|INSTITUTION|LENDER)\s*[:-]?\s*([A-Z0-9\s&]{3,50})/i,
    FIELD_TYPE: /(?:ACCOUNT|LOAN)\s+TYPE\s*[:-]?\s*([A-Z ]+)/i,
    FIELD_STATUS: /(?:ACCOUNT\s+STATUS|STATUS)\s*[:-]?\s*([A-Z\s]+?)(?=\s+[A-Z]+:|$)/i,
    FIELD_OPENED: /DATE\s+OPENED\s*[:-]?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    FIELD_CLOSED: /(?:DATE\s+CLOSED|CLOSE\s+DATE)\s*[:-]?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    FIELD_DISBURSED: /(?:SANCTIONED|DISBURSED|HIGH\s+CREDIT)\s+AMOUNT[:\s₹]*([\d,]+)/i,
    FIELD_BALANCE: /CURRENT\s+BALANCE[:\s₹]*([\d,]+)/i,
    FIELD_OVERDUE: /OVERDUE\s+AMOUNT[:\s₹]*([\d,]+)/i,
    FIELD_EMI: /EMI\s*[:-]?\s*([\d,]+)/i,
    DPD_SECTION: /(?:PAYMENT\s+HISTORY|PAYMENT\s+TRACK|ACCOUNT\s+HISTORY|DELINQUENCY\s+HISTORY)\s*[:-]?\s*([\s\S]*?)(?=ADDRESS|ACCOUNT|ENQUIRIES|INQUIRIES|PAGE|$)/i,
    DPD_CAPTURE: /\b(000|030|060|090|120|150|180|210|240|270|300|330|360|STD|SMA|SUB|DBT|LSS|XXX)\b/g
  },
  ENQUIRIES: {
    ROW: /(\d{2}-\d{2}-\d{4})\s+(PERSONAL\s+LOAN|AUTO\s+LOAN|GOLD\s+LOAN|CONSUMER\s+LOAN|CREDIT\s+CARD|[A-Z\s]+?)\s+([\d,]+|-)/gi
  },
  KEYWORDS: {
    SETTLED: /SETTLED|POST\s+WRITTEN\s+OFF|WRITTEN\s+OFF|SUIT\s+FILED/i,
    ACTIVE: /ACTIVE/i,
    CLOSED: /CLOSED/i
  }
};
