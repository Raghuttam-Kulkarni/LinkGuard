'use client';

import { useCallback, useState } from 'react';

export interface SampleLink { label: string; value: string }

export function UrlInput({ onScan, samples }: { onScan: (value: string) => void; samples: readonly SampleLink[] }) {
  const [value, setValue] = useState('');
  const handleScan = useCallback(() => { const trimmed = value.trim(); if (trimmed) onScan(trimmed); }, [value, onScan]);
  return (
    <section className="mx-auto max-w-5xl rounded-2xl border border-[#1f293d] bg-[#111827] p-4 shadow-xl shadow-black/10 sm:p-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label htmlFor="url-input" className="sr-only">URL or defanged text</label>
        <span className="hidden pl-1 text-lg text-slate-500 sm:block" aria-hidden="true">↗</span>
        <textarea id="url-input" value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleScan(); } }} rows={1} className="min-h-11 flex-1 resize-y rounded-lg border border-[#2a3850] bg-[#0d1421] px-3 py-3 font-mono text-xs text-slate-100 outline-none placeholder:text-slate-500 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20" placeholder="Paste suspicious or defanged URL (e.g., hxxps://accounts.google.com@example[.]com/login?utm_source=test)" spellCheck={false} autoComplete="off" />
        <div className="flex shrink-0 gap-2">
          <button onClick={handleScan} disabled={!value.trim()} className="rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-xs font-bold text-white shadow-lg shadow-blue-900/20 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40">Scan Link</button>
          <button onClick={() => setValue('')} className="rounded-lg border border-[#34435a] bg-[#1b2638] px-3 py-2.5 text-xs font-semibold text-slate-300 transition hover:bg-[#25334a]">Clear</button>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#1f293d] pt-3">
        <span className="mr-1 text-[10px] font-medium text-slate-500">Try a Sample:</span>
        {samples.map((sample) => <button key={sample.label} onClick={() => setValue(sample.value)} className="rounded-full border border-[#29364b] bg-[#131b2c] px-2.5 py-1 text-[10px] font-medium text-slate-300 transition hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-200">{sample.label}</button>)}
      </div>
    </section>
  );
}
