
import { LoanAccount, CreditAnalysis, Enquiry, EstimatedIncome, RepaymentCapacity, RiskAssessmentStatus, BureauStrength } from '../types/report';

function parseDate(dateStr: string): Date {
  const parts = dateStr.split(/[-/]/).map(Number);
  if (parts.length !== 3) return new Date();
  const [day, month, year] = parts;
  return new Date(year, month - 1, day);
}

function getDiffDays(d1: Date, d2: Date) {
  return (d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24);
}

function estimateEMI(p: number, annualRate: number | null, n: number | null): number {
  if (p <= 0) return 0;
  const rate = annualRate || 18;
  const months = n || 36;
  const r = (rate / 12) / 100;
  const emi = (p * r * Math.pow(1 + r, months)) / (Math.pow(1 + r, months) - 1);
  return Math.round(emi);
}

function calculateRepaymentCapacity(accounts: LoanAccount[], reportDate: Date, imputedIncome: { min: number, max: number } | null = null): RepaymentCapacity {
  let currentEMI = 0;
  let historicalEMI = 0;
  let weightedEMICapacity = 0;

  accounts.forEach(acc => {
    let emi = acc.emi.value;
    if (emi <= 0 && acc.sanctionAmount.value > 0) {
      emi = estimateEMI(acc.sanctionAmount.value, acc.interestRate.value, acc.tenure.value); 
    }
    
    if (emi <= 0) return;

    const closedDateStr = acc.closedDate.value;
    const isClosed = !!closedDateStr || acc.accountStatus.value.toUpperCase().includes('CLOSED');

    if (!isClosed && acc.currentBalance.value > 0) {
      currentEMI += emi;
      weightedEMICapacity += emi;
    } else if (closedDateStr) {
      const closedDate = parseDate(closedDateStr);
      const diffDays = getDiffDays(reportDate, closedDate);
      const monthsAgo = diffDays / 30;

      if (monthsAgo >= 0 && monthsAgo <= 24) {
        historicalEMI += emi;
        let weight = 0;
        if (monthsAgo <= 6) weight = 1.0;
        else if (monthsAgo <= 12) weight = 0.75;
        else if (monthsAgo <= 24) weight = 0.50;
        weightedEMICapacity += emi * weight;
      }
    }
  });

  if (imputedIncome && imputedIncome.max > 0) {
    const income = imputedIncome.max;
    return {
      currentEMI,
      historicalEMI,
      weightedEMICapacity: Math.round(weightedEMICapacity),
      estimatedIncome40: Math.round(income * 0.4),
      estimatedIncome50: Math.round(income * 0.5),
      estimatedIncome60: Math.round(income * 0.6),
      estimatedIncome70: Math.round(income * 0.7)
    };
  }

  return {
    currentEMI,
    historicalEMI,
    weightedEMICapacity: Math.round(weightedEMICapacity),
    estimatedIncome40: Math.round(weightedEMICapacity / 0.4),
    estimatedIncome50: Math.round(weightedEMICapacity / 0.5),
    estimatedIncome60: Math.round(weightedEMICapacity / 0.6),
    estimatedIncome70: Math.round(weightedEMICapacity / 0.7)
  };
}

export function calculateCrifAnalysis(
  accounts: LoanAccount[],
  enquiries: Enquiry[],
  reportDateStr: string,
  score: number | null = null,
  imputedIncome: { min: number, max: number } | null = null
): CreditAnalysis {
  const referenceDate = parseDate(reportDateStr);
  
  let totalEmi = 0;
  let totalOutstanding = 0;
  let totalSanctioned = 0;
  let unsecuredExposure = 0;
  let securedExposure = 0;
  let totalOverdue = 0;
  let activeLoanCount = 0;
  let closedLoanCount = 0;
  let activePersonalLoans = 0;
  let activeGoldLoans = 0;
  let activeConsumerLoans = 0;
  let activeAutoLoans = 0;
  let activeCreditCards = 0;
  let activeDelinquentAccounts = 0;

  let maxDpd = 0;
  let activeAccountPeakDPD = 0;
  let dpdLast12Months = 0;
  let oldestDate: Date | null = null;
  let settlementRisk: 'Low' | 'High' = 'Low';

  accounts.forEach(acc => {
    const bal = acc.currentBalance.value;
    const sanction = acc.sanctionAmount.value;
    const overdue = acc.overdueAmount.value;
    const type = acc.loanType.value.toLowerCase();
    const status = acc.accountStatus.value.toLowerCase();
    const closedDateStr = acc.closedDate.value;

    const settlementKeywords = ['settled', 'written off', 'post write off', 'loss', 'suit filed'];
    if (settlementKeywords.some(kw => status.includes(kw))) {
      settlementRisk = 'High';
    }

    const isActive = !closedDateStr && !status.includes('closed') && (bal > 0 || overdue > 0);
    if (isActive) {
      activeLoanCount++;
      let emi = acc.emi.value;
      if (emi <= 0 && sanction > 0) {
        emi = estimateEMI(sanction, acc.interestRate.value, acc.tenure.value);
      }
      totalEmi += emi;
      totalOutstanding += bal;
      totalOverdue += overdue;
      if (overdue > 0) activeDelinquentAccounts++;

      if (type.includes('personal')) activePersonalLoans++;
      if (type.includes('gold')) activeGoldLoans++;
      if (type.includes('consumer')) activeConsumerLoans++;
      if (type.includes('auto') || type.includes('car')) activeAutoLoans++;
      if (type.includes('credit card')) activeCreditCards++;

      if (type.includes('personal') || type.includes('credit card') || type.includes('consumer')) {
        unsecuredExposure += bal;
      } else {
        securedExposure += bal;
      }
    } else {
      closedLoanCount++;
    }
    totalSanctioned += sanction;

    acc.dpdHistory.forEach(record => {
      const val = parseInt(record.dpd);
      if (!isNaN(val)) {
        if (val > maxDpd) maxDpd = val;
        if (isActive && val > activeAccountPeakDPD) {
          activeAccountPeakDPD = val;
        }
        
        if (record.month !== 'N/A') {
            const [m, y] = record.month.split('-').map(Number);
            const fullYear = y < 50 ? 2000 + y : 1900 + y;
            const recordDate = new Date(fullYear, m - 1, 1);
            const diffMonths = (referenceDate.getFullYear() - recordDate.getFullYear()) * 12 + (referenceDate.getMonth() - recordDate.getMonth());
            if (diffMonths >= 0 && diffMonths <= 12) {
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

  const vintageMonthsTotal = oldestDate ? Math.floor(getDiffDays(referenceDate, oldestDate) / 30) : 0;

  const enquiryBuckets = {
    total: enquiries.length,
    last1Month: 0,
    last3Months: 0,
    last6Months: 0,
    last12Months: 0,
    last24Months: 0,
    last36Months: 0,
    typeCounts: { personalLoan: 0, creditCard: 0, autoLoan: 0, consumerLoan: 0, other: 0 },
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

  const repaymentCapacity = calculateRepaymentCapacity(accounts, referenceDate, imputedIncome);
  
  let estimatedIncome: EstimatedIncome;
  if (imputedIncome) {
    estimatedIncome = {
      min: imputedIncome.min,
      max: imputedIncome.max,
      confidence: 'High',
      methodsUsed: ['CRIF Income Imputation Range']
    };
  } else {
    const finalMin = repaymentCapacity.estimatedIncome60 || (totalOutstanding / 24);
    const finalMax = repaymentCapacity.estimatedIncome40 || (totalOutstanding / 12);
    estimatedIncome = {
      min: Math.round(finalMin),
      max: Math.round(finalMax),
      confidence: 'Medium',
      methodsUsed: ['CRIF Repayment Capacity Fallback']
    };
  }

  const l12Enq = enquiryBuckets.last12Months;
  const enquiryRisk = l12Enq > 25 ? 'Very High' : l12Enq > 15 ? 'High' : l12Enq > 5 ? 'Medium' : 'Low';
  
  let historicalRisk = 'Clean';
  if (maxDpd > 360) historicalRisk = 'Critical';
  else if (maxDpd > 180) historicalRisk = 'Severe';
  else if (maxDpd > 90) historicalRisk = 'High';
  else if (maxDpd > 30) historicalRisk = 'Moderate';
  else if (maxDpd > 0) historicalRisk = 'Mild';

  let recentRisk = 'Low Risk';
  if (dpdLast12Months > 90) recentRisk = 'High Risk';
  else if (dpdLast12Months > 30) recentRisk = 'Moderate Risk';
  else if (dpdLast12Months > 0) recentRisk = 'Mild Risk';

  let recoveryTrend = 'No Major Delinquency';
  if (maxDpd === 0 && dpdLast12Months === 0) {
    recoveryTrend = 'Clean Bureau';
  } else if (maxDpd > 90 && dpdLast12Months === 0) {
    recoveryTrend = activeAccountPeakDPD > 90 ? 'Recovered (Caution: Active Account Hist. Delinquency)' : 'Recovered Borrower';
  } else if (maxDpd > 90 && dpdLast12Months > 0) {
    recoveryTrend = 'Ongoing Delinquency';
  }

  const reasons: string[] = [];
  let status: RiskAssessmentStatus = 'Low Risk';
  let recommendation: string | undefined = undefined;

  if (settlementRisk === 'High' || dpdLast12Months > 90 || totalOverdue > 5000) {
    status = 'High Risk';
    if (settlementRisk === 'High') reasons.push('Historical settlement found');
    if (dpdLast12Months > 90) reasons.push('Severe recent delinquency');
    if (totalOverdue > 5000) reasons.push('Significant active overdue balance');
    recommendation = 'Manual Review Recommended';
  } else {
    status = 'Low Risk';
    reasons.push('Healthy repayment history extracted');
  }

  let strength = score ? (score - 300) / 6 : 50;
  if (vintageMonthsTotal > 60) strength += 20;
  if (maxDpd === 0) strength += 20;
  if (totalOverdue > 0) strength -= 30;
  
  strength = Math.max(0, Math.min(100, strength));
  let level: BureauStrength = 'Average';
  if (strength > 80) level = 'Very Strong';
  else if (strength > 60) level = 'Strong';
  else if (strength > 40) level = 'Average';
  else level = 'Weak';

  return {
    foir: estimatedIncome.max > 0 ? (totalEmi / estimatedIncome.max) * 100 : 0,
    historicalRisk,
    recentRisk,
    recoveryTrend,
    enquiryRisk,
    settlementRisk,
    vintage: vintageMonthsTotal,
    creditUtilization: totalSanctioned > 0 ? (totalOutstanding / totalSanctioned) * 100 : 0,
    activeLoanCount,
    activePersonalLoans,
    activeGoldLoans,
    activeConsumerLoans,
    activeAutoLoans,
    activeCreditCards,
    closedLoanCount,
    maxDpd,
    activeAccountPeakDPD,
    dpdLast12Months,
    totalEmi,
    totalOutstanding,
    totalSanctioned,
    unsecuredExposure,
    securedExposure,
    totalOverdue,
    activeDelinquentAccounts,
    enquiryAnalysis: enquiryBuckets,
    estimatedIncome,
    repaymentCapacity,
    profileCompleteness: 0,
    systemConfidence: 0,
    riskAssessment: { status, reasons, recommendation },
    strengthScore: { level, value: Math.round(strength) }
  };
}
