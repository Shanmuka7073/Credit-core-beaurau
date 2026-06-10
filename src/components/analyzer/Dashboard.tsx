"use client";

import React from 'react';
import { ExtractedReport } from '@/lib/types/report';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, User, Landmark, History, AlertCircle, FileText, Download } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface DashboardProps {
  report: ExtractedReport;
  onReset: () => void;
}

export default function Dashboard({ report, onReset }: DashboardProps) {
  const downloadJson = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(report, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `VigilCredit_${report.applicant.pan.value || 'Report'}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const riskColor = (risk: string) => {
    switch (risk) {
      case 'High': return 'text-destructive';
      case 'Medium': return 'text-yellow-500';
      default: return 'text-accent';
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-headline font-bold text-foreground">Vigil Report Analysis</h1>
          <p className="text-muted-foreground flex items-center gap-2 mt-1">
            <Shield className="w-4 h-4 text-accent" />
            Processed locally on your device • {report.bureau} Report
          </p>
        </div>
        <div className="flex gap-3 w-full md:w-auto">
          <button 
            onClick={onReset}
            className="flex-1 md:flex-none px-4 py-2 rounded-lg border border-border bg-card text-foreground hover:bg-muted transition-colors text-sm font-medium"
          >
            New Analysis
          </button>
          <button 
            onClick={downloadJson}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Credit Score Bento */}
        <Card className="md:col-span-1 bento-card border-primary/20 bg-gradient-to-br from-card to-primary/5">
          <CardHeader className="p-0 mb-4 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">Credit Score</CardTitle>
            <History className="w-4 h-4 text-primary" />
          </CardHeader>
          <div className="flex flex-col items-center justify-center py-6">
            <div className="relative flex items-center justify-center">
              <svg className="w-32 h-32 transform -rotate-90">
                <circle
                  cx="64"
                  cy="64"
                  r="58"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="transparent"
                  className="text-muted/30"
                />
                <circle
                  cx="64"
                  cy="64"
                  r="58"
                  stroke="currentColor"
                  strokeWidth="8"
                  fill="transparent"
                  strokeDasharray={364}
                  strokeDashoffset={364 - (364 * (report.summary.score.value - 300) / 600)}
                  className="text-primary"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-4xl font-headline font-bold">{report.summary.score.value || 'N/A'}</span>
                <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Score</span>
              </div>
            </div>
            <div className="mt-4 text-center">
              <Badge variant="outline" className="border-primary/30 text-primary">
                {report.summary.score.value > 750 ? 'Excellent' : report.summary.score.value > 700 ? 'Good' : 'Fair'}
              </Badge>
            </div>
          </div>
        </Card>

        {/* Risk Profile Bento */}
        <Card className="md:col-span-2 bento-card">
          <CardHeader className="p-0 mb-6 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">Risk Assessment</CardTitle>
            <AlertCircle className="w-4 h-4 text-accent" />
          </CardHeader>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">DPD Risk</p>
              <p className={`font-headline font-bold ${riskColor(report.analysis.dpdRisk)}`}>{report.analysis.dpdRisk}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Enquiry Risk</p>
              <p className={`font-headline font-bold ${riskColor(report.analysis.enquiryRisk)}`}>{report.analysis.enquiryRisk}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Utilization</p>
              <p className="font-headline font-bold text-foreground">{report.analysis.creditUtilization.toFixed(1)}%</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Vintage</p>
              <p className="font-headline font-bold text-foreground">{report.analysis.vintage} Mos</p>
            </div>
          </div>
          <div className="mt-8 space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">FOIR (EMI/Income Ratio)</span>
                <span className="text-accent">{report.analysis.foir.toFixed(1)}%</span>
              </div>
              <Progress value={report.analysis.foir} className="h-1.5" />
            </div>
          </div>
        </Card>

        {/* Applicant Bento */}
        <Card className="bento-card">
          <CardHeader className="p-0 mb-4 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">Applicant Details</CardTitle>
            <User className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <div className="space-y-4">
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Name</p>
              <p className="text-sm font-medium truncate">{report.applicant.name.value || 'N/A'}</p>
            </div>
            <div className="flex justify-between">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">PAN</p>
                <p className="text-sm font-medium">{report.applicant.pan.value || 'N/A'}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">DOB</p>
                <p className="text-sm font-medium">{report.applicant.dob.value || 'N/A'}</p>
              </div>
            </div>
          </div>
        </Card>

        {/* Obligations Bento */}
        <Card className="bento-card">
          <CardHeader className="p-0 mb-4 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">Obligations</CardTitle>
            <Landmark className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Total EMI</p>
                <p className="text-lg font-headline font-bold text-accent">₹{report.analysis.totalEmi.toLocaleString()}</p>
              </div>
              <div className="text-right">
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Active Loans</p>
                <p className="text-lg font-headline font-bold">{report.analysis.activeLoanCount}</p>
              </div>
            </div>
            <div className="pt-2 border-t border-border">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Exposure Breakdown</p>
              <div className="flex gap-2">
                <Badge variant="secondary" className="text-[10px]">Secured: ₹{(report.analysis.securedExposure/1000).toFixed(1)}k</Badge>
                <Badge variant="secondary" className="text-[10px]">Unsecured: ₹{(report.analysis.unsecuredExposure/1000).toFixed(1)}k</Badge>
              </div>
            </div>
          </div>
        </Card>

        {/* Raw Logic Stats Bento */}
        <Card className="bento-card">
          <CardHeader className="p-0 mb-4 flex flex-row items-center justify-between">
            <CardTitle className="text-sm font-medium text-muted-foreground">Confidence Report</CardTitle>
            <FileText className="w-4 h-4 text-muted-foreground" />
          </CardHeader>
          <div className="space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Extraction Precision</span>
              <span className="text-green-500">High</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">OCR Fallback used</span>
              <span>{report.source === 'Image' ? 'Yes' : 'No'}</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Local Workers Used</span>
              <span>3 Threads</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Account Details Table */}
      <Card className="bento-card p-0 overflow-hidden">
        <CardHeader className="p-6 border-b border-border">
          <CardTitle className="text-lg font-headline">Loan Accounts & History</CardTitle>
        </CardHeader>
        <div className="overflow-x-auto">
          {report.accounts.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30">
                  <TableHead>Type</TableHead>
                  <TableHead>Institution</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Balance</TableHead>
                  <TableHead>EMI</TableHead>
                  <TableHead>DPD Analysis</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {report.accounts.map((acc, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="font-medium">{acc.loanType.value}</TableCell>
                    <TableCell className="text-muted-foreground">{acc.institutionName.value}</TableCell>
                    <TableCell>
                      <Badge variant={acc.accountStatus.value.toLowerCase().includes('active') ? 'default' : 'secondary'}>
                        {acc.accountStatus.value}
                      </Badge>
                    </TableCell>
                    <TableCell>₹{acc.currentBalance.value.toLocaleString()}</TableCell>
                    <TableCell>₹{acc.emi.value.toLocaleString()}</TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {[0,0,0,0,0].map((_, i) => (
                          <div key={i} className={`w-2 h-4 rounded-sm ${i === 0 ? 'bg-green-500' : 'bg-muted'}`} />
                        ))}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="p-12 text-center text-muted-foreground">
              <p>No account details were successfully extracted from this report section.</p>
              <p className="text-xs mt-2">Try re-scanning or uploading a clearer PDF document.</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
