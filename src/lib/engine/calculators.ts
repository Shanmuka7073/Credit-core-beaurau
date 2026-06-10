
import { LoanAccount, CreditAnalysis, Enquiry } from '../types/report';

function parseDate(dateStr: string): Date {
  const [day, month, year] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function getDiffDays(d1: Date, d2: Date) {
  return (d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24);
}

export function calculateAnalysis(
  accounts: LoanAccount[],
  enquiries: Enquiry[],
  reportDateStr: string,
  monthlyIncome: number = 0
): CreditAnalysis {
  const referenceDate = parseDate(reportDateStr);

  let totalEmi = 0;
  let totalOutstanding = 0;
  let totalSanctioned = 0;
  let unsecuredExposure = 0;
  let securedExposure = 0;
  
  let activeLoanCount = 0;
  let closedLoanCount = 0;
  
  let activePersonalLoans = 0;
  let activeGoldLoans = 0;
  let activeConsumerLoans = 0;
  let activeAutoLoans = 0;

  let maxDpd = 0;
  let dpdLast12Months = 0;
  let oldestDate: Date | null = null;
  let settlementRisk: 'Low' | 'Medium' | 'High' = 'Low';

  const twelveMonthsAgo = new Date(referenceDate);
  twelveMonthsAgo.setFullYear(referenceDate.getFullYear() - 1);

  accounts.forEach(acc => {
    const bal = acc.currentBalance.value;
    const emiValue = acc.emi.value;
    const sanction = acc.sanctionAmount.value;
    const type = acc.loanType.value.toLowerCase();
    const status = acc.accountStatus.value.toLowerCase();
    const closedDateStr = acc.closedDate.value;

    // Settlement Detection
    const settlementKeywords = ['settled', 'written off', 'post write off', 'loss', 'suit filed'];
    if (settlementKeywords.some(kw => status.includes(kw))) {
      settlementRisk = 'High';
    }

    /**
     * ACCOUNT CLASSIFICATION RULES:
     * - Only mark ACTIVE when: closedDate is empty/null AND currentBalance > 0
     * - Account should be CLOSED if: CLOSED DATE exists OR currentBalance <= 0
     */
    const isActive = !closedDateStr && bal > 0;
    const isClosed = !!closedDateStr || bal <= 0;

    if (isActive) {
      activeLoanCount++;
      totalEmi += emiValue;
      totalOutstanding += bal;
      totalSanctioned += sanction;

      if (type.includes('personal')) activePersonalLoans++;
      if (type.includes('gold')) activeGoldLoans++;
      if (type.includes('consumer')) activeConsumerLoans++;
      if (type.includes('auto') || type.includes('car')) activeAutoLoans++;

      if (type.includes('personal') || type.includes('credit card') || type.includes('consumer') || type.includes('unsecured')) {
        unsecuredExposure += bal;
      } else {
        securedExposure += bal;
      }
    } else if (isClosed) {
      closedLoanCount++;
      // We still include sanctioned amounts for closed loans in the summary pool
      totalSanctioned += sanction;
    }

    // DPD Analysis
    acc.dpdHistory.forEach(record => {
      // Ignore 'XXX' and non-numeric strings
      if (record.dpd === 'XXX') return;
      
      const val = parseInt(record.dpd);
      if (!isNaN(val)) {
        // Historical Max Calculation
        if (val > maxDpd) maxDpd = val;
        
        // Last 12 Months Calculation (relative to reportDate)
        if (record.month) {
          const [m, y] = record.month.split('-').map(Number);
          const fullYear = y < 50 ? 2000 + y : 1900 + y;
          const recordDate = new Date(fullYear, m - 1);
          
          // Check if record month falls within [referenceDate - 12m, referenceDate]
          if (recordDate >= twelveMonthsAgo && recordDate <= referenceDate) {
            if (val > dpdLast12Months) dpdLast12Months = val;
          }
        }
      }
    });

    const openDateStr = acc.openDate.value;
    if (openDateStr) {
      const date = parseDate(openDateStr);
      if (!isNaN(date.getTime())) {
        if (!oldestDate || date < oldestDate) oldestDate = date;
      }
    }
  });

  // Credit Vintage (relative to report date)
  const vintageMonthsTotal = oldestDate 
    ? Math.floor(getDiffDays(referenceDate, oldestDate) / 30) 
    : 0;

  // Enquiry Analysis (relative to report date)
  const enquiryBuckets = {
    total: enquiries.length,
    last1Month: 0,
    last3Months: 0,
    last6Months: 0,
    last12Months: 0,
    last24Months: 0,
    last36Months: 0,
    typeCounts: {
      personalLoan: 0,
      creditCard: 0,
      autoLoan: 0,
      consumerLoan: 0,
      other: 0,
    },
    recentDate: enquiries.length > 0 ? enquiries[0].date.value : null
  };

  enquiries.forEach(e => {
    const eDate = parseDate(e.date.value);
    const diffDays = getDiffDays(referenceDate, eDate);
    const purpose = e.purpose.value.toLowerCase();

    if (diffDays >= 0) {
      if (diffDays <= 30) enquiryBuckets.last1Month++;
      if (diffDays <= 90) enquiryBuckets.last3Months++;
      if (diffDays <= 180) enquiryBuckets.last6Months++;
      if (diffDays <= 365) enquiryBuckets.last12Months++;
      if (diffDays <= 730) enquiryBuckets.last24Months++;
      if (diffDays <= 1095) enquiryBuckets.last36Months++;
    }

    if (purpose.includes('personal')) enquiryBuckets.typeCounts.personalLoan++;
    else if (purpose.includes('credit card')) enquiryBuckets.typeCounts.creditCard++;
    else if (purpose.includes('auto') || purpose.includes('car')) enquiryBuckets.typeCounts.autoLoan++;
    else if (purpose.includes('consumer')) enquiryBuckets.typeCounts.consumerLoan++;
    else enquiryBuckets.typeCounts.other++;
  });

  // Risk Logic
  const l12Enq = enquiryBuckets.last12Months;
  const enquiryRisk = l12Enq > 25 ? 'Very High' : l12Enq > 15 ? 'High' : l12Enq > 5 ? 'Medium' : 'Low';
  
  const dpdRisk = dpdLast12Months >= 90 ? 'Very High' : dpdLast12Months >= 31 ? 'High' : dpdLast12Months > 0 ? 'Medium' : 'Low';

  return {
    foir: monthlyIncome > 0 ? (totalEmi / monthlyIncome) * 100 : 0,
    dpdRisk,
    enquiryRisk,
    settlementRisk,
    vintage: vintageMonthsTotal,
    creditUtilization: totalSanctioned > 0 ? (totalOutstanding / totalSanctioned) * 100 : 0,
    activeLoanCount,
    activePersonalLoans,
    activeGoldLoans,
    activeConsumerLoans,
    activeAutoLoans,
    closedLoanCount,
    maxDpd,
    dpdLast12Months,
    totalEmi,
    totalOutstanding,
    totalSanctioned,
    unsecuredExposure,
    securedExposure,
    enquiryAnalysis: enquiryBuckets
  };
}
