'use client';

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-md supports-[backdrop-filter]:bg-white/60">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-slate-900 tracking-tight">LinkGuard</span>
          <span className="text-xs font-medium text-slate-500">URL Inspector</span>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 rounded-md bg-amber-50 border border-amber-200 px-3 py-2 text-xs font-medium text-amber-800 shadow-sm">
            <span
              className="flex h-2 w-2 rounded-full bg-amber-500 animate-pulse"
              aria-hidden="true"
            />
            <span>Local-Only Mode: ON</span>
          </div>
          <p className="text-xs text-slate-500 max-w-xs">
            URLs and QR images are decoded and scanned entirely in the browser
            — nothing is uploaded to a server by default.
          </p>
        </div>
      </div>
    </header>
  );
}
