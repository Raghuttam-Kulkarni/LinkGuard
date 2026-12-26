'use client';

import type { UrlAnatomy } from '@/lib/url';

function Field({ label, value, flagged = false }: { label: string; value: string; flagged?: boolean }) {
  return <div className="min-w-0"><div className="flex items-center gap-2"><span className="text-[10px] text-slate-500">{label}</span>{flagged && <span className="rounded-full bg-red-500/10 px-1.5 py-0.5 text-[8px] font-semibold text-red-300">Flagged</span>}</div><p className="mt-1 break-all font-mono text-[11px] text-slate-200">{value || '—'}</p></div>;
}

export function AnatomyChips({ anatomy, flagged = false }: { anatomy: UrlAnatomy; flagged?: boolean }) {
  const queryKept = anatomy.queryKept.map(([key, value]) => value ? `${key}=${value}` : key).join('&') || '—';
  const queryStripped = anatomy.queryStripped.map(([key, value]) => value ? `${key}=${value}` : key).join('&') || '—';
  return <section><h3 className="mb-3 text-xs font-semibold text-slate-200">URL Structural Breakdown</h3><div className="grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-3"><Field label="Scheme" value={anatomy.scheme} /><Field label="Userinfo" value={anatomy.userinfo ?? ''} flagged={flagged} /><Field label="Domain / Registrable Domain" value={anatomy.registrableDomain ?? ''} /><Field label="Subdomains" value={anatomy.subdomains.join('.') || '—'} /><Field label="Port" value={anatomy.port ?? ''} /><Field label="Path" value={`/${anatomy.pathSegments.join('/')}`} /><Field label="Query (Kept)" value={queryKept} /><Field label="Query (Stripped)" value={queryStripped} /><Field label="Fragment" value={anatomy.fragment ?? ''} /></div></section>;
}
