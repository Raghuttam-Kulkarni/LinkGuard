'use client';

import { useCallback, useState } from 'react';

import { copyToClipboard } from '@/lib/copy';

function Column({
  title,
  value,
  label,
}: {
  title: string;
  value: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    if (!value) return;
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [value]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          {title}
        </span>
        <button
          onClick={handleCopy}
          disabled={!value}
          className="ml-auto flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none transition-colors"
          aria-label={`Copy ${label}`}
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>
      <div className="flex-1 min-w-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/60 dark:bg-slate-800/60 p-3 overflow-hidden">
        <p className="text-sm font-mono text-slate-700 dark:text-slate-300 break-all whitespace-pre-wrap">
          {value || '—'}
        </p>
      </div>
    </div>
  );
}

export function UrlComparison({
  original,
  cleaned,
  defanged,
}: {
  original: string;
  cleaned: string;
  defanged: string;
}) {
  return (
    <section>
      <h2 className="text-sm font-semibold text-slate-900 mb-3">
        Side-by-side comparison
      </h2>
      <div className="grid gap-3 md:grid-cols-3">
        <Column title="Original input" value={original} label="original input" />
        <Column
          title="Unwrapped / cleaned"
          value={cleaned}
          label="cleaned URL"
        />
        <Column
          title="Defanged (safe to share)"
          value={defanged}
          label="defanged URL"
        />
      </div>
    </section>
  );
}
