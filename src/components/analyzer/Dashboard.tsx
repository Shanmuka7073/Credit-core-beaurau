
"use client";

import React, { useState, useMemo } from 'react';
import { ExtractedReport } from '@/lib/types/report';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, User, Landmark, History, AlertCircle, FileText, Download, Code, PieChart, Info, IndianRupee, Percent, Clock, Briefcase, Calendar, Phone, Mail, MapPin, TrendingUp, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from '@/lib/utils';

interface DashboardProps {
  report: ExtractedReport;
  onReset: () => void;
}

export default function Dashboard({ report, onReset }: DashboardProps) {
  const [income, setIncome] = useState<number>(0);

  const foirValue = useMemo(() => {
    if (income <= 0) return 0;
    return (report.analysis.totalEmi / income) * 100;
  }, [income, report.analysis.totalEmi]);

  const downloadJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `VigilCredit_${report.applicant.pan.value || 'Report'}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const ConfidenceBadge = ({ confidence }: { confidence: number }) => (
    <span className={cn(
      "text-[10px] px-1.5 py-0.5 rounded-sm font-bold uppercase",
      confidence > 80 ? "bg-green-500/10 text-green-500" : confidence > 50 ? "bg-yellow-500/10 text-yellow-500" : "bg-red-500/10 text-red-500"
    )}>
      {confidence}%
    </span>
  );

  const ea = report.analysis.enquiryAnalysis;

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-headline font-bold text-foreground tracking-tight">Bureau Analysis Engine</h1>
          <p className="text-muted-foreground flex items-center gap-2 mt-1">
            <Shield className="w-4 h-4 text-accent" />
            Extracted from {report.bureau} Report • {new Date(report.timestamp).toLocaleString()}
          </p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <button 
            onClick={onReset}
            className="flex-1 md:flex-none px-4 py-2 rounded-lg border border-border bg-card text-foreground hover:bg-muted transition-colors text-sm font-medium shadow-sm"
          >
            New Upload
          </button>
          <button 
            onClick={downloadJson}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium shadow-md"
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
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Enquiry Insights</p>
            <TrendingUp className="w-4 h-4 text-accent" />
          </div>
          <div className="mt-4">
            <div className="text-3xl font-headline font-bold">{ea.total}</div>
            <p className="text-[10px] text-muted-foreground mt-1">
              <span className="text-accent font-bold">{ea.last1Month} in 30 days</span> • {ea.last12Months} in 12m
            </p>
          </div>
        </Card>

        <Card className="bento-card flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Active Accounts</p>
            <PieChart className="w-4 h-4 text-muted-foreground" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div>
              <p className="text-xl font-bold text-green-500">{report.summary.activeAccounts.value}</p>
              <p className="text-[9px] uppercase font-bold text-muted-foreground">Open</p>
            </div>
            <div>
              <p className="text-xl font-bold text-muted-foreground">{report.summary.closedAccounts.value}</p>
              <p className="text-[9px] uppercase font-bold text-muted-foreground">Closed</p>
            </div>
          </div>
        </Card>

        <Card className="bento-card flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Max DPD</p>
            <AlertCircle className="w-4 h-4 text-destructive" />
          </div>
          <div className="mt-4">
            <div className={cn("text-3xl font-headline font-bold", report.analysis.maxDpd > 30 ? "text-destructive" : "text-foreground")}>
              {report.analysis.maxDpd}
            </div>
            <p className="text-[10px] text-muted-foreground mt-1">Highest days past due found</p>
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
            <p className="text-xs text-muted-foreground">Calculate Fixed Obligation to Income Ratio.</p>
          </div>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="income" className="text-xs uppercase font-bold text-muted-foreground">Net Monthly Salary (₹)</Label>
              <Input 
                id="income" 
                type="number" 
                placeholder="e.g. 75000" 
                value={income || ''} 
                onChange={(e) => setIncome(Number(e.target.value))}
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
                  <span className="text-foreground">₹{report.analysis.totalEmi.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-[10px] uppercase font-bold text-muted-foreground">
                  <span>Active Personal Loans</span>
                  <span className="text-foreground">{report.analysis.activePersonalLoans}</span>
                </div>
              </div>
            </div>
          </div>
        </Card>

        <Card className="md:col-span-2 bento-card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-headline font-bold flex items-center gap-2 text-foreground">
              <TrendingUp className="w-4 h-4 text-accent" />
              Enquiry Velocity
            </h3>
            <Badge variant="outline" className="text-[10px]">{ea.total} Total Enquiries</Badge>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            {[
              { label: "Last 30 Days", val: ea.last1Month, color: "text-accent" },
              { label: "Last 3 Months", val: ea.last3Months, color: "text-foreground" },
              { label: "Last 6 Months", val: ea.last6Months, color: "text-foreground" },
              { label: "Last 12 Months", val: ea.last12Months, color: "text-foreground" },
              { label: "Last 24 Months", val: ea.last24Months, color: "text-foreground" },
              { label: "Last 36 Months", val: ea.last36Months, color: "text-muted-foreground" },
            ].map((bucket, i) => (
              <div key={i} className="p-3 rounded-lg bg-muted/20 border border-border/50">
                <p className="text-[9px] uppercase font-bold text-muted-foreground">{bucket.label}</p>
                <p className={cn("text-xl font-bold mt-1", bucket.color)}>{bucket.val}</p>
              </div>
            ))}
          </div>

          <div className="mt-6 pt-6 border-t border-border">
            <h4 className="text-[10px] uppercase font-bold text-muted-foreground mb-3 tracking-widest">Enquiry Type Distribution</h4>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { label: "Personal", val: ea.typeCounts.personalLoan },
                { label: "Credit Card", val: ea.typeCounts.creditCard },
                { label: "Auto", val: ea.typeCounts.autoLoan },
                { label: "Consumer", val: ea.typeCounts.consumerLoan },
                { label: "Other", val: ea.typeCounts.other },
              ].map((type, i) => (
                <div key={i} className="text-center">
                  <p className="text-lg font-bold">{type.val}</p>
                  <p className="text-[8px] uppercase font-bold text-muted-foreground">{type.label}</p>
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
                          <p className="text-[10px]"><span className="text-muted-foreground">Rep:</span> {acc.reportedDate.value || '-'}</p>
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
                        <p className="text-[9px] text-muted-foreground">{acc.interestRate.value ? `${acc.interestRate.value}%` : 'No Rate'}</p>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant={acc.accountStatus.value.toLowerCase().includes('active') ? 'outline' : 'secondary'} className="text-[9px] px-2 py-0">
                          {acc.accountStatus.value}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1 max-w-[120px]">
                          {acc.dpdHistory.slice(0, 6).map((d, i) => (
                            <div key={i} className={cn(
                              "text-[8px] px-1 rounded flex flex-col items-center min-w-[24px]",
                              d.dpd === '000' || d.dpd === 'STD' ? "bg-green-500/10 text-green-500" : "bg-destructive/10 text-destructive"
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
                  {report.enquiries.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                        No enquiry table data found.
                      </TableCell>
                    </TableRow>
                  )}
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
                       <span className="text-sm font-bold">{Math.floor(report.analysis.vintage / 12)}Y {report.analysis.vintage % 12}M</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                       <span className="text-xs text-muted-foreground uppercase font-bold">Total Sanctioned</span>
                       <span className="text-sm font-bold">₹{report.analysis.totalSanctioned.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                       <span className="text-xs text-muted-foreground uppercase font-bold">Total Outstanding</span>
                       <span className="text-sm font-bold">₹{report.analysis.totalOutstanding.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between items-center py-2 border-b">
                       <span className="text-xs text-muted-foreground uppercase font-bold">Unsecured Exp.</span>
                       <span className="text-sm font-bold text-orange-500">₹{report.analysis.unsecuredExposure.toLocaleString()}</span>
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
                      <span className="text-xs font-bold uppercase tracking-wider">DPD Last 12M</span>
                      <Badge variant={report.analysis.dpdLast12Months === 0 ? 'outline' : 'destructive'} className="text-[10px]">
                        {report.analysis.dpdLast12Months} DPD
                      </Badge>
                    </div>
                    {[
                       { label: "Enquiry Velocity", value: report.analysis.enquiryRisk },
                       { label: "Settlement Risk", value: report.analysis.settlementRisk },
                    ].map((risk, i) => (
                       <div key={i} className="flex justify-between items-center p-3 rounded-lg bg-muted/20">
                          <span className="text-xs font-bold uppercase tracking-wider">{risk.label}</span>
                          <Badge variant={risk.value === 'Low' ? 'outline' : 'destructive'} className={cn(
                             "text-[10px]",
                             risk.value === 'Low' ? "border-green-500 text-green-500" : ""
                          )}>
                             {risk.value} Risk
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
            <div className="bg-muted/50 p-6 rounded-lg font-mono text-[10px] whitespace-pre-wrap leading-relaxed max-h-[500px] overflow-auto border border-border">
              {report.rawText || "No text could be extracted."}
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
