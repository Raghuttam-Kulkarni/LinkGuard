'use client';

import { useCallback, useState } from 'react';

export interface SampleLink { label: string; value: string }

export function UrlInput({ onScan, onPasteQr, samples }: { onScan: (value: string) => void; onPasteQr: () => Promise<string>; samples: readonly SampleLink[] }) {
  const [value, setValue] = useState('');
  const [activeSample, setActiveSample] = useState<string | null>(null);
  const [clipboardStatus, setClipboardStatus] = useState('');
  const handleScan = useCallback(() => { const trimmed = value.trim(); if (trimmed) onScan(trimmed); }, [value, onScan]);
  const pasteUrl = async () => {
    try {
      if (!navigator.clipboard?.readText) throw new Error('Clipboard text access is unavailable.');
      const text = await navigator.clipboard.readText();
      if (!text.trim()) { setClipboardStatus('Clipboard has no text to inspect.'); return; }
      setValue(text.trim()); setActiveSample(null); setClipboardStatus('URL pasted locally and ready to inspect.');
    } catch {
      setClipboardStatus('Clipboard access was denied or unavailable.');
    }
  };
  const pasteQr = async () => setClipboardStatus(await onPasteQr());
  return (
    <section id="command-center" className="theme-card print-hidden scroll-mt-28 rounded-2xl border p-4 shadow-sm shadow-black/10 sm:p-5">
      <h2 className="mb-3 text-sm font-semibold text-slate-100">Input Command Center</h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor="url-input" className="sr-only">URL or defanged text</label>
        <span className="hidden pl-1 text-lg text-slate-500 sm:block" aria-hidden="true">↗</span>
        <textarea id="url-input" value={value} onChange={(e) => { setValue(e.target.value); setActiveSample(null); }} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleScan(); } }} rows={1} className="theme-input min-h-11 flex-1 resize-y rounded-lg border px-3 py-3 font-mono text-xs outline-none placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" placeholder="Paste suspicious or defanged URL (e.g., hxxps://accounts.google.com@example[.]com/login?utm_source=test)" spellCheck={false} autoComplete="off" />
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={handleScan} disabled={!value.trim()} className="rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-900/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">Inspect Link</button>
          <button type="button" onClick={() => { setValue(''); setActiveSample(null); }} className="theme-button theme-hover rounded-lg border px-3 py-2.5 text-xs font-semibold transition">Clear</button>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => void pasteUrl()} className="theme-button theme-hover rounded-lg border px-3 py-2 text-[11px] font-semibold transition">Paste URL from Clipboard</button>
        <button type="button" onClick={() => void pasteQr()} className="theme-button theme-hover rounded-lg border px-3 py-2 text-[11px] font-semibold transition">Paste QR from Clipboard</button>
        <span role="status" aria-live="polite" className="text-[10px] text-slate-500">{clipboardStatus}</span>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[var(--border)] pt-3">
        <span className="mr-1 text-[10px] font-medium text-slate-500">Try a Sample:</span>
        {samples.map((sample) => <button type="button" key={sample.label} aria-pressed={activeSample === sample.label} onClick={() => { setValue(sample.value); setActiveSample(sample.label); }} className={`theme-pill rounded-full border px-2.5 py-1 text-[10px] font-medium transition focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${activeSample === sample.label ? 'border-blue-500 bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-200' : 'hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-700 dark:hover:text-blue-200'}`}>{sample.label}</button>)}
      </div>
    </section>
  );
}
