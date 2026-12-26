'use client';

import { useCallback, useEffect, useState } from 'react';

import type { HistoryEntry } from '@/lib/history';
import {
  clearHistory,
  loadHistory,
  saveHistoryEntry,
} from '@/lib/history';

/** Shorten a defanged URL for display, keeping start + end visible. */
function shortenDefanged(url: string, maxLen = 60): string {
  if (url.length <= maxLen) return url;
  const half = Math.floor((maxLen - 1) / 2);
  return `${url.slice(0, half)}\u2026${url.slice(-half)}`;
}

function formatTimestamp(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * LinkGuard Web — collapsible local-only inspection history.
 *
 * Everything is stored in localStorage and never uploaded. Clicking "Reload"
 * re-runs the stored (defanged-safe) input through the local scanner.
 */
export function RecentScans({
  onReload,
}: {
  onReload: (input: string) => void;
}) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setHistory(loadHistory());
  }, []);

  const handleReload = useCallback(
    (entry: HistoryEntry) => {
      onReload(entry.input);
    },
    [onReload],
  );

  const handleClear = useCallback(() => {
    clearHistory();
    setHistory([]);
  }, []);

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
          aria-expanded={open}
          aria-controls="recent-scans-list"
        >
          {open ? '▾' : '▸'} Recent Scans (Local Only){history.length > 0 ? ` — ${history.length}` : ''}
        </button>
        {history.length > 0 && (
          <button
            onClick={handleClear}
            className="text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 underline underline-offset-4 transition-colors"
            title="Clear all local scan history from this browser"
          >
            Clear History
          </button>
        )}
      </div>

      {open && (
        <div id="recent-scans-list" className="space-y-3">
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-3">
              No local scan history yet. Every scan is saved in this browser
              only — nothing is uploaded.
            </p>
          ) : (
            <div className="grid gap-3">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors group"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className="text-xs font-mono text-slate-700 dark:text-slate-300 truncate"
                      title={entry.refanged}
                    >
                      {shortenDefanged(entry.refanged)}
                    </p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-500">
                        {formatTimestamp(entry.timestamp)}
                      </span>
                      <span
                        className={`text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${
                          entry.severity === 'Safe'
                            ? 'bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 border border-green-200 dark:border-green-700'
                            : entry.severity === 'Low'
                              ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-700'
                              : entry.severity === 'Medium'
                                ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-700'
                                : entry.severity === 'High'
                                  ? 'bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-700'
                                  : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-700'
                        }`}
                      >
                        {entry.score} / 100 · {entry.severity}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReload(entry);
                    }}
                    className="rounded-md border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
                    aria-label={`Reload scan for ${entry.refanged}`}
                  >
                    Reload
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
