import type { RuleResult } from '@linkguard/core';

export function EvidenceCards({ rules }: { rules: RuleResult[] }) {
  const triggered = rules.filter((rule) => rule.triggered);
  return (
    <section>
      <h3 className="mb-3 text-xs font-semibold text-slate-200">Rule Breakdown <span className="ml-1 font-normal text-slate-500">({triggered.length} triggered)</span></h3>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {rules.map((rule, index) => <article key={`${index}-${rule.name}`} className={`min-w-0 rounded-xl border p-3 ${rule.triggered ? 'theme-rule-triggered' : 'theme-rule-clean'}`}>
          <div className="flex items-start gap-2">
            <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${rule.triggered ? 'bg-orange-400' : 'bg-emerald-400'}`} />
            <p className="min-w-0 flex-1 text-[11px] font-semibold leading-4 text-slate-800 dark:text-slate-200">{rule.name}</p>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9px] font-bold ${rule.triggered ? 'bg-orange-100 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300'}`}>{rule.triggered ? `+${rule.weight} pts` : 'Clean'}</span>
          </div>
          <p className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-slate-500">{rule.triggered ? rule.detail : 'No evidence detected'}</p>
        </article>)}
      </div>
    </section>
  );
}
