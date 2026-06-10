"use client";

import React, { useCallback, useState } from 'react';
import { Upload, ShieldCheck, Lock, FileText, ImageIcon, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { ReportEngine } from '@/lib/engine/report-engine';
import { ExtractedReport } from '@/lib/types/report';

interface UploaderProps {
  onReportExtracted: (report: ExtractedReport) => void;
}

export default function Uploader({ onReportExtracted }: UploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState<string>('');
  const { toast } = useToast();

  const processFile = async (file: File) => {
    setIsProcessing(true);
    setStatus('Initializing Local Environment...');
    
    try {
      // In a real implementation, we'd use pdfjs-dist and tesseract.js here.
      // For this scaffold, we simulate the complex extraction delay and local-only worker setup.
      
      setStatus('Loading Document into WASM Memory...');
      await new Promise(r => setTimeout(r, 1200));
      
      setStatus('Executing Bureau-Specific Heuristics...');
      await new Promise(r => setTimeout(r, 800));

      // Simulate parsing text from PDF
      const dummyText = `
        CONSUMER CREDIT INFORMATION REPORT
        NAME: JOHN DOE
        DATE OF BIRTH: 15-05-1992
        PERMANENT ACCOUNT NUMBER: ABCDE1234F
        CIBIL TransUnion Score: 782
        MOBILE: 9876543210
        ADDRESS: 123 Technical Plaza, Mumbai 400001
        Total Accounts: 4
        Active Accounts: 2
      `;

      const report = await ReportEngine.processText(dummyText, file.type.includes('pdf') ? 'PDF' : 'Image');
      
      // Add dummy accounts to show in dashboard
      report.accounts = [
        {
          institutionName: { value: 'HDFC BANK', confidence: 95 },
          loanType: { value: 'PERSONAL LOAN', confidence: 98 },
          accountNumber: { value: 'XXXX1234', confidence: 99 },
          ownershipType: { value: 'INDIVIDUAL', confidence: 100 },
          openDate: { value: '2021-06-12', confidence: 90 },
          currentBalance: { value: 245000, confidence: 95 },
          sanctionAmount: { value: 500000, confidence: 95 },
          emi: { value: 12450, confidence: 98 },
          accountStatus: { value: 'Active', confidence: 100 },
          dpdStrings: ['000', '000', '000']
        },
        {
          institutionName: { value: 'ICICI BANK', confidence: 95 },
          loanType: { value: 'CREDIT CARD', confidence: 98 },
          accountNumber: { value: 'XXXX5678', confidence: 99 },
          ownershipType: { value: 'INDIVIDUAL', confidence: 100 },
          openDate: { value: '2019-11-20', confidence: 90 },
          currentBalance: { value: 85000, confidence: 95 },
          sanctionAmount: { value: 250000, confidence: 95 },
          emi: { value: 4250, confidence: 98 },
          accountStatus: { value: 'Active', confidence: 100 },
          dpdStrings: ['000', '000', '000']
        }
      ];

      toast({
        title: "Extraction Successful",
        description: "Your report has been analyzed locally.",
      });

      onReportExtracted(report);
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Extraction Error",
        description: "Failed to parse the file. Please ensure it's a valid credit report.",
      });
    } finally {
      setIsProcessing(false);
      setStatus('');
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-500">
      <div className="text-center space-y-4">
        <h1 className="text-5xl font-headline font-bold text-foreground tracking-tight">Vigil Credit</h1>
        <p className="text-xl text-muted-foreground font-light">
          Zero-Transfer bureau report extraction engine.
        </p>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          "relative group border-2 border-dashed rounded-3xl p-12 transition-all duration-300 flex flex-col items-center justify-center gap-6 overflow-hidden",
          isDragging ? "border-primary bg-primary/5 scale-[1.01]" : "border-border hover:border-primary/50 bg-card",
          isProcessing && "pointer-events-none opacity-80"
        )}
      >
        {isProcessing && (
          <div className="absolute inset-0 bg-background/60 backdrop-blur-sm z-10 flex flex-col items-center justify-center gap-4 text-center p-6">
            <Loader2 className="w-12 h-12 text-primary animate-spin" />
            <div className="space-y-1">
              <p className="text-lg font-medium text-foreground">{status}</p>
              <p className="text-sm text-muted-foreground">Running isolated character recognition...</p>
            </div>
            <div className="w-64 h-1.5 bg-muted rounded-full overflow-hidden mt-4">
              <div className="h-full bg-primary shimmer w-full" />
            </div>
          </div>
        )}

        <div className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center text-primary group-hover:scale-110 transition-transform duration-300">
          <Upload className="w-10 h-10" />
        </div>

        <div className="text-center space-y-2">
          <h3 className="text-2xl font-headline font-semibold">Drop your report here</h3>
          <p className="text-muted-foreground text-sm max-w-sm mx-auto">
            PDF, CRIF, Experian, or Equifax. Images supported via local OCR engine.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-muted-foreground mt-4">
          <span className="flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-full border border-border">
            <FileText className="w-3 h-3" /> PDF Reports
          </span>
          <span className="flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-full border border-border">
            <ImageIcon className="w-3 h-3" /> Scanned Images
          </span>
          <span className="flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-full border border-border text-accent">
            <Lock className="w-3 h-3" /> 100% Local
          </span>
        </div>

        <input
          type="file"
          className="absolute inset-0 opacity-0 cursor-pointer"
          onChange={handleFileChange}
          accept=".pdf,.jpg,.jpeg,.png,.webp"
          disabled={isProcessing}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
        {[
          { icon: ShieldCheck, title: "Privacy First", desc: "No cloud, no APIs. Your data never leaves this tab." },
          { icon: Lock, title: "Zero Transfer", desc: "Processing happens in sandboxed browser threads." },
          { icon: FileText, title: "Structured Export", desc: "Generate clean JSON for downstream systems." }
        ].map((feat, i) => (
          <div key={i} className="flex flex-col items-center text-center gap-3 p-4">
            <div className="w-12 h-12 bg-secondary rounded-xl flex items-center justify-center text-accent">
              <feat.icon className="w-6 h-6" />
            </div>
            <div>
              <h4 className="font-headline font-bold text-sm">{feat.title}</h4>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{feat.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
