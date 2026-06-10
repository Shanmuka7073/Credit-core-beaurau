
import { LoanAccount, CreditAnalysis, Enquiry, EstimatedIncome } from '../types/report';

function parseDate(dateStr: string): Date {
  const [day, month, year] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function getDiffDays(d1: Date, d2: Date) {
  return (d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24);
}

function calculateEstimatedIncome(
  totalEmi: number,
  accounts: LoanAccount[],
  score: number | null,
  vintageMonths: number
): EstimatedIncome {
  const estimates: { min: number; max: number; method: string }[] = [];

  // 1. EMI Based Method (FOIR 50-60%)
  if (totalEmi > 0) {
    estimates.push({
      min: totalEmi / 0.6,
      max: totalEmi / 0.5,
      method: 'EMI Analysis'
    });
  }

  // 2. Highest Active Personal Loan Eligibility Method (6-12 months income)
  let highestActivePL = 0;
  accounts.forEach(acc => {
    const isPL = acc.loanType.value.toLowerCase().includes('personal');
    const isActive = !acc.closedDate.value && acc.currentBalance.value > 0;
    if (isPL && isActive) {
      if (acc.sanctionAmount.value > highestActivePL) {
        highestActivePL = acc.sanctionAmount.value;
      }
    }
  });

  if (highestActivePL > 0) {
    estimates.push({
      min: highestActivePL / 12,
      max: highestActivePL / 6,
      method: 'PL Eligibility'
    });
  }

  // 3. Credit Card Limit Method (Limit / 2)
  let highestCCLimit = 0;
  accounts.forEach(acc => {
    const isCC = acc.loanType.value.toLowerCase().includes('credit card');
    if (isCC && acc.sanctionAmount.value > highestCCLimit) {
      highestCCLimit = acc.sanctionAmount.value;
    }
  });

  if (highestCCLimit > 0) {
    estimates.push({
      min: highestCCLimit / 2.5,
      max: highestCCLimit / 2,
      method: 'Credit Limit'
    });
  }

  // Average the estimates
  let finalMin = 0;
  let finalMax = 0;
  const methodsUsed = estimates.map(e => e.method);

  if (estimates.length > 0) {
    finalMin = estimates.reduce((sum, e) => sum + e.min, 0) / estimates.length;
    finalMax = estimates.reduce((sum, e) => sum + e.max, 0) / estimates.length;
  }

  // 4. Bureau Behaviour Method for Confidence
  let confidence: 'Low' | 'Medium' | 'High' = 'Medium';
  if (score && score > 750 && vintageMonths > 60) {
    confidence = 'High';
  } else if (score && score < 650) {
    confidence = 'Low';
  }

  return {
    min: Math.round(finalMin),
    max: Math.round(finalMax),
    confidence,
    methodsUsed
  };
}

export function calculateAnalysis(
  accounts: LoanAccount[],
  enquiries: Enquiry[],
  reportDateStr: string,
  score: number | null = null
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

    const settlementKeywords = ['settled', 'written off', 'post write off', 'loss', 'suit filed'];
    if (settlementKeywords.some(kw => status.includes(kw))) {
      settlementRisk = 'High';
    }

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
      totalSanctioned += sanction;
    }

    acc.dpdHistory.forEach(record => {
      if (record.dpd === 'XXX' || !record.dpd) return;
      
      const val = parseInt(record.dpd);
      if (!isNaN(val)) {
        if (val > maxDpd) maxDpd = val;
        
        if (record.month) {
          const [m, y] = record.month.split('-').map(Number);
          const fullYear = y < 50 ? 2000 + y : 1900 + y;
          const recordDate = new Date(fullYear, m - 1);
          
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

  const vintageMonthsTotal = oldestDate 
    ? Math.floor(getDiffDays(referenceDate, oldestDate) / 30) 
    : 0;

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

  const l12Enq = enquiryBuckets.last12Months;
  const enquiryRisk = l12Enq > 25 ? 'High' : l12Enq > 15 ? 'Medium' : 'Low';
  const dpdRisk = dpdLast12Months >= 90 ? 'High' : dpdLast12Months >= 31 ? 'Medium' : 'Low';

  const estimatedIncome = calculateEstimatedIncome(totalEmi, accounts, score, vintageMonthsTotal);

  return {
    foir: estimatedIncome.max > 0 ? (totalEmi / estimatedIncome.max) * 100 : 0,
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
    enquiryAnalysis: enquiryBuckets,
    estimatedIncome
  };
}
