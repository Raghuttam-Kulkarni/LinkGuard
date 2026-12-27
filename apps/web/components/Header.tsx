'use client';

import { ThemeToggle } from '@/components/ThemeToggle';

export function Header({ dohEnabled, onDohToggle }: { dohEnabled: boolean; onDohToggle: (enabled: boolean) => void }) {
  return (
    <header className="theme-header print-hidden fixed inset-x-0 top-0 z-50 border-b backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-5 gap-y-2 px-4 py-2.5 sm:px-6 lg:px-8">
        <a href="#main" className="flex min-w-0 items-center gap-2.5" aria-label="LinkGuard home">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/25 bg-cyan-400/10 text-cyan-700 dark:text-cyan-300" aria-hidden="true"><svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path strokeLinecap="round" strokeLinejoin="round" d="M12 2.8 20 6v5.2c0 5.1-3.3 8.3-8 10-4.7-1.7-8-4.9-8-10V6l8-3.2Z"/><path strokeLinecap="round" strokeLinejoin="round" d="M8.3 12.1 10.8 14.5 16 9.4"/></svg></span>
          <span className="min-w-0">
            <span className="flex items-center gap-2"><strong className="text-base tracking-tight text-white">LinkGuard</strong><span className="hidden rounded-full border border-blue-400/20 bg-blue-500/10 px-2 py-0.5 text-[9px] font-bold tracking-wide text-blue-300 sm:inline-flex">LOCAL ENGINE</span></span>
            <span className="block text-[9px] text-slate-500 sm:hidden">v0.1.0 · Local-Only</span>
          </span>
        </a>
        <nav aria-label="Main navigation" className="order-3 flex w-full items-center justify-center gap-1 border-t border-[var(--border)] pt-1.5 text-[11px] sm:order-none sm:w-auto sm:border-0 sm:pt-0 sm:text-xs">
          <a href="#main" className="rounded-md px-2.5 py-1.5 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-500">Home</a>
          <a href="#command-center" className="rounded-md px-2.5 py-1.5 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-500">URL Inspector</a>
          <a href="#qr-scanner" className="rounded-md px-2.5 py-1.5 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-500">QR Scanner</a>
          <a href="#rule-breakdown" className="rounded-md px-2.5 py-1.5 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-500">Rules</a>
          <a href="https://github.com/Raghuttam-Kulkarni/LinkGuard#readme" target="_blank" rel="noreferrer" className="hidden rounded-md px-2.5 py-1.5 text-slate-500 transition hover:bg-blue-500/10 hover:text-blue-500 md:inline-flex">Docs</a>
        </nav>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2 sm:ml-0 sm:gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-100 px-2.5 py-1.5 text-[10px] font-semibold text-amber-800 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300"><span className="h-1.5 w-1.5 rounded-full bg-amber-500 dark:bg-amber-400" />Local-Only Mode: ON</span>
          <div className="group relative">
            <label className="flex cursor-pointer items-center gap-2 text-[10px] text-slate-300">
              <input type="checkbox" role="switch" checked={dohEnabled} onChange={(e) => onDohToggle(e.target.checked)} className="h-4 w-7 cursor-pointer accent-cyan-500" aria-label="Opt-In Live Lookups (Cloudflare DoH)" aria-describedby="doh-privacy-note" />
              <span className="hidden sm:inline">Opt-In Live Lookups (Cloudflare DoH)</span><span className="sm:hidden">Live DoH</span>
            </label>
            <span id="doh-privacy-note" className="theme-card pointer-events-none absolute right-0 top-full z-10 mt-2 hidden w-64 rounded-lg border p-2 text-[10px] leading-relaxed text-slate-500 shadow-xl group-hover:block group-focus-within:block">Off by default. When enabled, only the hostname is sent to Cloudflare after you click Check DNS Record.</span>
          </div>
          <ThemeToggle />
          <a href="https://github.com/Raghuttam-Kulkarni/LinkGuard" target="_blank" rel="noreferrer" aria-label="LinkGuard on GitHub" className="theme-button theme-hover rounded-lg border px-2.5 py-1.5 text-[10px] font-semibold transition">GitHub</a>
        </div>
      </div>
    </header>
  );
}
