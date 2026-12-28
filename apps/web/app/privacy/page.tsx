import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | LinkGuard Local',
  description:
    'LinkGuard Local privacy policy — zero-upload by default, local-only scans, minimal browser extension permissions, and opt-in DNS lookups.',
};

export default function PrivacyPage() {
  return (
    <div className="theme-page min-h-screen">
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        <a
          href="/"
          className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium text-slate-400 hover:text-slate-200 hover:border-[var(--border-strong)] transition mb-6 sm:mb-8"
        >
          ← Back to Inspector
        </a>

        <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">Privacy Policy</h1>
        <p className="mt-2 text-sm text-slate-400">
          Effective date: December 2026
        </p>

        <section className="mt-8 max-w-xl theme-card rounded-xl border p-6 sm:p-8 space-y-6">
          <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-[.15em]">
            Zero-Upload by Default
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            All URL parsing, defanging, heuristic scoring, and QR decoding happen 100% locally in your browser.
            No URLs, QR images, or browsing history are sent to any LinkGuard server.
          </p>

          <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-[.15em]">
            Local Storage Only
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            Recent scan history and your theme preference in the LinkGuard web app stay strictly on your device
            (localStorage). The LinkGuard browser extension (MV3) keeps its{' '}
            <code className="font-mono text-[10px]">blockRiskyLinks</code> toggle in{' '}
            <code className="font-mono text-[10px]">chrome.storage.local</code>. Its one-time "Continue Anyway"
            allowlist uses <code className="font-mono text-[10px]">chrome.storage.session</code> and clears
            automatically when the browser closes.
          </p>

          <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-[.15em]">
            Minimal Extension Permissions
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            The extension requests only <code className="font-mono text-[10px]">contextMenus</code>,{' '}
            <code className="font-mono text-[10px]">activeTab</code>, <code className="font-mono text-[10px]">storage</code>,
            <code className="font-mono text-[10px]">offscreen</code>, and{' '}
            <code className="font-mono text-[10px]">webNavigation</code>. It does not request the{' '}
            <code className="font-mono text-[10px]">&lt;all_urls&gt;</code> host permission.
          </p>

          <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-[.15em]">
            Opt-In Network Requests
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            The Cloudflare DNS-over-HTTPS (DoH) lookup in the web app is strictly <strong>OFF by default</strong>.
            If you explicitly turn it on and trigger a lookup, only the extracted hostname is queried from{' '}
            <code className="font-mono text-[10px]">cloudflare-dns.com</code>. No full URLs are ever sent.
          </p>

          <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-[.15em]">
            External Links
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            Reporting links (for example, Google Safe Browsing or CERT-In) open outside LinkGuard. Clicking them
            leaves LinkGuard and is governed by that site's own privacy practices.
          </p>

          <h2 className="text-sm font-semibold text-slate-100 uppercase tracking-[.15em]">
            Contact / Source
          </h2>
          <p className="text-sm leading-relaxed text-slate-400">
            Source and issue tracker:{' '}
            <a
              href="https://github.com/Raghuttam-Kulkarni/LinkGuard"
              target="_blank"
              rel="noreferrer"
              className="text-cyan-300 hover:text-cyan-400 underline"
            >
              github.com/Raghuttam-Kulkarni/LinkGuard
            </a>
            .
          </p>
        </section>

        <p className="mt-10 text-xs text-slate-500">
          LinkGuard Local — Inspect links and QR codes entirely on your device.
        </p>
      </div>
    </div>
  );
}
