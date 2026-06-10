
"use client";

import React, { useState, useMemo } from 'react';
import { ExtractedReport, ConfidenceComponent } from '@/lib/types/report';
import { Card } from '@/components/ui/card';
import { 
  Shield, Landmark, History, AlertCircle, Download, Code, 
  PieChart, TrendingUp, Wallet, CheckCircle2, Zap, Target, 
  Activity, AlertTriangle, Info, Gavel, Scale, Briefcase,
  FileText, Search, User, ClipboardList, TrendingDown,
  XCircle, CreditCard
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Separator } from "@/components/ui/separator";
import { cn } from '@/lib/utils';
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface DashboardProps {
  report: ExtractedReport;
  onReset: () => void;
}

export default function Dashboard({ report, onReset }: DashboardProps) {
  const [manualIncome, setManualIncome] = useState<number>(0);

  const analysis = report.analysis;
  const summary = report.summary;
  const estimatedIncome = analysis.estimatedIncome;
  const cap = analysis.repaymentCapacity;
  const ea = analysis.enquiryAnalysis;

  const foirValue = useMemo(() => {
    const income = manualIncome || estimatedIncome.max;
    if (income <= 0) return 0;
    return (analysis.totalEmi / income) * 100;
  }, [manualIncome, estimatedIncome.max, analysis.totalEmi]);

  const underwriterNotes = useMemo(() => {
    if (report.accounts.length === 0) {
      return "Critical: No accounts were successfully extracted from the bureau report. Underwriting metrics cannot be calculated accurately.";
    }

    const score = summary.score.value || 'N/A';
    const vintageY = Math.floor(analysis.vintage / 12);
    const vintageM = analysis.vintage % 12;
    const risk = analysis.riskAssessment.status;
    
    let notes = `Applicant has a bureau score of ${score} with a credit vintage of ${vintageY}Y ${vintageM}M. `;
    
    if (analysis.maxDpd > 0) {
      notes += `Historical repayment behavior shows ${analysis.historicalRisk} risk with a peak DPD of ${analysis.maxDpd}. `;
    } else {
      notes += `The historical repayment history is clean. `;
    }

    if (analysis.dpdLast12Months > 0) {
      notes += `Recent delinquency is present with ${analysis.dpdLast12Months} DPD in the last 12 months. `;
    } else {
      notes += `Recent 12-month performance is stable with no reported delinquency. `;
    }

    if (analysis.totalOverdue > 0) {
      notes += `Critical Note: Active overdue balances of ₹${analysis.totalOverdue.toLocaleString()} are currently reported across ${analysis.activeDelinquentAccounts} accounts. `;
    }

    notes += `Credit seeking behavior is assessed as ${analysis.enquiryRisk} with ${analysis.enquiryAnalysis.last12Months} enquiries in the last 12 months. `;
    
    notes += `Repayment capacity suggests an estimated monthly income range of ₹${analysis.estimatedIncome.min.toLocaleString()} to ₹${analysis.estimatedIncome.max.toLocaleString()}. `;

    notes += `Overall bureau profile is assessed as ${risk} ${analysis.riskAssessment.recommendation ? `(${analysis.riskAssessment.recommendation})` : ''} primarily due to ${analysis.riskAssessment.reasons.join(', ')}.`;

    return notes;
  }, [analysis, summary, report.accounts]);

  const downloadJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `VigilCredit_${report.applicant.pan.value || 'Report'}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const profileFields = useMemo(() => {
    const isCrif = report.bureau === 'CRIF';
    const baseFields = [
      { label: "Name", active: !!report.applicant.name.value },
      { label: "PAN", active: !!report.applicant.pan.value },
      { label: "DOB", active: !!report.applicant.dob.value },
      { label: "Score", active: !!report.summary.score.value },
      { label: "Mobile", active: !!report.applicant.mobile.value },
      { label: "Address", active: !!report.applicant.address.value },
      { label: "Report Date", active: !!report.summary.reportDate.value }
    ];

    if (!isCrif) {
      return [
        ...baseFields,
        { label: "Gender", active: !!report.applicant.gender.value },
        { label: "Email", active: !!report.applicant.email.value },
      ];
    }
    return baseFields;
  }, [report.applicant, report.summary, report.bureau]);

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
          <div className="flex gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <div className="flex flex-col items-end px-3 py-1.5 rounded-lg bg-card border border-border shadow-sm cursor-pointer hover:border-primary/50 transition-colors">
                  <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1">
                    Profile Comp. <Info className="w-2.5 h-2.5" />
                  </span>
                  <span className="text-sm font-headline font-bold text-foreground">{analysis.profileCompleteness}%</span>
                </div>
              </PopoverTrigger>
              <PopoverContent className="w-72 p-4 space-y-3">
                <div className="flex items-center gap-2 border-b pb-2">
                  <User className="w-4 h-4 text-primary" />
                  <p className="font-bold text-xs uppercase tracking-tight">Profile Completeness</p>
                </div>
                <p className="text-[10px] text-muted-foreground leading-relaxed">
                  Measures the presence of Identity (PII) data. Calculated as (Fields Extracted / {profileFields.length} Expected Fields).
                </p>
                <div className="space-y-1.5 pt-1">
                  <p className="text-[9px] font-bold uppercase text-muted-foreground">Components:</p>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
                    {profileFields.map((f, i) => (
                      <div key={i} className="flex items-center gap-1.5">
                        <div className={cn("w-1.5 h-1.5 rounded-full", f.active ? "bg-green-500" : "bg-muted")} />
                        <span className={cn("text-[10px]", f.active ? "text-foreground font-medium" : "text-muted-foreground")}>
                          {f.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <Popover>
              <PopoverTrigger asChild>
                <div className="flex flex-col items-end px-3 py-1.5 rounded-lg bg-card border border-primary/20 shadow-sm cursor-pointer hover:border-primary/80 transition-colors">
                  <span className="text-[9px] font-bold text-primary uppercase tracking-wider flex items-center gap-1">
                    System Conf. <Info className="w-2.5 h-2.5" />
                  </span>
                  <span className="text-sm font-headline font-bold text-primary">{analysis.systemConfidence}%</span>
                </div>
              </PopoverTrigger>
              <PopoverContent className="w-80 p-4 space-y-4">
                <div className="flex items-center gap-2 border-b pb-2">
                  <Zap className="w-4 h-4 text-primary" />
                  <p className="font-bold text-xs uppercase tracking-tight">System Confidence Audit</p>
                </div>
                
                <div className="space-y-4 max-h-[400px] overflow-auto pr-1">
                  {analysis.confidenceBreakdown ? (
                    Object.entries(analysis.confidenceBreakdown).map(([key, data]: [string, any], i) => (
                      <div key={i} className="space-y-1.5 border-b border-border/50 pb-2 last:border-0">
                        <div className="flex justify-between items-center">
                          <span className="text-[10px] font-bold uppercase text-foreground">{key}</span>
                          <span className={cn(
                            "text-[10px] font-bold",
                            data.score === data.max ? "text-green-500" : data.score > 0 ? "text-primary" : "text-destructive"
                          )}>
                            {data.score}/{data.max}
                          </span>
                        </div>
                        <p className="text-[9px] text-muted-foreground leading-relaxed italic">
                          {data.reason}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div className="text-[10px] text-muted-foreground italic">
                      Detailed breakdown not available for this report type.
                    </div>
                  )}
                </div>
                
                <Separator />
                <div className="pt-1">
                  <div className="flex justify-between items-center font-bold text-xs">
                    <span className="uppercase">Final Score</span>
                    <span className="text-primary">{analysis.systemConfidence}%</span>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          </div>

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

      {report.accounts.length === 0 && (
        <Alert variant="destructive" className="bg-destructive/10 border-destructive/50">
          <XCircle className="h-4 w-4" />
          <AlertTitle>Insufficient Account Extraction</AlertTitle>
          <AlertDescription>
            The engine failed to extract any valid tradelines from this report. This usually happens when the "Account Details" section is non-standard or missing. Check the <strong>Audit Log</strong> tab for detailed extraction debug information.
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="summary" className="w-full">
        <TabsList className="bg-card border mb-6 h-auto p-1 overflow-x-auto w-full justify-start md:w-auto">
          <TabsTrigger value="summary" className="px-6 py-2 flex items-center gap-2">
            <ClipboardList className="w-4 h-4" /> Summary
          </TabsTrigger>
          <TabsTrigger value="loans" className="px-6 py-2">Accounts ({report.accounts.length})</TabsTrigger>
          <TabsTrigger value="enquiries" className="px-6 py-2">Enquiries ({report.enquiries.length})</TabsTrigger>
          <TabsTrigger value="underwriting" className="px-6 py-2">Underwriting</TabsTrigger>
          <TabsTrigger value="raw" className="px-6 py-2">Audit Log</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bento-card space-y-4">
              <div className="flex items-center gap-2 text-primary">
                <Shield className="w-5 h-5" />
                <h3 className="font-headline font-bold">Bureau Overview</h3>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Bureau Score</span>
                  <span className="font-bold">{summary.score.value || 'N/A'}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Profile Strength</span>
                  <Badge variant={analysis.strengthScore.value > 70 ? 'outline' : 'destructive'} className={analysis.strengthScore.value > 70 ? "text-green-500 border-green-500" : ""}>
                    {analysis.strengthScore.level}
                  </Badge>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Credit Vintage</span>
                  <span className="font-bold">{Math.floor(analysis.vintage/12)}Y {analysis.vintage%12}M</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Active Accounts</span>
                  <span className="font-bold">{analysis.activeLoanCount}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Total Outstanding</span>
                  <span className="font-bold text-accent">₹{analysis.totalOutstanding.toLocaleString()}</span>
                </div>
              </div>
            </Card>

            <Card className="bento-card space-y-4">
              <div className="flex items-center gap-2 text-primary">
                <Activity className="w-5 h-5" />
                <h3 className="font-headline font-bold">Repayment Behaviour</h3>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Historical Peak DPD</span>
                  <Badge variant={analysis.maxDpd > 30 ? 'destructive' : 'outline'} className="font-mono">
                    {analysis.maxDpd}
                  </Badge>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Recent 12M DPD</span>
                  <Badge variant={analysis.dpdLast12Months > 0 ? 'destructive' : 'outline'} className="font-mono">
                    {analysis.dpdLast12Months}
                  </Badge>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Recovery Trend</span>
                  <span className="font-bold text-xs">{analysis.recoveryTrend}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Active Delinquent</span>
                  <span className={cn("font-bold", analysis.activeDelinquentAccounts > 0 ? "text-destructive" : "")}>
                    {analysis.activeDelinquentAccounts}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Current Overdue</span>
                  <span className={cn("font-bold", analysis.totalOverdue > 0 ? "text-destructive" : "")}>
                    ₹{analysis.totalOverdue.toLocaleString()}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="bento-card space-y-4">
              <div className="flex items-center gap-2 text-primary">
                <Wallet className="w-5 h-5" />
                <h3 className="font-headline font-bold">Income & Capacity</h3>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Likely Range</span>
                  <span className="font-bold text-green-500">₹{estimatedIncome.min.toLocaleString()} - ₹{estimatedIncome.max.toLocaleString()}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Weighted Capacity</span>
                  <span className="font-bold">₹{cap.weightedEMICapacity.toLocaleString()}</span>
                </div>
                <div className="pt-2">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold mb-2">FOIR Estimates (Monthly)</p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="bg-muted/30 p-1.5 rounded text-center">
                      <p className="text-[9px] text-muted-foreground">40% FOIR</p>
                      <p className="text-xs font-bold">₹{cap.estimatedIncome40.toLocaleString()}</p>
                    </div>
                    <div className="bg-muted/30 p-1.5 rounded text-center">
                      <p className="text-[9px] text-muted-foreground">60% FOIR</p>
                      <p className="text-xs font-bold">₹{cap.estimatedIncome60.toLocaleString()}</p>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bento-card space-y-4">
              <div className="flex items-center gap-2 text-primary">
                <Search className="w-5 h-5" />
                <h3 className="font-headline font-bold">Enquiry Behaviour</h3>
              </div>
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2">
                {[
                  { label: "1M", val: ea.last1Month },
                  { label: "3M", val: ea.last3Months },
                  { label: "6M", val: ea.last6Months },
                  { label: "12M", val: ea.last12Months },
                  { label: "24M", val: ea.last24Months },
                  { label: "Total", val: ea.total },
                ].map((b, i) => (
                  <div key={i} className="flex flex-col items-center bg-muted/20 rounded-lg py-2 border">
                    <span className="text-[9px] font-bold text-muted-foreground uppercase">{b.label}</span>
                    <span className="text-sm font-bold">{b.val}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center p-3 rounded-lg bg-card border border-primary/10">
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-accent" />
                  <span className="text-xs font-medium">Credit Seeking Behaviour</span>
                </div>
                <Badge variant={analysis.enquiryRisk === 'Low' ? 'outline' : 'destructive'} className={analysis.enquiryRisk === 'Low' ? "text-green-500 border-green-500" : ""}>
                  {analysis.enquiryRisk === 'Low' ? 'Low Activity' : analysis.enquiryRisk + ' Activity'}
                </Badge>
              </div>
            </Card>

            <Card className="bento-card border-primary/20 bg-gradient-to-br from-card to-primary/5">
              <div className="flex items-center gap-2 text-primary mb-4">
                <FileText className="w-5 h-5" />
                <h3 className="font-headline font-bold">Underwriter Notes</h3>
              </div>
              <div className="bg-background/80 backdrop-blur-sm p-4 rounded-xl border border-border/50 text-sm leading-relaxed text-foreground shadow-inner min-h-[140px]">
                {underwriterNotes}
              </div>
              <div className="mt-4 flex items-center gap-2 text-[10px] font-bold text-muted-foreground uppercase tracking-widest">
                <Zap className="w-3.5 h-3.5" /> Generated by Vigil Analysis Engine
              </div>
            </Card>
          </div>

          <Card className="bento-card">
            <div className="flex items-center gap-2 text-primary mb-6">
              <Gavel className="w-5 h-5" />
              <h3 className="font-headline font-bold">Credit Policy Assessment</h3>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Bureau Strength", val: analysis.strengthScore.level, color: analysis.strengthScore.value > 70 ? "text-green-500" : "text-primary" },
                { label: "Historical Risk", val: analysis.historicalRisk, color: analysis.historicalRisk === 'Clean' ? "text-green-500" : "text-destructive" },
                { label: "Recent 12M Risk", val: analysis.recentRisk, color: analysis.recentRisk === 'Low Risk' ? "text-green-500" : "text-destructive" },
                { label: "Overall Policy", val: analysis.riskAssessment.status, color: analysis.riskAssessment.status === 'Low Risk' ? "text-green-500" : "text-orange-500" },
              ].map((m, i) => (
                <div key={i} className="flex flex-col p-4 rounded-xl bg-muted/20 border">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground mb-1">{m.label}</span>
                  <span className={cn("text-lg font-headline font-bold", m.color)}>{m.val}</span>
                </div>
              ))}
            </div>
            {analysis.riskAssessment.recommendation && (
              <div className="mt-6 flex items-center gap-3 p-4 rounded-xl bg-destructive/5 border border-destructive/20 text-destructive">
                <AlertTriangle className="w-5 h-5" />
                <p className="text-sm font-bold uppercase tracking-tight">{analysis.riskAssessment.recommendation}</p>
              </div>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="loans">
          {report.accounts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <XCircle className="w-12 h-12 mb-4 opacity-20" />
              <p>No account data available.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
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
                  </div>
                </Card>
              </div>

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
                            <p className="text-[11px] font-bold text-accent">
                              {acc.emi.value > 0 ? `₹${acc.emi.value.toLocaleString()}` : <span className="text-muted-foreground italic">Unknown</span>}
                            </p>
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
            </>
          )}
        </TabsContent>

        <TabsContent value="enquiries" className="space-y-6">
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card className="bento-card p-0 overflow-hidden">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 p-4 bg-muted/20 border-b">
                  {[
                    { label: "1 Month", val: ea.last1Month },
                    { label: "3 Months", val: ea.last3Months },
                    { label: "6 Months", val: ea.last6Months },
                    { label: "12 Months", val: ea.last12Months },
                    { label: "24 Months", val: ea.last24Months },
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

              <Card className="bento-card space-y-6">
                <div className="flex items-center gap-2 text-primary">
                  <TrendingUp className="w-5 h-5" />
                  <h3 className="font-headline font-bold">Enquiry Risk Analysis</h3>
                </div>
                <div className="space-y-4">
                   <div className="grid grid-cols-2 gap-4">
                      {[
                        { label: "Personal Loans", val: ea.typeCounts.personalLoan },
                        { label: "Credit Cards", val: ea.typeCounts.creditCard },
                        { label: "Business Loans", val: ea.typeCounts.other },
                        { label: "Other", val: ea.typeCounts.other },
                      ].map((t, i) => (
                        <div key={i} className="p-3 rounded-lg bg-muted/20 border">
                          <p className="text-[10px] uppercase font-bold text-muted-foreground mb-1">{t.label}</p>
                          <p className="text-xl font-bold">{t.val}</p>
                        </div>
                      ))}
                   </div>
                   <div className="p-4 rounded-xl bg-card border-2 border-primary/20 shadow-inner">
                      <div className="flex justify-between items-center mb-2">
                        <span className="text-sm font-bold">Velocity Score</span>
                        <Badge className={cn(
                          analysis.enquiryRisk === 'Low' ? "bg-green-500" : 
                          analysis.enquiryRisk === 'Medium' ? "bg-yellow-500" : "bg-destructive"
                        )}>
                          {analysis.enquiryRisk}
                        </Badge>
                      </div>
                      <Progress value={
                        analysis.enquiryRisk === 'Low' ? 25 : 
                        analysis.enquiryRisk === 'Medium' ? 50 : 
                        analysis.enquiryRisk === 'High' ? 75 : 100
                      } className="h-2" />
                      <p className="text-[10px] text-muted-foreground mt-3 leading-relaxed italic">
                        * Based on last 12 months activity. High velocity indicates credit hunger or potential multi-financing.
                      </p>
                   </div>
                </div>
              </Card>
           </div>
        </TabsContent>

        <TabsContent value="underwriting">
          {report.accounts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground text-center">
              <AlertTriangle className="w-12 h-12 mb-4 opacity-20" />
              <p>Underwriting metrics unavailable.<br/>No accounts were successfully extracted.</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card className="bento-card">
                    <h3 className="font-headline font-bold mb-4 flex items-center gap-2">
                        <History className="w-4 h-4 text-primary" />
                        Bureau Metrics
                    </h3>
                    <div className="space-y-4">
                        <div className="flex justify-between items-center py-2 border-b">
                          <span className="text-xs text-muted-foreground uppercase font-bold">Active Loan Count</span>
                          <span className="text-sm font-bold">{analysis.activeLoanCount}</span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b">
                          <span className="text-xs text-muted-foreground uppercase font-bold">Active Personal Loans</span>
                          <span className="text-sm font-bold">{analysis.activePersonalLoans}</span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b">
                          <span className="text-xs text-muted-foreground uppercase font-bold">Active Credit Cards</span>
                          <span className="text-sm font-bold">{analysis.activeCreditCards}</span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b">
                          <span className="text-xs text-muted-foreground uppercase font-bold">Total EMI Obligation</span>
                          <span className="text-sm font-bold text-accent">₹{analysis.totalEmi.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center py-2 border-b">
                          <span className="text-xs text-muted-foreground uppercase font-bold">Total Outstanding</span>
                          <span className="text-sm font-bold">₹{analysis.totalOutstanding.toLocaleString()}</span>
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
                          <span className="text-xs font-bold uppercase tracking-wider">Enquiry Velocity</span>
                          <Badge variant={analysis.enquiryRisk === 'Low' ? 'outline' : 'destructive'} className={cn(
                            "text-[10px]",
                            analysis.enquiryRisk === 'Low' ? "border-green-500 text-green-500" : ""
                          )}>
                            {analysis.enquiryRisk} Risk
                          </Badge>
                        </div>
                        {[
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

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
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
                          Repayment capacity is calculated by weighting recently closed loans alongside active ones.
                        </p>
                        <div className="space-y-2 pt-2">
                          <div className="flex justify-between text-[11px] font-bold">
                            <span className="text-muted-foreground uppercase">Weighted Capacity</span>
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
                          <div key={i} className="flex justify-between items-center p-2 rounded-lg bg-muted/20 border border-border/50">
                            <span className="text-[10px] uppercase font-bold text-muted-foreground">{item.label}</span>
                            <span className="text-xs font-bold">₹{item.val.toLocaleString()}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </Card>
              </div>
            </>
          )}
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
