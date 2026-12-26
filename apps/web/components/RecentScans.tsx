'use client';

import { useCallback, useEffect, useState } from 'react';
import type { HistoryEntry } from '@/lib/history';
import { clearHistory, loadHistory } from '@/lib/history';

const PILL: Record<HistoryEntry['severity'], string> = {
  Safe: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300',
  Low: 'bg-blue-100 text-blue-800 dark:bg-blue-500/10 dark:text-blue-300',
  Medium: 'bg-amber-100 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300',
  High: 'bg-orange-100 text-orange-800 dark:bg-orange-500/10 dark:text-orange-300',
  Critical: 'bg-red-100 text-red-800 dark:bg-red-500/10 dark:text-red-300',
};

export function RecentScans({ onReload }: { onReload: (input: string) => void }) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const update = () => setHistory(loadHistory());
    update();
    window.addEventListener('linkguard:history-updated', update);
    return () => window.removeEventListener('linkguard:history-updated', update);
  }, []);
  const clear = useCallback(() => { clearHistory(); setHistory([]); }, []);
  return <section className="theme-card overflow-hidden rounded-2xl border">
    <div className="flex items-center gap-2 px-4 py-3">
      <button onClick={() => setOpen((value) => !value)} aria-expanded={open} aria-controls="recent-scans-list" className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-semibold text-slate-800 dark:text-slate-200"><span className="text-blue-600 dark:text-blue-300">◷</span>Recent Scans (Local History)<span className="theme-button rounded-full border px-1.5 py-0.5 text-[9px]">{history.length}</span><span className="ml-auto text-slate-500">{open ? '⌄' : '›'}</span></button>
      {history.length > 0 && <button onClick={clear} className="text-[10px] font-medium text-slate-500 transition hover:text-red-700 dark:hover:text-red-300">Clear History</button>}
    </div>
    {open && <div id="recent-scans-list" className="border-t border-[var(--border)] px-3 py-2">
      {history.length === 0 ? <p className="py-4 text-center text-[11px] text-slate-500">No local scans yet.</p> : <ul className="space-y-1.5">{history.map((entry) => <li key={entry.id}><button onClick={() => onReload(entry.input)} className="theme-hover flex w-full items-center gap-2 rounded-lg p-2 text-left transition"><span className="min-w-0 flex-1 truncate font-mono text-[10px] text-slate-600 dark:text-slate-400">{entry.refanged}</span><span className={`shrink-0 rounded-full px-2 py-1 text-[9px] font-semibold ${PILL[entry.severity]}`}>{entry.severity}</span></button></li>)}</ul>}
    </div>}
  </section>;
}
