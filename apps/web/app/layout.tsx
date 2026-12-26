import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'LinkGuard — Local URL Inspector',
  description:
    'Inspect URLs and QR codes entirely in your browser. No uploads, no server, local-only by default.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        {/* Early theme sync: apply dark class before hydration to avoid a flash of light mode. */}
        <script
          id="linkguard-theme-init"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var key='linkguard:theme';var stored=localStorage.getItem(key);var dark=stored==='dark'||(stored!=='light'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(dark){document.documentElement.classList.add('dark')}else if(stored==='light'){document.documentElement.classList.add('light')}}catch(e){}}())`,
          }}
        />
      </head>
      <body
        className="antialiased bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100"
      >
        {children}
      </body>
    </html>
  );
}
