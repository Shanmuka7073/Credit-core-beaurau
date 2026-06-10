
import { LoanAccount, CreditAnalysis, Enquiry } from '../types/report';

export function calculateAnalysis(
  accounts: LoanAccount[],
  enquiries: Enquiry[],
  monthlyIncome: number = 0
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

    // Check for Active status
    if (status.includes('active') || status.includes('open') || status.includes('current')) {
      activeLoanCount++;
      totalEmi += emiValue;
      totalOutstanding += bal;
      
      if (type.includes('personal') || type.includes('credit card') || type.includes('consumer') || type.includes('unsecured')) {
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

  // Real Risk Assessment based on extracted data
  const hasRecentDpd = accounts.some(a => (a.dpdStrings?.some(s => {
    const dpd = parseInt(s);
    return !isNaN(dpd) && dpd > 0;
  })));
  
  const dpdRisk = hasRecentDpd ? 'High' : 'Low';
  const enquiryRisk = enquiries.length > 5 ? 'High' : enquiries.length > 2 ? 'Medium' : 'Low';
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
    totalEmi,
    totalOutstanding,
    unsecuredExposure,
    securedExposure
  };
}
