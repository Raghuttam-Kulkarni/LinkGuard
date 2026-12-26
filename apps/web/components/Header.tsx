'use client';

import { ThemeToggle } from '@/components/ThemeToggle';

export function Header({
  dohEnabled,
  onDohToggle,
}: {
  /** Whether the user has opted in to live Cloudflare DoH lookups (default off). */
  dohEnabled: boolean;
  /** Fired when the user toggles the DoH opt-in switch. */
  onDohToggle: (enabled: boolean) => void;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md supports-[backdrop-filter]:bg-white/60 dark:supports-[backdrop-filter]:bg-slate-900/60">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-900 dark:text-slate-100 tracking-tight">LinkGuard</span>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">URL Inspector</span>
        </div>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4 w-full sm:w-auto">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 rounded-md bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-700 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-400 shadow-sm">
              <span
                className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse"
                aria-hidden="true"
              />
              <span>Local-Only Mode: ON</span>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  role="switch"
                  checked={dohEnabled}
                  onChange={(e) => onDohToggle(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-blue-600 focus:ring-blue-500"
                  aria-label="Opt-In Live Lookups (Cloudflare DoH)"
                />
                Opt-In Live Lookups (Cloudflare DoH)
              </label>
            </div>
            <ThemeToggle />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-[420px] leading-relaxed">
            Privacy warning: turning this on sends only the extracted hostname
            (never the full path, query parameters, or QR image) to Cloudflare's
            public DNS-over-HTTPS resolver when you explicitly click "Check DNS
            Record". Local-Only Mode stays on — nothing is uploaded to LinkGuard.
          </p>
        </div>
      </div>
    </header>
  );
}
