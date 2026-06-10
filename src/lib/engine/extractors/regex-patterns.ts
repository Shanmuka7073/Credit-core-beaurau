export const PATTERNS = {
  CIBIL: {
    NAME: /NAME\s*:?\s*([A-Z\s]+)/i,
    PAN: /PERMANENT ACCOUNT NUMBER\s*:?\s*([A-Z]{5}[0-9]{4}[A-Z])/i,
    DOB: /DATE OF BIRTH\s*:?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    SCORE: /CIBIL TransUnion Score\s*:?\s*(\d{3})/i,
    MOBILE: /MOBILE\s*(?:PHONE)?\s*:?\s*(\d{10})/i,
    ADDRESS: /ADDRESS\s*:?\s*([^;]+)/i,
    TOTAL_ACCOUNTS: /Total\s*Accounts\s*:?\s*(\d+)/i,
    ACTIVE_ACCOUNTS: /Active\s*Accounts\s*:?\s*(\d+)/i,
    LOAN_ROW: /([A-Z\s]+)\s+(\d{4,})\s+([A-Z\s]+)\s+(\d{2}[-/]\d{2}[-/]\d{4})\s+(\d+)/i,
  },
  CRIF: {
    NAME: /Name\s*:?\s*([A-Z\s]+)/i,
    PAN: /PAN\s*:?\s*([A-Z]{5}[0-9]{4}[A-Z])/i,
    SCORE: /CRIF\s*Score\s*:?\s*(\d{3})/i,
  },
  GENERIC: {
    PAN: /([A-Z]{5}[0-9]{4}[A-Z])/g,
    SCORE: /(?:Score|Rating)\s*:?\s*(\d{3})/gi,
    DATE: /(\d{2}[-/]\d{2}[-/]\d{4})/g,
    AMOUNT: /(?:Rs\.?|INR)\s*([\d,]+)/gi,
  }
};
