
"use client";

import React, { useState, useMemo } from 'react';
import { ExtractedReport } from '@/lib/types/report';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, User, Landmark, History, AlertCircle, FileText, Download, Code, PieChart, Info, IndianRupee } from 'lucide-react';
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
      {confidence}% Conf.
    </span>
  );

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-headline font-bold text-foreground">Bureau Analysis Engine</h1>
          <p className="text-muted-foreground flex items-center gap-2 mt-1">
            <Shield className="w-4 h-4 text-accent" />
            Extracted from {report.bureau} Report • {new Date(report.timestamp).toLocaleString()}
          </p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <button 
            onClick={onReset}
            className="flex-1 md:flex-none px-4 py-2 rounded-lg border border-border bg-card text-foreground hover:bg-muted transition-colors text-sm font-medium"
          >
            New Upload
          </button>
          <button 
            onClick={downloadJson}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            Download Data
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Credit Score Card */}
        <Card className="bento-card border-primary/20 bg-gradient-to-br from-card to-primary/5 flex flex-col justify-center items-center py-8">
          <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-4">Bureau Score</p>
          <div className="text-6xl font-headline font-bold text-primary">{report.summary.score.value || 'N/A'}</div>
          <Badge variant="outline" className="mt-4 border-primary/30 text-primary">
            {report.summary.score.value ? (report.summary.score.value > 750 ? 'Excellent' : 'Average') : 'Not Found'}
          </Badge>
        </Card>

        {/* Total Obligations Card */}
        <Card className="bento-card flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Total EMI</p>
            <IndianRupee className="w-4 h-4 text-accent" />
          </div>
          <div className="mt-4">
            <div className="text-3xl font-headline font-bold">₹{report.analysis.totalEmi.toLocaleString()}</div>
            <p className="text-[10px] text-muted-foreground mt-1">Sum of all Open/Active account EMIs</p>
          </div>
        </Card>

        {/* Account Distribution Card */}
        <Card className="bento-card flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Accounts</p>
            <PieChart className="w-4 h-4 text-muted-foreground" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <div>
              <p className="text-xl font-bold text-green-500">{report.summary.activeAccounts.value}</p>
              <p className="text-[9px] uppercase font-bold text-muted-foreground">Active</p>
            </div>
            <div>
              <p className="text-xl font-bold text-muted-foreground">{report.summary.closedAccounts.value}</p>
              <p className="text-[9px] uppercase font-bold text-muted-foreground">Closed</p>
            </div>
          </div>
        </Card>

        {/* Enquiries Card */}
        <Card className="bento-card flex flex-col justify-between">
          <div className="flex justify-between items-start">
            <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Enquiries</p>
            <History className="w-4 h-4 text-yellow-500" />
          </div>
          <div className="mt-4">
            <div className="text-3xl font-headline font-bold">{report.enquiries.length}</div>
            <p className="text-[10px] text-muted-foreground mt-1">Total recorded hard enquiries</p>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* FOIR Calculator Section */}
        <Card className="md:col-span-1 bento-card space-y-6">
          <div className="space-y-2">
            <h3 className="font-headline font-bold flex items-center gap-2">
              <Landmark className="w-4 h-4 text-primary" />
              FOIR Calculation
            </h3>
            <p className="text-xs text-muted-foreground">Input monthly income to calculate Fixed Obligation to Income Ratio.</p>
          </div>
          
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="income" className="text-xs uppercase font-bold text-muted-foreground">Monthly Take-home (₹)</Label>
              <Input 
                id="income" 
                type="number" 
                placeholder="e.g. 50000" 
                value={income || ''} 
                onChange={(e) => setIncome(Number(e.target.value))}
                className="bg-muted/30 border-border"
              />
            </div>

            <div className="pt-4 border-t border-border">
              <div className="flex justify-between items-end mb-2">
                <span className="text-sm font-medium">Resulting FOIR</span>
                <span className={cn(
                  "text-xl font-bold font-headline",
                  foirValue > 50 ? "text-destructive" : foirValue > 40 ? "text-yellow-500" : "text-green-500"
                )}>
                  {foirValue.toFixed(1)}%
                </span>
              </div>
              <Progress value={foirValue} className="h-2" />
              <p className="text-[10px] text-muted-foreground mt-3 leading-relaxed">
                Standard CIBIL heuristic: A FOIR above 50% often indicates over-leverage to lenders.
              </p>
            </div>
          </div>
        </Card>

        {/* Detailed Risk Profile */}
        <Card className="md:col-span-2 bento-card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-headline font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-accent" />
              Negative Findings & Flags
            </h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <div className="flex justify-between items-center p-3 rounded-lg bg-muted/20 border border-border">
                <span className="text-xs font-bold uppercase text-muted-foreground">Settled/Written-off</span>
                <Badge variant={report.analysis.settlementRisk === 'High' ? 'destructive' : 'outline'}>
                  {report.summary.settledAccounts.value + report.summary.writtenOffAccounts.value > 0 ? 'FOUND' : 'NONE'}
                </Badge>
              </div>
              <div className="flex justify-between items-center p-3 rounded-lg bg-muted/20 border border-border">
                <span className="text-xs font-bold uppercase text-muted-foreground">Payment Delays (DPD)</span>
                <Badge variant={report.analysis.dpdRisk === 'High' ? 'destructive' : 'outline'}>
                  {report.analysis.dpdRisk}
                </Badge>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <p className="text-[10px] uppercase font-bold text-muted-foreground">Total Outstanding</p>
                <p className="text-2xl font-headline font-bold">₹{report.analysis.totalOutstanding.toLocaleString()}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[10px] uppercase font-bold text-muted-foreground">Credit Utilization</p>
                <p className="text-2xl font-headline font-bold">{report.analysis.creditUtilization.toFixed(1)}%</p>
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Tabs defaultValue="loans" className="w-full">
        <TabsList className="bg-card border mb-6">
          <TabsTrigger value="loans">Loan Details ({report.accounts.length})</TabsTrigger>
          <TabsTrigger value="enquiries">Enquiries ({report.enquiries.length})</TabsTrigger>
          <TabsTrigger value="audit">Raw Audit</TabsTrigger>
        </TabsList>

        <TabsContent value="loans">
          <Card className="bento-card p-0 overflow-hidden">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead>Institution</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Outstanding</TableHead>
                    <TableHead>EMI</TableHead>
                    <TableHead>Conf.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.accounts.map((acc, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="font-medium text-xs max-w-[150px] truncate">{acc.institutionName.value}</TableCell>
                      <TableCell className="text-xs">{acc.loanType.value}</TableCell>
                      <TableCell>
                        <Badge variant={acc.accountStatus.value.toLowerCase().includes('active') ? 'outline' : 'secondary'} className="text-[10px]">
                          {acc.accountStatus.value}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs font-bold">₹{acc.currentBalance.value.toLocaleString()}</TableCell>
                      <TableCell className="text-xs font-bold text-accent">₹{acc.emi.value.toLocaleString()}</TableCell>
                      <TableCell><ConfidenceBadge confidence={acc.institutionName.confidence} /></TableCell>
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
                    <TableHead>Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.enquiries.map((enq, idx) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs font-medium">{enq.date.value}</TableCell>
                      <TableCell className="text-xs">{enq.institutionName.value}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{enq.purpose.value}</TableCell>
                      <TableCell className="text-xs font-bold">₹{enq.amount.value.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                  {report.enquiries.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="h-32 text-center text-muted-foreground">
                        No enquiry data found using bureau heuristics.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card className="bento-card">
            <div className="flex items-center gap-2 mb-4 text-xs font-bold text-muted-foreground uppercase tracking-widest">
              <Code className="w-4 h-4" /> Extracted Document Text Layer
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
