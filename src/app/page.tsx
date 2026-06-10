"use client";

import React, { useState } from 'react';
import Uploader from '@/components/analyzer/Uploader';
import Dashboard from '@/components/analyzer/Dashboard';
import { ExtractedReport } from '@/lib/types/report';
import { Shield, Github } from 'lucide-react';

export default function Home() {
  const [report, setReport] = useState<ExtractedReport | null>(null);

  return (
    <main className="min-h-screen bg-background text-foreground transition-colors duration-500">
      {/* Background Decor */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none opacity-40">
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-primary/10 rounded-full blur-[120px]" />
        <div className="absolute top-1/2 -right-24 w-80 h-80 bg-accent/10 rounded-full blur-[100px]" />
      </div>

      {/* Nav */}
      <nav className="relative z-10 border-b border-border bg-background/50 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 cursor-pointer" onClick={() => setReport(null)}>
            <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground">
              <Shield className="w-5 h-5" />
            </div>
            <span className="font-headline font-bold text-xl tracking-tight">Vigil Credit</span>
          </div>
          <div className="flex items-center gap-6">
            <span className="hidden md:flex items-center gap-1.5 text-xs text-green-500 bg-green-500/10 px-3 py-1 rounded-full font-medium border border-green-500/20">
              <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              Offline Processing Active
            </span>
            <a href="https://github.com" target="_blank" className="text-muted-foreground hover:text-foreground transition-colors">
              <Github className="w-5 h-5" />
            </a>
          </div>
        </div>
      </nav>

      {/* Content Area */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 py-12">
        {!report ? (
          <Uploader onReportExtracted={setReport} />
        ) : (
          <Dashboard report={report} onReset={() => setReport(null)} />
        )}
      </div>

      {/* Footer */}
      {!report && (
        <footer className="relative z-10 py-12 border-t border-border mt-12">
          <div className="max-w-7xl mx-auto px-6 text-center">
            <p className="text-sm text-muted-foreground max-w-lg mx-auto leading-relaxed">
              Vigil Credit is an open-source tool built for secure financial data extraction. 
              No files are ever uploaded. All processing happens via WebAssembly and local worker threads.
            </p>
            <div className="flex justify-center gap-8 mt-6">
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Rule-based Extraction</span>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">WASM PDF Engine</span>
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">Local Tesseract OCR</span>
            </div>
          </div>
        </footer>
      )}
    </main>
  );
}
