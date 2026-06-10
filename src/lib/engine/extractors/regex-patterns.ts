
export const PATTERNS = {
  BUREAU_DETECTION: {
    CIBIL: /(?:CIBIL|TRANSUNION|TRANS UNION|TU CIBIL)/i,
    CRIF: /(?:CRIF|HIGH MARK|HIGHMARK|CHM)/i,
    EXPERIAN: /EXPERIAN/i,
    EQUIFAX: /EQUIFAX/i
  },
  IDENTITY: {
    NAME: /(?:NAME|CONSUMER NAME|Name of the Consumer)\s*[:\-]?\s*([A-Z\s\.]{2,50})/i,
    PAN: /\b([A-Z]{5}[0-9]{4}[A-Z])\b/i,
    DOB: /(?:DATE OF BIRTH|DOB)\s*[:\-]?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    MOBILE: /(?:MOBILE|CELL|PHONE)\s*[:\-]?\s*(\d{10})/i,
    ADDRESS: /(?:ADDRESS|ADD)\s*[:\-]?\s*([^;,\n\r]+)/i
  },
  SUMMARY: {
    SCORE: /(?:CIBIL TransUnion Score|Score|Rating|Bureau Score)\s*[:\-]?\s*(\d{3})/i,
    REPORT_DATE: /(?:Date|As of Date|Report Date)\s*[:\-]?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    TOTAL_ACCOUNTS: /(?:Total Accounts|Total Number of Accounts|No\. of Accounts)\s*[:\-]?\s*(\d+)/i,
    ACTIVE_ACCOUNTS: /(?:Active Accounts|Current Accounts|Open Accounts)\s*[:\-]?\s*(\d+)/i
  },
  ACCOUNTS: {
    // Broad anchors to find the start and end of the account section
    SECTION_START: /(?:ACCOUNT INFORMATION|CREDIT ACCOUNT INFORMATION|DETAILS OF ACCOUNTS|Enforcement Information|Accounts Summary)/i,
    SECTION_END: /(?:ENQUIRY INFORMATION|ENQUIRIES|LATEST ENQUIRIES|Inquiry Information|Inquiries)/i,
    
    // Individual account block anchors
    BLOCK_DELIMITER: /(?:Member Name|Bank Name|Institution Name|Credit Grantor|Account Type)/i,
    
    // Field extractors with fuzzy spacing and optional symbols
    FIELD_INSTITUTION: /(?:Bank Name|Institution Name|Credit Grantor|Member Name)\s*[:\-]?\s*([A-Z\s0-9&]+)/i,
    FIELD_TYPE: /(?:Account Type|Loan Type|Product)\s*[:\-]?\s*([A-Z\s\(\)\d]+)/i,
    FIELD_STATUS: /(?:Account Status|Status)\s*[:\-]?\s*([A-Z\s\/]+)/i,
    FIELD_BALANCE: /(?:Current Balance|Balance Amount|Outstanding|Balance)\s*[:\-]?\s*(?:Rs\.?|INR)?\s*([\d,]+)/i,
    FIELD_SANCTION: /(?:Sanction Amount|Credit Limit|High Credit|Sanctioned Amount)\s*[:\-]?\s*(?:Rs\.?|INR)?\s*([\d,]+)/i,
    FIELD_EMI: /(?:EMI Amount|Monthly Installment|EMI)\s*[:\-]?\s*(?:Rs\.?|INR)?\s*([\d,]+)/i,
    FIELD_DATE: /(?:Open Date|Date Opened|Opened Date)\s*[:\-]?\s*(\d{2}[-/]\d{2}[-/]\d{4})/i,
    
    DPD_STRING: /\b(000|0[1-9][0-9]|[1-9][0-9][0-9]|XXX|STD|SMA|DBT|LSS)\b/g
  }
};
