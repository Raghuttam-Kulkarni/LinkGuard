import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'LinkGuard URL Inspector | LinkGuard Local',
  description: 'Inspect suspicious, defanged, or obfuscated links and QR codes locally inside your browser.',
  openGraph: {
    title: 'LinkGuard URL Inspector | LinkGuard Local',
    description: 'Inspect suspicious, defanged, or obfuscated links and QR codes locally inside your browser.',
    siteName: 'LinkGuard Local',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'LinkGuard URL Inspector | LinkGuard Local',
    description: 'Inspect suspicious, defanged, or obfuscated links and QR codes locally inside your browser.',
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
