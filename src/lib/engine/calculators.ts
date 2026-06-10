
import { LoanAccount, CreditAnalysis, Enquiry, EnquiryAnalysis } from '../types/report';

function parseDate(dateStr: string): Date {
  const [day, month, year] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function calculateAnalysis(
  accounts: LoanAccount[],
  enquiries: Enquiry[],
  monthlyIncome: number = 0
): CreditAnalysis {
  let totalEmi = 0;
  let totalOutstanding = 0;
  let totalSanctioned = 0;
  let unsecuredExposure = 0;
  let securedExposure = 0;
  let activeLoanCount = 0;
  let activePersonalLoans = 0;
  let activeGoldLoans = 0;
  let closedLoanCount = 0;
  let maxDpd = 0;
  let dpdLast12Months = 0;
  let oldestDate: Date | null = null;

  const now = new Date();
  const twelveMonthsAgo = new Date();
  twelveMonthsAgo.setFullYear(now.getFullYear() - 1);

  accounts.forEach(acc => {
    const bal = acc.currentBalance.value;
    const emiValue = acc.emi.value;
    const sanction = acc.sanctionAmount.value;
    const type = acc.loanType.value.toLowerCase();
    const status = acc.accountStatus.value.toLowerCase();

    totalSanctioned += sanction;

    if (status.includes('active') || status.includes('open') || status.includes('current')) {
      activeLoanCount++;
      totalEmi += emiValue;
      totalOutstanding += bal;
      
      if (type.includes('personal')) activePersonalLoans++;
      if (type.includes('gold')) activeGoldLoans++;

      if (type.includes('personal') || type.includes('credit card') || type.includes('consumer') || type.includes('unsecured')) {
        unsecuredExposure += bal;
      } else {
        securedExposure += bal;
      }
    } else if (status.includes('closed')) {
      closedLoanCount++;
    }

    // DPD Analysis
    acc.dpdHistory.forEach(record => {
      const val = parseInt(record.dpd);
      if (!isNaN(val)) {
        if (val > maxDpd) maxDpd = val;
        
        // Check if record is within last 12 months
        if (record.month) {
          const [m, y] = record.month.split('-').map(Number);
          const fullYear = y < 50 ? 2000 + y : 1900 + y;
          const recordDate = new Date(fullYear, m - 1);
          if (recordDate >= twelveMonthsAgo) {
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

  const vintage = oldestDate 
    ? Math.floor((now.getTime() - oldestDate.getTime()) / (1000 * 60 * 60 * 24 * 30)) 
    : 0;

  const foir = monthlyIncome > 0 ? (totalEmi / monthlyIncome) * 100 : 0;
  const creditUtilization = totalSanctioned > 0 ? (totalOutstanding / totalSanctioned) * 100 : 0;

  // Enquiry Analysis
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
    const diffDays = (now.getTime() - eDate.getTime()) / (1000 * 60 * 60 * 24);
    const purpose = e.purpose.value.toLowerCase();

    if (diffDays <= 30) enquiryBuckets.last1Month++;
    if (diffDays <= 90) enquiryBuckets.last3Months++;
    if (diffDays <= 180) enquiryBuckets.last6Months++;
    if (diffDays <= 365) enquiryBuckets.last12Months++;
    if (diffDays <= 730) enquiryBuckets.last24Months++;
    if (diffDays <= 1095) enquiryBuckets.last36Months++;

    if (purpose.includes('personal')) enquiryBuckets.typeCounts.personalLoan++;
    else if (purpose.includes('credit card')) enquiryBuckets.typeCounts.creditCard++;
    else if (purpose.includes('auto') || purpose.includes('car')) enquiryBuckets.typeCounts.autoLoan++;
    else if (purpose.includes('consumer')) enquiryBuckets.typeCounts.consumerLoan++;
    else enquiryBuckets.typeCounts.other++;
  });

  const enquiryRisk = enquiryBuckets.last3Months > 5 ? 'High' : enquiryBuckets.last3Months > 2 ? 'Medium' : 'Low';
  const dpdRisk = maxDpd > 90 ? 'High' : maxDpd > 30 ? 'Medium' : 'Low';
  const settlementRisk = accounts.some(a => 
    a.accountStatus.value.toLowerCase().includes('settled') || 
    a.accountStatus.value.toLowerCase().includes('written off')
  ) ? 'High' : 'Low';

  return {
    foir,
    dpdRisk,
    enquiryRisk,
    settlementRisk,
    vintage,
    creditUtilization,
    activeLoanCount,
    activePersonalLoans,
    activeGoldLoans,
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
