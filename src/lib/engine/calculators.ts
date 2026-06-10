import { LoanAccount, CreditAnalysis, Enquiry } from '../types/report';

export function calculateAnalysis(
  accounts: LoanAccount[],
  enquiries: Enquiry[],
  monthlyIncome: number = 0 // Optional user input
): CreditAnalysis {
  let totalEmi = 0;
  let totalOutstanding = 0;
  let unsecuredExposure = 0;
  let securedExposure = 0;
  let activeLoanCount = 0;
  let oldestDate: Date | null = null;
  let totalSanctionedLimit = 0;

  accounts.forEach(acc => {
    const bal = acc.currentBalance.value;
    const emiValue = acc.emi.value;
    const sanction = acc.sanctionAmount.value;
    const type = acc.loanType.value.toLowerCase();
    const status = acc.accountStatus.value.toLowerCase();

    if (status.includes('active') || status.includes('open')) {
      activeLoanCount++;
      totalEmi += emiValue;
      totalOutstanding += bal;
      
      if (type.includes('personal') || type.includes('credit card') || type.includes('consumer')) {
        unsecuredExposure += bal;
      } else {
        securedExposure += bal;
      }

      if (type.includes('credit card')) {
        totalSanctionedLimit += sanction;
      }
    }

    const openDateStr = acc.openDate.value;
    if (openDateStr) {
      const date = new Date(openDateStr);
      if (!isNaN(date.getTime())) {
        if (!oldestDate || date < oldestDate) oldestDate = date;
      }
    }
  });

  const vintage = oldestDate 
    ? Math.floor((new Date().getTime() - oldestDate.getTime()) / (1000 * 60 * 60 * 24 * 30)) 
    : 0;

  const foir = monthlyIncome > 0 ? (totalEmi / monthlyIncome) * 100 : 0;
  const creditUtilization = totalSanctionedLimit > 0 ? (totalOutstanding / totalSanctionedLimit) * 100 : 0;

  // Simple risk rules
  const dpdRisk = accounts.some(a => (a.dpdStrings?.some(s => parseInt(s) > 30))) ? 'High' : 'Low';
  const enquiryRisk = enquiries.length > 5 ? 'High' : enquiries.length > 2 ? 'Medium' : 'Low';
  const settlementRisk = accounts.some(a => a.accountStatus.value.toLowerCase().includes('settled')) ? 'High' : 'Low';

  return {
    foir,
    dpdRisk,
    enquiryRisk,
    settlementRisk,
    vintage,
    creditUtilization,
    activeLoanCount,
    totalEmi,
    totalOutstanding,
    unsecuredExposure,
    securedExposure
  };
}
