import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'LinkGuard — Local URL Inspector',
  description:
    'Inspect URLs and QR codes locally in your browser. Local-only by default, with optional user-triggered hostname-only DNS lookups.',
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
