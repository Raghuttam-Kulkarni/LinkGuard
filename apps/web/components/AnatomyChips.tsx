'use client';

import type { UrlAnatomy } from '@/lib/url';

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {label}
      </span>
      <span className="rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs font-mono text-slate-700 dark:text-slate-300 shadow-sm">
        {value}
      </span>
    </div>
  );
}

export function AnatomyChips({ anatomy }: { anatomy: UrlAnatomy }) {
  const queryKept =
    anatomy.queryKept.map(([key, value]) => `${key}=${value}`).join('&') ||
    '—';
  const queryStripped =
    anatomy.queryStripped.map(([key, value]) => `${key}=${value}`).join('&') ||
    '—';

  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Chip label="Scheme" value={anatomy.scheme || '—'} />
      <Chip label="Userinfo" value={anatomy.userinfo ?? '—'} />
      <Chip label="Subdomains" value={anatomy.subdomains.join(', ') || '—'} />
      <Chip label="Registrable domain" value={anatomy.registrableDomain || '—'} />
      <Chip label="Port" value={anatomy.port || '—'} />
      <Chip label="Path" value={anatomy.pathSegments.join('/') || '—'} />
      <Chip label="Query (kept)" value={queryKept} />
      <Chip label="Query (stripped)" value={queryStripped} />
      <Chip label="Fragment" value={anatomy.fragment ?? '—'} />
    </section>
  );
}
