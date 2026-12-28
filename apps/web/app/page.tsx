'use client';

import { useCallback, useState } from 'react';
import { scanURL, type ScanResult } from '@linkguard/core';
import { AnatomyChips } from '@/components/AnatomyChips';
import { EvidenceCards } from '@/components/EvidenceCards';
import { FaultyLinkReport } from '@/components/FaultyLinkReport';
import { DnsLookup } from '@/components/DnsLookup';
import { Header } from '@/components/Header';
import { QrDecoder } from '@/components/QrDecoder';
import { RecentScans } from '@/components/RecentScans';
import { RiskBadge } from '@/components/RiskBadge';
import { CyberBackdrop } from '@/components/CyberBackdrop';
import { SafeReport } from '@/components/SafeReport';
import { UrlInput } from '@/components/UrlInput';
import { saveHistoryEntry } from '@/lib/history';
import { buildAnatomy } from '@/lib/url';
import { copyToClipboard } from '@/lib/copy';

const SAMPLE_LINKS = [
  { label: 'Clean URL', value: 'https://www.example.com/path?utm_source=newsletter&id=123' },
  { label: 'Tracking Link', value: 'https://shop.example.com/item?id=42&utm_campaign=spring-sale&fbclid=abc123def' },
  { label: 'Open Redirect', value: 'https://trusted.com/redirect?url=https://bit.ly/xyz' },
  { label: 'Homograph / IDN (defanged)', value: 'hxxps://xn--example[.]com/' },
  { label: 'Credential Trick', value: 'https://accounts.google.com@example.com/login?utm_source=test' },
  { label: 'Hex IP-as-Host', value: 'http://0xc0a80001/login' },
] as const;

function CopyDefangedButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    if (await copyToClipboard(value)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    }
  };
  return <button type="button" onClick={() => void handleCopy()} className="theme-button theme-hover rounded-lg border px-3 py-2 text-xs font-semibold transition" aria-live="polite">{copied ? '✓ Copied Link' : 'Copy Safe Defanged Link'}</button>;
}

export default function Page() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [dohEnabled, setDohEnabled] = useState(false);
  const [qrClipboardFile, setQrClipboardFile] = useState<File | null>(null);

  const pasteQrFromClipboard = useCallback(async () => {
    try {
      if (!navigator.clipboard?.read) return 'Clipboard image access is unavailable in this browser.';
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((candidate) => candidate.startsWith('image/'));
        if (type) {
          setQrClipboardFile(new File([await item.getType(type)], 'clipboard-qr-image', { type }));
          return 'QR image queued for local decoding.';
        }
      }
      return 'No image found in clipboard. Copy a QR image first.';
    } catch {
      return 'Clipboard access was denied or unavailable.';
    }
  }, []);

  const handleScan = useCallback((value: string) => {
    const next = scanURL(value);
    setResult(next);
    void saveHistoryEntry({ input: value, timestamp: Date.now(), refanged: next.refanged, score: next.score, severity: next.severity });
    window.dispatchEvent(new Event('linkguard:history-updated'));
  }, []);

  const anatomy = result ? buildAnatomy(result.input, result.parsed) : null;
  const topRule = result?.rules.filter((r) => r.triggered).sort((a, b) => b.weight - a.weight)[0];
  const hostname = result?.parsed.host || null;
  const wasNormalized = Boolean(result && result.normalized !== result.input);

  return (
    <div className="theme-page">
      <CyberBackdrop />
      <Header dohEnabled={dohEnabled} onDohToggle={setDohEnabled} />
      <main id="main" className="mx-auto max-w-7xl px-4 pb-12 pt-36 sm:px-6 sm:pt-28 lg:px-8">
        <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-7">
          <section className="lg:col-span-6">
            <div className="mb-4">
              <div className="mb-2 inline-flex items-center justify-center gap-1.5 text-[10px] font-semibold uppercase tracking-[.18em] text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.35)]"><svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M12 3 20 6v5c0 5-3.5 8.4-8 10-4.5-1.6-8-5-8-10V6l8-3Z" /></svg><span>BE SECURE • STAY PRIVATE • INSPECT LOCALLY</span></div>
              <h1 className="max-w-xl text-3xl font-bold leading-[1.08] tracking-tight text-white sm:text-4xl lg:text-[2.55rem]">Inspect Any Link &amp; QR Code.<br /><span className="bg-gradient-to-r from-indigo-500 to-cyan-500 bg-clip-text text-transparent">Done 100% Locally.</span></h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-400">Analyze suspicious, defanged, or obfuscated URLs instantly inside your browser. URL scans stay local; live DNS lookups are opt-in.</p>
            </div>
            <UrlInput onScan={handleScan} onPasteQr={pasteQrFromClipboard} samples={SAMPLE_LINKS} />
          </section>

          <section id="live-results" className="theme-card relative overflow-hidden rounded-2xl border shadow-sm shadow-black/10 lg:col-span-6" aria-labelledby="live-results-title">
            <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-4 py-3 sm:px-5">
              <div><h2 id="live-results-title" className="text-sm font-semibold text-slate-100">Live Inspection Results</h2><p className="mt-0.5 text-[10px] text-slate-500">Local heuristic analysis · final destination scored</p></div>
              <span className="theme-pill rounded-full border px-2.5 py-1 text-[9px] font-medium uppercase tracking-wide">{result ? (result.redirectUnwrapped.unwrapped ? 'Redirect destination' : 'Current scan') : 'Awaiting scan'}</span>
            </header>
            {!result ? <div className="flex min-h-[330px] flex-col items-center justify-center px-6 py-8 text-center">
              <div className="theme-raised mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border text-xl text-blue-400" aria-hidden="true">⌕</div>
              <p className="text-sm font-medium text-slate-300">Your local risk reading appears here.</p>
              <p className="mt-1 max-w-sm text-xs text-slate-500">Paste a URL or use the QR scanner. Your link stays in this browser.</p>
              <p className="mt-4 text-[10px] font-medium text-slate-500">Paste / defang <span className="px-1 text-blue-500">→</span> Local score <span className="px-1 text-blue-500">→</span> Sanitized report</p>
            </div> : <div className="p-4 sm:p-5">
              <div className="mx-auto max-w-sm"><RiskBadge score={result.score} severity={result.severity} /></div>
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">● Local-Only Mode: ON</span>
                {result.redirectUnwrapped.unwrapped && <span className="theme-pill rounded-full border px-2.5 py-1 text-[10px] font-medium">↗ Redirect Unwrapped Locally</span>}
                {(wasNormalized || result.redirectUnwrapped.unwrapped) && <span className="rounded-full border border-blue-400/25 bg-blue-500/10 px-2.5 py-1 text-[10px] font-medium text-blue-700 dark:text-blue-300">{wasNormalized ? 'Normalized locally' : 'Final destination scored'}</span>}
              </div>
              <div className={`mt-4 rounded-xl border p-3 ${topRule ? 'theme-alert-warning' : 'theme-alert-safe'}`}>
                <div className="flex items-center gap-2"><span className={topRule ? 'text-amber-500' : 'text-emerald-500'} aria-hidden="true">{topRule ? '⚠' : '✓'}</span><p className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-100">{topRule ? `${topRule.name} Detected` : 'No high-signal deception detected'}</p>{topRule && <span className="rounded-full bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-700 dark:text-amber-300">+{topRule.weight} pts</span>}</div>
                {topRule && <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">{topRule.detail}</p>}
              </div>
              <p className="mt-2 text-[9px] text-slate-500 dark:text-slate-400">Low risk doesn't guarantee a link is safe. When in doubt, don't open it.</p>
            </div>}
          </section>
        </div>

        {result && <div id="rule-breakdown" className="mt-6 scroll-mt-28"><EvidenceCards rules={result.rules} /></div>}

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <aside className="space-y-4 lg:col-span-4">
            <div id="qr-scanner" className="scroll-mt-28"><QrDecoder onDecoded={handleScan} pendingFile={qrClipboardFile} /></div>
            <RecentScans onReload={handleScan} />
          </aside>
          <section className="theme-card rounded-2xl border p-4 sm:p-5 lg:col-span-8">
            {result ? <div className="space-y-5">
              {anatomy && <AnatomyChips anatomy={anatomy} flagged={Boolean(result.parsed.username)} />}
              {result.redirectUnwrapped.unwrapped && <div className="theme-alert-warning rounded-lg border p-3"><p className="text-xs font-semibold text-amber-600">Open redirect chain followed</p><p className="mt-1 break-all font-mono text-[11px] text-slate-500">{result.redirectUnwrapped.chain.join(' → ')}</p></div>}
              {hostname && <DnsLookup hostname={hostname} enabled={dohEnabled} />}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                <div className="flex flex-wrap items-center gap-2"><CopyDefangedButton value={result.refanged} /><SafeReport result={result} /><FaultyLinkReport result={result} /></div>
                <span className="ml-auto text-[10px] text-slate-500">Report and history remain on this device.</span>
              </div>
            </div> : <div className="flex min-h-[230px] flex-col items-center justify-center text-center">
              <h2 className="text-sm font-semibold text-slate-200">Inspect a link to see its structure</h2>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-slate-500">The destination host, URL parts, local rule results, and sanitized report actions will appear here after a scan.</p>
              <div className="mt-4"><FaultyLinkReport result={null} /></div>
            </div>}
          </section>
        </div>
      </main>
    </div>
  );
}
