'use client';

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
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-md supports-[backdrop-filter]:bg-white/60">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-900 tracking-tight">LinkGuard</span>
          <span className="text-xs font-medium text-slate-500">URL Inspector</span>
        </div>
        <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-4 w-full sm:w-auto">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-800 shadow-sm">
              <span
                className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse"
                aria-hidden="true"
              />
              <span>Local-Only Mode: ON</span>
            </div>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 cursor-pointer select-none text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  role="switch"
                  checked={dohEnabled}
                  onChange={(e) => onDohToggle(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  aria-label="Opt-In Live Lookups (Cloudflare DoH)"
                />
                Opt-In Live Lookups (Cloudflare DoH)
              </label>
            </div>
          </div>
          <p className="text-xs text-slate-500 max-w-[420px] leading-relaxed">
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
