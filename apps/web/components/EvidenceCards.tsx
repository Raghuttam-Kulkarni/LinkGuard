'use client';

import type { RuleResult } from '@linkguard/core';

export function EvidenceCard({ item }: { item: RuleResult }) {
  const triggered = item.triggered;
  return (
    <div
      className={`rounded-lg border p-3 transition-colors ${
        triggered ? 'bg-red-900/20 border-red-700' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
      }`}
    >
      <div className="flex items-start gap-2">
        <span
          className={`mt-0.5 h-2 w-2 rounded-full shrink-0 ${
            triggered ? 'bg-red-500' : 'bg-slate-600 dark:bg-slate-500'
          }`}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{item.name}</p>
          {triggered && item.detail ? (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{item.detail}</p>
          ) : (
            <p className="mt-1 text-sm text-slate-400 dark:text-slate-500">No evidence detected.</p>
          )}
        </div>
        <span
          className={`ml-2 shrink-0 px-2 py-0.5 rounded text-xs font-semibold ${
            triggered
              ? 'bg-red-900/30 text-red-400 border border-red-700'
              : 'bg-slate-700 dark:bg-slate-700/50 text-slate-400 dark:text-slate-500 border border-slate-700 dark:border-slate-600'
          }`}
        >
          {triggered ? '+' + item.weight : '—'}
        </span>
      </div>
    </div>
  );
}

export function EvidenceCards({ rules }: { rules: RuleResult[] }) {
  const triggered = rules.filter((r) => r.triggered);
  const points = triggered.reduce((sum, r) => sum + r.weight, 0);
  return (
    <section>
      <h2 className="text-sm font-semibold text-slate-900 mb-3">
        Evidence breakdown
      </h2>
      <div className="grid gap-2">
        {rules.map((rule, i) => (
          <EvidenceCard key={String(i) + rule.name} item={rule} />
        ))}
      </div>
      {triggered.length > 0 && (
        <p className="mt-3 text-xs text-slate-500">
          {triggered.length} rule(s) fired — {points} points.
        </p>
      )}
    </section>
  );
}
