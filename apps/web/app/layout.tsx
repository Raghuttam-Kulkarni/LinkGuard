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
  },
  twitter: {
    card: 'summary',
    title: 'Inspect Any Link & QR Code | LinkGuard Local',
    description: 'Analyze suspicious, defanged, or obfuscated URLs in your browser. URL scans stay local; live DNS lookups are opt-in.',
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
      <body
        className="antialiased"
      >
        {children}
      </body>
    </html>
  );
}
