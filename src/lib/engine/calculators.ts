
import { LoanAccount, CreditAnalysis, Enquiry, EstimatedIncome, RepaymentCapacity, RiskAssessmentStatus, BureauStrength } from '../types/report';

function parseDate(dateStr: string): Date {
  const [day, month, year] = dateStr.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function getDiffDays(d1: Date, d2: Date) {
  return (d1.getTime() - d2.getTime()) / (1000 * 60 * 60 * 24);
}

function estimateEMI(p: number, annualRate: number | null, n: number | null): number {
  if (p <= 0 || !annualRate || !n || n <= 0) return 0;
  const r = (annualRate / 12) / 100;
  const emi = (p * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  return Math.round(emi);
}

function calculateRepaymentCapacity(accounts: LoanAccount[], reportDate: Date): RepaymentCapacity {
  let currentEMI = 0;
  let historicalEMI = 0;
  let weightedEMICapacity = 0;

  accounts.forEach(acc => {
    let emi = acc.emi.value;
    if (emi <= 0) {
      emi = estimateEMI(acc.sanctionAmount.value, acc.interestRate.value, acc.tenure.value);
    }
    if (emi <= 0) return;

    const closedDateStr = acc.closedDate.value;
    const isClosed = !!closedDateStr;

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

function calculateEstimatedIncome(
  repaymentCapacity: RepaymentCapacity,
  accounts: LoanAccount[],
  score: number | null,
  vintageMonths: number
): EstimatedIncome {
  const estimates: { min: number; max: number; method: string }[] = [];

  if (repaymentCapacity.weightedEMICapacity > 0) {
    estimates.push({
      min: repaymentCapacity.estimatedIncome60,
      max: repaymentCapacity.estimatedIncome50,
      method: 'EMI Analysis'
    });
  }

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

  let finalMin = 0;
  let finalMax = 0;
  if (estimates.length > 0) {
    finalMin = estimates.reduce((sum, e) => sum + e.min, 0) / estimates.length;
    finalMax = estimates.reduce((sum, e) => sum + e.max, 0) / estimates.length;
  }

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
    methodsUsed: estimates.map(e => e.method)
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
  let totalOverdue = 0;
  let activeLoanCount = 0;
  let closedLoanCount = 0;
  let activePersonalLoans = 0;
  let activeGoldLoans = 0;
  let activeConsumerLoans = 0;
  let activeAutoLoans = 0;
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

    const isActive = !closedDateStr && bal > 0;
    if (isActive) {
      activeLoanCount++;
      totalEmi += acc.emi.value;
      totalOutstanding += bal;
      totalOverdue += overdue;
      if (overdue > 0) activeDelinquentAccounts++;

      if (type.includes('personal')) activePersonalLoans++;
      if (type.includes('gold')) activeGoldLoans++;
      if (type.includes('consumer')) activeConsumerLoans++;
      if (type.includes('auto') || type.includes('car')) activeAutoLoans++;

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
        const [m, y] = record.month.split('-').map(Number);
        const fullYear = y < 50 ? 2000 + y : 1900 + y;
        const recordDate = new Date(fullYear, m - 1, 1);
        const diffMonths = (referenceDate.getFullYear() - recordDate.getFullYear()) * 12 + (referenceDate.getMonth() - recordDate.getMonth());
        if (diffMonths >= 0 && diffMonths <= 12) {
          if (val > dpdLast12Months) dpdLast12Months = val;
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
  } else if (dpdLast12Months < maxDpd && dpdLast12Months > 0) {
    recoveryTrend = 'Improving';
  }

  const l12Enq = enquiryBuckets.last12Months;
  const enquiryRisk = l12Enq > 25 ? 'Very High' : l12Enq > 15 ? 'High' : l12Enq > 5 ? 'Medium' : 'Low';
  
  const repaymentCapacity = calculateRepaymentCapacity(accounts, referenceDate);
  const estimatedIncome = calculateEstimatedIncome(repaymentCapacity, accounts, score, vintageMonthsTotal);

  // Risk Assessment Engine
  const reasons: string[] = [];
  let status: RiskAssessmentStatus = 'Low Risk';
  let recommendation: string | undefined = undefined;

  if (settlementRisk === 'High' || dpdLast12Months > 90) {
    status = 'Very High Risk';
    if (settlementRisk === 'High') reasons.push('Historical settlement/write-off found');
    if (dpdLast12Months > 90) reasons.push(`Severe recent delinquency (${dpdLast12Months} DPD)`);
    recommendation = 'Manual Review Recommended';
  } else if (dpdLast12Months > 30 || totalOverdue > 0 || l12Enq > 25) {
    status = 'High Risk';
    if (dpdLast12Months > 30) reasons.push(`Recent delinquency (>30 DPD)`);
    if (totalOverdue > 0) reasons.push('Active overdue amounts detected');
    if (l12Enq > 25) reasons.push('Extreme enquiry velocity');
    recommendation = 'Manual Review Recommended';
  } else if (score && score < 700 || activeAccountPeakDPD > 90 || l12Enq > 15) {
    status = 'Moderate Risk';
    if (score && score < 700) reasons.push('Bureau score below benchmark');
    if (activeAccountPeakDPD > 90) reasons.push('Active account historical peak > 90 DPD');
    if (l12Enq > 15) reasons.push('High enquiry velocity');
  } else {
    status = 'Low Risk';
    reasons.push('Meets primary risk criteria');
  }

  // Bureau Strength Score
  let strength = 50;
  if (score) strength += (score - 600) / 6;
  strength += (vintageMonthsTotal / 120) * 20;
  strength += (closedLoanCount / 20) * 15;
  if (maxDpd > 0) strength -= 20;
  if (settlementRisk === 'High') strength -= 40;
  if (totalOverdue > 0) strength -= 30;
  
  strength = Math.max(0, Math.min(100, strength));
  let level: BureauStrength = 'Average';
  if (strength > 85) level = 'Very Strong';
  else if (strength > 70) level = 'Strong';
  else if (strength > 40) level = 'Average';
  else if (strength > 20) level = 'Weak';
  else level = 'Very Weak';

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
    systemConfidence: 0,
    profileCompleteness: 0,
    riskAssessment: { status, reasons, recommendation },
    strengthScore: { level, value: Math.round(strength) }
  };
}
