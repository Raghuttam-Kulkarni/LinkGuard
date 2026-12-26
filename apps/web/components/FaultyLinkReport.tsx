'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScanResult } from '@linkguard/core';
import { copyToClipboard } from '@/lib/copy';

interface SanitizedReport {
  finalHost: string;
  riskScore: number;
  triggeredRules: string[];
}

export function FaultyLinkReport({ result }: { result: ScanResult | null }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const dialogRef = useRef<HTMLElement | null>(null);
  const triggeredRules = result?.rules.filter((rule) => rule.triggered) ?? [];
  const enabled = triggeredRules.length > 0;
  const payload = useMemo<SanitizedReport | null>(() => result ? ({
    // Use only the parsed final hostname. Never include URL authority, path, query, or fragment.
    finalHost: result.parsed.host,
    riskScore: result.score,
    triggeredRules: result.rules.filter((rule) => rule.triggered).map((rule) => rule.name),
  }) : null, [result]);
  const serialized = payload ? JSON.stringify(payload, null, 2) : '';

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLElement>('[data-dialog-initial]')?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), [tabindex]:not([tabindex="-1"])'));
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open]);

  const copyReport = async () => {
    const success = await copyToClipboard(serialized);
    if (!success) return;
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const downloadReport = () => {
    if (!serialized) return;
    const blob = new Blob([serialized], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'linkguard-sanitized-report.json';
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <>
    <button
      type="button"
      disabled={!enabled}
      title={enabled ? 'Create a sanitized report locally' : 'Enabled only when risk signals are detected'}
      onClick={() => { if (enabled) setOpen(true); }}
      className="theme-button theme-hover rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50"
    >Report Faulty Link</button>

    {open && payload && <div className="print-hidden fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="fault-report-title" className="report-dialog theme-card w-full max-w-lg rounded-2xl border p-5 shadow-2xl shadow-black/30 focus:outline-none">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="fault-report-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">Report Faulty Link</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">Review this sanitized summary. Nothing is sent or saved by LinkGuard.</p>
          </div>
          <button type="button" data-dialog-initial onClick={() => setOpen(false)} aria-label="Close report dialog" className="theme-button rounded-md border px-2 py-1 text-sm focus-visible:ring-2 focus-visible:ring-blue-500">×</button>
        </div>

        <h3 className="mb-2 mt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500">Sanitized Payload Preview</h3>
        <pre className="theme-input max-h-52 overflow-auto rounded-lg border p-3 font-mono text-[11px] leading-relaxed">{serialized}</pre>
        <p className="mt-2 text-[10px] text-slate-500">Userinfo, credentials, paths, query parameters, and fragments are excluded.</p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={() => void copyReport()} className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-500 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">{copied ? '✓ Copied!' : 'Copy Sanitized Report'}<span className="sr-only" role="status" aria-live="polite">{copied ? 'Sanitized report copied to clipboard.' : ''}</span></button>
          <button type="button" onClick={downloadReport} className="theme-button theme-hover rounded-lg border px-3 py-2 text-xs font-semibold transition">Download JSON</button>
          <button type="button" onClick={() => setOpen(false)} className="theme-button theme-hover ml-auto rounded-lg border px-3 py-2 text-xs font-semibold transition">Cancel</button>
        </div>

        <div className="mt-4 border-t border-[var(--border)] pt-3">
          <p className="text-[10px] font-semibold text-slate-600 dark:text-slate-400">External reporting links</p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-xs">
            <a href="https://www.google.com/safebrowsing/report_phish/" target="_blank" rel="noreferrer" className="text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-500 dark:text-blue-300">Google Safe Browsing</a>
            <a href="https://www.cert-in.org.in/s2cMainServlet?pageid=CONTACTUS" target="_blank" rel="noreferrer" className="text-blue-700 underline decoration-blue-300 underline-offset-2 hover:text-blue-500 dark:text-blue-300">CERT-In</a>
          </div>
          <p className="mt-2 text-[10px] text-slate-500">Opens external site — leaves LinkGuard. No report data is attached automatically.</p>
        </div>
      </section>
    </div>}
  </>;
}
