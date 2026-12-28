import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'Inspect Any Link & QR Code | LinkGuard Local',
  description: 'Analyze suspicious, defanged, or obfuscated URLs in your browser. URL scans stay local; live DNS lookups are opt-in.',
  openGraph: {
    title: 'Inspect Any Link & QR Code | LinkGuard Local',
    description: 'Analyze suspicious, defanged, or obfuscated URLs in your browser. URL scans stay local; live DNS lookups are opt-in.',
    siteName: 'LinkGuard Local',
    type: 'website',
    images: [
      {
        url: '/og-image.svg',
        width: 1200,
        height: 627,
        alt: 'LinkGuard Local — Inspect Any Link & QR Code',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Inspect Any Link & QR Code | LinkGuard Local',
    description: 'Analyze suspicious, defanged, or obfuscated URLs in your browser. URL scans stay local; live DNS lookups are opt-in.',
    images: ['/og-image.svg'],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Resolve persisted theme before first paint. */}
        <script
          id="linkguard-theme-init"
          dangerouslySetInnerHTML={{
            __html: `(function(){var root=document.documentElement;var theme='dark';try{theme=localStorage.getItem('linkguard:theme')==='light'?'light':'dark'}catch(e){}root.dataset.theme=theme;root.classList.remove('light','dark');root.classList.add(theme)})()`,
          }}
        />
      </head>
      <body className="antialiased">
        {children}
        <footer className="border-t border-[var(--border)] px-4 py-3 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-3 text-[11px] sm:text-xs leading-none text-slate-500">
            <div className="flex flex-wrap items-center gap-3 text-slate-400">
              <span>Built by Raghuttam Kulkarni</span>
              <span className="mx-0.5">·</span>
              <span>Local-first, zero-upload</span>
            </div>
            <div className="flex flex-wrap items-center gap-1 sm:gap-3 text-slate-400">
              <a
                href="https://github.com/Raghuttam-Kulkarni/LinkGuard"
                target="_blank"
                rel="noreferrer"
                className="hover:text-slate-200 transition underline underline-offset-4"
              >
                GitHub
              </a>
              <span className="mx-1">·</span>
              <a href="/privacy" className="hover:text-slate-200 transition underline underline-offset-4">
                Privacy Policy
              </a>
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
