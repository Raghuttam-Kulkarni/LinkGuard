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
            __html: `(function(){try{var key='linkguard:theme';var stored=localStorage.getItem(key);if(stored==='light'){document.documentElement.classList.add('light')}else{document.documentElement.classList.add('dark')}}catch(e){document.documentElement.classList.add('dark')}}())`,
          }}
        />
      </head>
      <body
        className="antialiased bg-[#0b0f19] text-slate-100"
      >
        {children}
      </body>
    </html>
  );
}
