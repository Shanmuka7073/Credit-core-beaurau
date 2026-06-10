
"use client";

import React, { useState, useMemo } from 'react';
import { ExtractedReport } from '@/lib/types/report';
import { Card } from '@/components/ui/card';
import { Shield, Landmark, History, AlertCircle, Download, Code, PieChart, TrendingUp, Wallet, CheckCircle2, Zap, Target, Activity, AlertTriangle, Info, Gavel, Scale, Briefcase } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from '@/lib/utils';

interface DashboardProps {
  report: ExtractedReport;
  onReset: () => void;
}

export default function Dashboard({ report, onReset }: DashboardProps) {
  const [manualIncome, setManualIncome] = useState<number>(0);

  const estimatedIncome = report.analysis.estimatedIncome;
  const cap = report.analysis.repaymentCapacity;
  const analysis = report.analysis;

  const foirValue = useMemo(() => {
    const income = manualIncome || estimatedIncome.max;
    if (income <= 0) return 0;
    return (analysis.totalEmi / income) * 100;
  }, [manualIncome, estimatedIncome.max, analysis.totalEmi]);

  const downloadJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `VigilCredit_${report.applicant.pan.value || 'Report'}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const ea = analysis.enquiryAnalysis;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-headline font-bold text-foreground tracking-tight">Bureau Analysis Engine</h1>
          <p className="text-muted-foreground flex items-center gap-2 mt-1">
            <Shield className="w-4 h-4 text-accent" />
            Extracted from {report.bureau} Report • Reference Date: {report.summary.reportDate.value}
          </p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <TooltipProvider>
            <div className="flex gap-2">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex flex-col items-end px-3 py-1.5 rounded-lg bg-card border border-border shadow-sm cursor-help">
                    <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                      Profile Comp. <Info className="w-2.5 h-2.5" />
                    </span>
                    <span className="text-sm font-headline font-bold text-foreground">{analysis.profileCompleteness}%</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent className="max-w-[200px]">
                  <p className="text-xs">Measures how many identity fields were extracted from the report.</p>
                </TooltipContent>
              </Tooltip>

              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex flex-col items-end px-3 py-1.5 rounded-lg bg-card border border-primary/20 shadow-sm cursor-help">
                    <span className="text-[9px] font-bold text-primary uppercase tracking-wider flex items-center gap-1">
                      System Conf. <Info className="w-2.5 h-2.5" />
                    </span>
                    <span className="text-sm font-headline font-bold text-primary">{analysis.systemConfidence}%</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent className="max-w-[250px]">
                  <p className="text-xs">Measures parser confidence across identity, accounts, DPD, enquiries, summary, and underwriting calculations.</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </TooltipProvider>

          <button 
            onClick={onReset}
            className="px-4 py-2 rounded-lg border border-border bg-card text-foreground hover:bg-muted transition-colors text-sm font-medium shadow-sm"
          >
            New Upload
          </button>
          <button 
            onClick={downloadJson}
            className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium shadow-md"
          >
            <Download className="w-4 h-4" />
            Download Data
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card className="bento-card border-primary/20 bg-gradient-to-br from-card to-primary/5 flex flex-col justify-center items-center py-8">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">Bureau Score</p>
          <div className="text-6xl font-headline font-bold text-primary">{report.summary.score.value || 'N/A'}</div>
          <Badge variant="outline" className={cn(
            "mt-4 border-primary/30",
            report.summary.score.value && report.summary.score.value > 750 ? "text-green-500" : "text-primary"
          )}>
            {report.summary.score.value ? (report.summary.score.value > 750 ? 'Excellent' : report.summary.score.value > 700 ? 'Good' : 'Average') : 'Not Found'}
          </Badge>
        </Card>

        <Card className="bento-card flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Historical Peak DPD</p>
            <History className="w-4 h-4 text-primary" />
          </div>
          <div className="mt-4">
            <div className="text-4xl font-headline font-bold text-foreground">{analysis.maxDpd}</div>
            <div className="flex flex-col gap-0.5 mt-1">
               <p className={cn("text-[10px] font-bold uppercase", 
                  analysis.historicalRisk === 'Clean' ? 'text-green-500' : 'text-destructive'
               )}>
                  {analysis.historicalRisk} Severity
               </p>
               <p className="text-[9px] font-medium text-muted-foreground">
                  Active Peak: <span className={cn(analysis.activeAccountPeakDPD > 30 ? "text-destructive font-bold" : "")}>{analysis.activeAccountPeakDPD}</span>
               </p>
            </div>
          </div>
        </Card>

        <Card className="bento-card flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Recent 12M DPD</p>
            <Activity className="w-4 h-4 text-accent" />
          </div>
          <div className="mt-4">
            <div className="text-4xl font-headline font-bold text-foreground">{analysis.dpdLast12Months}</div>
            <p className={cn("text-[10px] font-bold mt-1 uppercase", 
              analysis.recentRisk === 'Low Risk' ? 'text-green-500' : 'text-destructive'
            )}>
              {analysis.recentRisk}
            </p>
          </div>
        </Card>

        <Card className="bento-card flex flex-col justify-between bg-accent/5 border-accent/20">
          <div className="flex justify-between items-start">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Recovery Trend</p>
            <Target className="w-4 h-4 text-accent" />
          </div>
          <div className="mt-4">
            <div className="text-lg font-headline font-bold text-foreground leading-tight">{analysis.recoveryTrend}</div>
            {analysis.recoveryTrend.includes('Caution') && (
              <div className="flex items-center gap-1.5 mt-2 text-destructive">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span className="text-[9px] font-bold uppercase tracking-tighter">High Risk Active Debt</span>
              </div>
            )}
            <p className="text-[10px] text-muted-foreground mt-2">
              Based on Historic vs Recent window performance.
            </p>
          </div>
        </Card>
      </div>

      {/* Decision Section */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2 bento-card flex flex-col md:flex-row gap-8 items-center bg-card">
           <div className="flex flex-col items-center text-center md:items-start md:text-left gap-2 min-w-[200px]">
              <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Risk Assessment</p>
              <div className={cn(
                "text-2xl font-headline font-bold px-4 py-2 rounded-xl",
                analysis.riskAssessment.status === 'Low Risk' ? "bg-green-500/10 text-green-500" :
                analysis.riskAssessment.status === 'Very High Risk' ? "bg-destructive/10 text-destructive" :
                "bg-orange-500/10 text-orange-500"
              )}>
                {analysis.riskAssessment.status}
              </div>
              {analysis.riskAssessment.recommendation && (
                <p className="text-[10px] text-destructive font-bold uppercase mt-1 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {analysis.riskAssessment.recommendation}
                </p>
              )}
           </div>
           
           <div className="flex-1 space-y-3">
              <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                <Gavel className="w-3.5 h-3.5" /> Policy Evidence
              </p>
              <div className="space-y-2">
                {analysis.riskAssessment.reasons.map((reason, i) => (
                  <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-lg bg-muted/20 border border-border/50">
                    <div className={cn(
                      "w-1.5 h-1.5 rounded-full mt-1.5 shrink-0",
                      analysis.riskAssessment.status === 'Low Risk' ? "bg-green-500" : "bg-orange-500"
                    )} />
                    <span className="text-xs font-medium text-foreground leading-tight">{reason}</span>
                  </div>
                ))}
              </div>
           </div>
        </Card>

        <Card className="bento-card flex flex-col justify-between bg-gradient-to-br from-card to-accent/5">
           <div className="flex justify-between items-start">
             <div className="space-y-1">
               <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Bureau Strength</p>
               <h4 className={cn(
                 "text-lg font-headline font-bold",
                 analysis.strengthScore.value > 70 ? "text-green-500" : analysis.strengthScore.value > 40 ? "text-primary" : "text-destructive"
               )}>{analysis.strengthScore.level}</h4>
             </div>
             <Scale className="w-4 h-4 text-accent" />
           </div>
           
           <div className="mt-6 space-y-4">
              <div className="flex justify-between items-end mb-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground">Profile Quality Score</span>
                <span className="text-xl font-bold font-headline">{analysis.strengthScore.value}</span>
              </div>
              <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                <div 
                  className={cn(
                    "h-full transition-all duration-1000",
                    analysis.strengthScore.value > 70 ? "bg-green-500" : analysis.strengthScore.value > 40 ? "bg-primary" : "bg-destructive"
                  )} 
                  style={{ width: `${analysis.strengthScore.value}%` }} 
                />
              </div>
              <p className="text-[10px] text-muted-foreground leading-relaxed">
                Aggregated from vintage, repayment depth, score stability, and active defaults.
              </p>
           </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1 bento-card space-y-6">
          <div className="space-y-2">
            <h3 className="font-headline font-bold flex items-center gap-2">
              <Landmark className="w-4 h-4 text-primary" />
              Underwriting FOIR
            </h3>
            <p className="text-xs text-muted-foreground">Relative to {report.summary.reportDate.value}</p>
          </div>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="income" className="text-xs uppercase font-bold text-muted-foreground">Net Monthly Salary (₹)</Label>
              <Input 
                id="income" 
                type="number" 
                placeholder={`Using Estimate: ₹${estimatedIncome.max}`} 
                value={manualIncome || ''} 
                onChange={(e) => setManualIncome(Number(e.target.value))}
                className="bg-muted/30 border-border"
              />
            </div>

            <div className="pt-4 border-t border-border">
              <div className="flex justify-between items-end mb-2">
                <span className="text-sm font-medium">FOIR Result</span>
                <span className={cn(
                  "text-xl font-bold font-headline",
                  foirValue > 50 ? "text-destructive" : foirValue > 40 ? "text-yellow-500" : "text-green-500"
                )}>
                  {foirValue.toFixed(1)}%
                </span>
              </div>
              <Progress value={foirValue} className="h-2" />
              <div className="mt-4 space-y-2">
                <div className="flex justify-between text-[10px] uppercase font-bold text-muted-foreground">
                  <span>Total EMI Obligation</span>
                  <span className="text-foreground">₹{analysis.totalEmi.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[10px] uppercase font-bold text-muted-foreground">
                  <span>Active Personal Loans</span>
                  <span className="text-foreground">{analysis.activePersonalLoans}</span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        <Card className="md:col-span-2 bento-card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-headline font-bold flex items-center gap-2 text-foreground">
              <History className="w-4 h-4 text-primary" />
              Historical Repayment Capacity
            </h3>
            <Badge variant="secondary" className="text-[10px]">Weighted Engine</Badge>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <p className="text-xs text-muted-foreground leading-relaxed">
                Repayment capacity is calculated by weighting recently closed loans alongside active ones. This reflects the borrower's demonstrated ability to service debt in the last 24 months.
              </p>
              
              <div className="space-y-2 pt-2">
                <div className="flex justify-between text-[11px] font-bold">
                  <span className="text-muted-foreground uppercase">Current EMI Capacity</span>
                  <span className="text-foreground">₹{cap.currentEMI.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[11px] font-bold">
                  <span className="text-muted-foreground uppercase">Historical (24M)</span>
                  <span className="text-foreground">₹{cap.historicalEMI.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[13px] font-bold border-t border-dashed pt-2 mt-2">
                  <span className="text-primary uppercase flex items-center gap-1.5"><Zap className="w-3.5 h-3.5" /> Weighted Capacity</span>
                  <span className="text-primary">₹{cap.weightedEMICapacity.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-widest mb-1">Income Estimates (by FOIR %)</p>
              {[
                { label: "Est. @ 40% FOIR", val: cap.estimatedIncome40 },
                { label: "Est. @ 50% FOIR", val: cap.estimatedIncome50 },
                { label: "Est. @ 60% FOIR", val: cap.estimatedIncome60 },
                { label: "Est. @ 70% FOIR", val: cap.estimatedIncome70 },
              ].map((item, i) => (
                <div key={i} className="flex justify-between items-center p-2.5 rounded-lg bg-muted/20 border border-border/50">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground">{item.label}</span>
                  <span className="text-sm font-bold">₹{item.val.toLocaleString()}</span>
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <Tabs defaultValue="loans" className="w-full">
        <TabsList className="bg-card border mb-6 h-auto p-1">
          <TabsTrigger value="loans" className="px-6 py-2">Accounts ({report.accounts.length})</TabsTrigger>
          <TabsTrigger value="enquiries" className="px-6 py-2">Enquiry List ({report.enquiries.length})</TabsTrigger>
          <TabsTrigger value="underwriting" className="px-6 py-2">Underwriting</TabsTrigger>
          <TabsTrigger value="raw" className="px-6 py-2">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="loans">
          <Card className="bento-card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="text-[11px] font-bold">Institution & Type</TableHead>
                    <TableHead className="text-[11px] font-bold text-center">Dates</TableHead>
                    <TableHead className="text-[11px] font-bold text-right">Balance</TableHead>
                    <TableHead className="text-[11px] font-bold text-right">EMI</TableHead>
                    <TableHead className="text-[11px] font-bold text-center">Status</TableHead>
                    <TableHead className="text-[11px] font-bold">DPD History</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.accounts.map((acc, idx) => (
                    <TableRow key={idx} className="hover:bg-muted/10 transition-colors">
                      <TableCell>
                        <div className="space-y-0.5">
                          <p className="font-bold text-[11px] text-foreground max-w-[150px] truncate">{acc.institutionName.value}</p>
                          <p className="text-[10px] text-muted-foreground uppercase">{acc.loanType.value}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-center">
                        <div className="space-y-0.5">
                          <p className="text-[10px]"><span className="text-muted-foreground">Opn:</span> {acc.openDate.value || '-'}</p>
                          <p className="text-[10px]"><span className="text-muted-foreground">Clsd:</span> {acc.closedDate.value || '-'}</p>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="space-y-0.5">
                          <p className="text-[11px] font-bold">₹{acc.currentBalance.value.toLocaleString()}</p>
                          {acc.overdueAmount.value > 0 && (
                            <p className="text-[10px] font-bold text-destructive">OD: ₹{acc.overdueAmount.value.toLocaleString()}</p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <p className="text-[11px] font-bold text-accent">₹{acc.emi.value.toLocaleString()}</p>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={acc.closedDate.value || acc.currentBalance.value <= 0 ? 'secondary' : 'outline'} className="text-[9px] px-2 py-0">
                          {acc.closedDate.value || acc.currentBalance.value <= 0 ? 'CLOSED' : 'ACTIVE'}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1 max-w-[120px]">
                          {acc.dpdHistory.slice(0, 6).map((d, i) => (
                            <div key={i} className={cn(
                              "text-[8px] px-1 rounded flex flex-col items-center min-w-[24px]",
                              d.dpd === '000' || d.dpd === 'STD' ? "bg-green-500/10 text-green-500" : d.dpd === 'XXX' ? "bg-muted text-muted-foreground" : "bg-destructive/10 text-destructive"
                            )}>
                              <span className="font-bold">{d.dpd}</span>
                              <span className="opacity-60">{d.month}</span>
                            </div>
                          ))}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="enquiries">
           <Card className="bento-card p-0 overflow-hidden">
             <div className="grid grid-cols-2 md:grid-cols-5 gap-4 p-4 bg-muted/20 border-b">
               {[
                 { label: "1 Month", val: ea.last1Month },
                 { label: "3 Months", val: ea.last3Months },
                 { label: "6 Months", val: ea.last6Months },
                 { label: "12 Months", val: ea.last12Months },
                 { label: "36 Months", val: ea.last36Months },
               ].map((b, i) => (
                 <div key={i} className="flex flex-col">
                   <span className="text-[10px] uppercase font-bold text-muted-foreground">{b.label}</span>
                   <span className="text-lg font-bold">{b.val}</span>
                 </div>
               ))}
             </div>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead>Date</TableHead>
                    <TableHead>Institution</TableHead>
                    <TableHead>Purpose</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.enquiries.map((enq, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs font-medium">{enq.date.value}</TableCell>
                      <TableCell className="text-xs font-bold">{enq.institutionName.value}</TableCell>
                      <TableCell className="text-xs text-muted-foreground uppercase">{enq.purpose.value}</TableCell>
                      <TableCell className="text-xs font-bold text-right">
                        {enq.amount.value > 0 ? `₹${enq.amount.value.toLocaleString()}` : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="underwriting">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="bento-card">
                 <h3 className="font-headline font-bold mb-4 flex items-center gap-2">
                    <History className="w-4 h-4 text-primary" />
                    Bureau Metrics
                 </h3>
                 <div className="space-y-4">
                    <div className="flex justify-between items-center py-2 border-b">
                       <span className="text-xs text-muted-foreground uppercase font-bold">Credit Vintage</span>
                       <span className="text-sm font-bold">{Math.floor(analysis.vintage / 12)}Y {analysis.vintage % 12}M</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                       <span className="text-xs text-muted-foreground uppercase font-bold">Total Sanctioned</span>
                       <span className="text-sm font-bold">₹{analysis.totalSanctioned.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                       <span className="text-xs text-muted-foreground uppercase font-bold">Total Outstanding</span>
                       <span className="text-sm font-bold">₹{analysis.totalOutstanding.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                       <span className="text-xs text-muted-foreground uppercase font-bold">Unsecured Exp.</span>
                       <span className="text-sm font-bold text-orange-500">₹{analysis.unsecuredExposure.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                       <span className="text-xs text-muted-foreground uppercase font-bold">Total Overdue</span>
                       <span className={cn("text-sm font-bold", analysis.totalOverdue > 0 ? "text-destructive" : "")}>
                          ₹{analysis.totalOverdue.toLocaleString()}
                       </span>
                    </div>
                 </div>
              </Card>

              <Card className="bento-card">
                 <h3 className="font-headline font-bold mb-4 flex items-center gap-2">
                    <Shield className="w-4 h-4 text-green-500" />
                    Risk Assessment
                 </h3>
                 <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 rounded-lg bg-muted/20">
                      <span className="text-xs font-bold uppercase tracking-wider">DPD (Peak vs Recent)</span>
                      <div className="flex gap-2">
                        <Badge variant="destructive" className="text-[10px]">{analysis.maxDpd} Peak</Badge>
                        <Badge variant={analysis.dpdLast12Months === 0 ? 'outline' : 'destructive'} className="text-[10px]">{analysis.dpdLast12Months} 12M</Badge>
                      </div>
                    </div>
                    <div className="flex justify-between items-center p-3 rounded-lg bg-muted/20">
                      <span className="text-xs font-bold uppercase tracking-wider">Active Account Peak DPD</span>
                      <Badge variant={analysis.activeAccountPeakDPD > 30 ? "destructive" : "outline"} className="text-[10px]">
                        {analysis.activeAccountPeakDPD}
                      </Badge>
                    </div>
                    {[
                       { label: "Enquiry Velocity", value: analysis.enquiryRisk },
                       { label: "Settlement Risk", value: analysis.settlementRisk },
                       { label: "Portfolio Health", value: analysis.activeDelinquentAccounts > 0 ? 'High' : 'Low' },
                    ].map((risk, i) => (
                       <div key={i} className="flex justify-between items-center p-3 rounded-lg bg-muted/20">
                          <span className="text-xs font-bold uppercase tracking-wider">{risk.label}</span>
                          <Badge variant={risk.value === 'Low' ? 'outline' : 'destructive'} className={cn(
                             "text-[10px]",
                             risk.value === 'Low' ? "border-green-500 text-green-500" : ""
                          )}>
                             {risk.value === 'Low' ? 'Low Risk' : risk.value === 'High' ? 'High Risk' : risk.value}
                          </Badge>
                       </div>
                    ))}
                 </div>
              </Card>
           </div>
        </TabsContent>

        <TabsContent value="raw">
          <Card className="bento-card">
            <div className="flex items-center gap-2 mb-4 text-xs font-bold text-muted-foreground uppercase tracking-widest">
              <Code className="w-4 h-4" /> Extraction Audit Log
            </div>
            
            <div className="space-y-4">
              <div className="p-4 rounded-lg bg-muted/20 border text-xs">
                <p className="font-bold mb-2">Verified DPD History Records:</p>
                <div className="flex flex-wrap gap-2">
                  {report.accounts.flatMap(a => a.dpdHistory).map((d, i) => (
                    <div key={i} className="px-2 py-1 bg-background border rounded font-mono text-[9px] flex flex-col">
                      <span className="text-primary font-bold">{d.dpd} ({d.month})</span>
                      <span className="opacity-50 text-[8px] uppercase">{d.sourceAccount}</span>
                    </div>
                  ))}
                </div>
              </div>
              
              <div className="bg-muted/50 p-6 rounded-lg font-mono text-[10px] whitespace-pre-wrap leading-relaxed max-h-[500px] overflow-auto border border-border">
                {report.rawText || "No text could be extracted."}
              </div>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
