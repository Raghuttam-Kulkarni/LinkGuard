'use client';

import type { Severity } from '@linkguard/core';

const VARIANTS: Record<
  Severity,
  { bg: string; border: string; text: string; dot: string }
> = {
  Safe: {
    bg: 'bg-green-50',
    border: 'border-green-200',
    text: 'text-green-700',
    dot: 'bg-green-400',
  },
  Low: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    text: 'text-blue-700',
    dot: 'bg-blue-400',
  },
  Medium: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    text: 'text-amber-700',
    dot: 'bg-amber-400',
  },
  High: {
    bg: 'bg-orange-50',
    border: 'border-orange-200',
    text: 'text-orange-700',
    dot: 'bg-orange-400',
  },
  Critical: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    text: 'text-red-700',
    dot: 'bg-red-400',
  },
};

export function RiskBadge({
  score,
  severity,
}: {
  score: number;
  severity: Severity;
}) {
  const variant = VARIANTS[severity];
  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm">
      <span
        className={`inline-flex h-2.5 w-2.5 rounded-full ${variant.dot}`}
        aria-hidden="true"
      />
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          Risk score
        </p>
        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {score} / 100
        </p>
      </div>
      <span
        className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${variant.border} ${variant.text}`}
      >
        {severity}
      </span>
    </div>
  );
}
