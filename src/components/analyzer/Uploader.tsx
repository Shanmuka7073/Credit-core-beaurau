
"use client";

import React, { useCallback, useState } from 'react';
import { Upload, ShieldCheck, Lock, FileText, ImageIcon, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { ReportEngine } from '@/lib/engine/report-engine';
import { ExtractedReport } from '@/lib/types/report';
import * as pdfjs from 'pdfjs-dist';
import { createWorker } from 'tesseract.js';

// Configure PDF.js Worker
pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;

interface UploaderProps {
  onReportExtracted: (report: ExtractedReport) => void;
}

export default function Uploader({ onReportExtracted }: UploaderProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [status, setStatus] = useState<string>('');
  const { toast } = useToast();

  const extractTextFromPDF = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    
    for (let i = 1; i <= pdf.numPages; i++) {
      setStatus(`Processing PDF Page ${i}/${pdf.numPages}...`);
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items
        .map((item: any) => item.str)
        .join(' ');
      fullText += pageText + '\n';
    }
    return fullText;
  };

  const extractTextFromScannedPDF = async (file: File): Promise<string> => {
    setStatus('No text layer found. Converting PDF to Image for OCR...');
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
    
    let fullOcrText = '';
    const pagesToOcr = Math.min(pdf.numPages, 3); // OCR first 3 pages to prevent timeout

    for (let i = 1; i <= pagesToOcr; i++) {
      setStatus(`OCR: Rendering Page ${i}/${pagesToOcr}...`);
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 2.0 });
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      if (!context) continue;

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      await page.render({ canvasContext: context, viewport }).promise;

      const worker = await createWorker('eng');
      const { data: { text } } = await worker.recognize(canvas);
      await worker.terminate();
      fullOcrText += text + '\n';
    }
    
    return fullOcrText;
  };

  const extractTextFromImage = async (file: File): Promise<string> => {
    setStatus('Initializing OCR Engine...');
    const worker = await createWorker('eng');
    
    // Use URL.createObjectURL to ensure the image is readable by Tesseract
    const imageUrl = URL.createObjectURL(file);
    try {
      setStatus('Performing Optical Character Recognition...');
      const { data: { text } } = await worker.recognize(imageUrl);
      return text;
    } finally {
      URL.revokeObjectURL(imageUrl);
      await worker.terminate();
    }
  };

  const processFile = async (file: File) => {
    setIsProcessing(true);
    setStatus('Reading File bytes...');
    
    try {
      let extractedText = '';
      const isPDF = file.type === 'application/pdf';
      const isImage = file.type.startsWith('image/');

      if (isPDF) {
        extractedText = await extractTextFromPDF(file);
        // Fallback to OCR if PDF has no text layer (Scanned document)
        if (extractedText.trim().length < 100) {
          extractedText = await extractTextFromScannedPDF(file);
        }
      } else if (isImage) {
        extractedText = await extractTextFromImage(file);
      } else {
        throw new Error('Unsupported file format. Please upload PDF or Image.');
      }

      if (extractedText.trim().length < 50) {
        throw new Error('Insufficient text found in document. Please ensure the document is clear and readable.');
      }

      setStatus('Running Bureau Extraction Engine...');
      const report = await ReportEngine.processText(extractedText, isPDF ? 'PDF' : 'Image');

      if (!report.summary.score.value) {
        toast({
          variant: "destructive",
          title: "Incomplete Extraction",
          description: "Could not find a valid credit score in the document. Using raw data for audit.",
        });
      } else {
        toast({
          title: "Extraction Successful",
          description: `Analysis complete for ${report.applicant.name.value || 'Anonymous Applicant'}.`,
        });
      }

      onReportExtracted(report);
    } catch (err: any) {
      console.error('Extraction Error:', err);
      toast({
        variant: "destructive",
        title: "Extraction Error",
        description: err.message || "Failed to process document locally.",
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
          Local, privacy-first bureau report extraction engine.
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
              <p className="text-sm text-muted-foreground">Running isolated worker threads...</p>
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
          <h3 className="text-2xl font-headline font-semibold">Upload CIBIL Report</h3>
          <p className="text-muted-foreground text-sm max-w-sm mx-auto">
            Drop your PDF or Image here. All processing happens 100% locally in your browser.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-medium text-muted-foreground mt-4">
          <span className="flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-full border border-border">
            <FileText className="w-3 h-3" /> PDF Layer
          </span>
          <span className="flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-full border border-border">
            <ImageIcon className="w-3 h-3" /> Local OCR
          </span>
          <span className="flex items-center gap-1.5 bg-muted/50 px-3 py-1.5 rounded-full border border-border text-accent">
            <Lock className="w-3 h-3" /> 100% Private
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
          { icon: ShieldCheck, title: "Zero Data Leak", desc: "No files or data are ever uploaded to any server." },
          { icon: Lock, title: "WASM Execution", desc: "High-performance extraction runs in a secure sandbox." },
          { icon: FileText, title: "Deterministic", desc: "Rule-based parsing ensures no hallucinated results." }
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
