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

function severityLabel(result: ScanResult) {
  if (result.severity === 'Safe') return 'SAFE';
  if (result.severity === 'High' || result.severity === 'Critical') return 'HIGH RISK - DECEPTIVE LINK';
  if (result.severity === 'Medium') return 'MEDIUM RISK';
  return 'LOW RISK';
}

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
  const gaugeColor = !result || result.severity === 'Safe' ? '#10b981' : ['High', 'Critical'].includes(result.severity) ? '#ef4444' : '#f59e0b';
  const wasNormalized = Boolean(result && result.normalized !== result.input);

  return (
    <div className="theme-page">
      <CyberBackdrop />
      <Header dohEnabled={dohEnabled} onDohToggle={setDohEnabled} />
      <main id="main" className="mx-auto max-w-6xl px-4 pb-12 pt-36 sm:px-6 sm:pt-24 lg:px-8">
        <section className="mb-7 text-center">
          <div className="mb-2 inline-flex items-center justify-center gap-1.5 text-[11px] font-semibold uppercase tracking-[.22em] text-cyan-300 drop-shadow-[0_0_8px_rgba(34,211,238,0.35)]"><svg className="h-3.5 w-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M12 3 20 6v5c0 5-3.5 8.4-8 10-4.5-1.6-8-5-8-10V6l8-3Z" /></svg><span>BE SECURE • STAY PRIVATE • INSPECT LOCALLY</span></div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">LinkGuard URL Inspector</h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm text-slate-400">Inspect suspicious, defanged, or obfuscated links and QR codes locally inside your browser.</p>
        </section>

        <UrlInput onScan={handleScan} onPasteQr={pasteQrFromClipboard} samples={SAMPLE_LINKS} />

        <div className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <aside className="space-y-4 lg:col-span-4">
            <QrDecoder onDecoded={handleScan} pendingFile={qrClipboardFile} />
            <RecentScans onReload={handleScan} />
          </aside>

          <section className="theme-card overflow-hidden rounded-2xl border shadow-sm shadow-black/10 lg:col-span-8">
            <header className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">Live Inspection Results</h2>
                <p className="mt-0.5 text-[11px] text-slate-500">Local heuristic analysis · final destination scored</p>
              </div>
              <span className="theme-pill rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-wide">{result ? (result.redirectUnwrapped.unwrapped ? 'Redirect destination' : 'Current scan') : 'Awaiting scan'}</span>
            </header>

            {!result ? (
              <div className="flex min-h-[360px] flex-col items-center justify-center px-6 text-center">
                <div className="theme-raised mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border text-2xl text-blue-400">⌕</div>
                <p className="text-sm font-medium text-slate-300">Scan a URL or decode a QR code above to see the risk breakdown.</p>
                <p className="mt-1 max-w-sm text-xs text-slate-500">Your input stays in this browser. No URL is uploaded for analysis.</p>
                <p className="mt-3 text-[11px] font-medium text-slate-500">Paste / defang <span className="px-1 text-blue-500">→</span> Local score <span className="px-1 text-blue-500">→</span> Sanitized report</p>
                <div className="mt-4"><FaultyLinkReport result={null} /></div>
              </div>
            ) : (
              <div className="space-y-6 p-4 sm:p-5">
                {(wasNormalized || result.redirectUnwrapped.unwrapped) && <div className="flex flex-wrap gap-2" aria-label="Local URL processing notes">
                  {wasNormalized && <span className="rounded-full border border-blue-300 bg-blue-50 px-2.5 py-1 text-[10px] font-medium text-blue-800 dark:border-blue-800 dark:bg-blue-950/40 dark:text-blue-300">Normalized locally before scoring</span>}
                  {result.redirectUnwrapped.unwrapped && <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-[10px] font-medium text-amber-800 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300">Redirect unwrapped locally</span>}
                </div>}
                <div className="grid gap-4 xl:grid-cols-[.9fr_1.1fr]">
                  <div className="theme-raised flex flex-col items-center gap-2 rounded-xl border p-4 sm:flex-row sm:gap-4">
                    <RiskBadge score={result.score} severity={result.severity} />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-400">Overall Risk Score</p>
                      <p className="mt-1 text-sm font-bold" style={{ color: gaugeColor }}>{severityLabel(result)}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{result.rules.filter((r) => r.triggered).length} signals · scored locally</p>
                    </div>
                  </div>
                  <div className={`rounded-xl border p-4 ${topRule ? 'theme-alert-warning' : 'theme-alert-safe'}`}>
                    <div className="flex items-center gap-2">
                      <span className={topRule ? 'text-amber-400' : 'text-emerald-400'} aria-hidden="true">{topRule ? '⚠' : '✓'}</span>
                      <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-100">{topRule ? `${topRule.name} Detected` : 'No high-signal deception detected'}</p>
                      {topRule && <span className="rounded-full bg-amber-500/15 px-2 py-1 text-[10px] font-bold text-amber-300">+{topRule.weight} pts</span>}
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-400">{topRule?.detail ?? 'The local rules found no evidence to report.'}</p>
                    {result.parsed.username && <p className="mt-2 break-all font-mono text-[11px] text-slate-300">Userinfo <span className="text-amber-300">{result.parsed.username}</span> → host <span className="text-slate-100">{result.parsed.host}</span></p>}
                  </div>
                </div>

                <EvidenceCards rules={result.rules} />

                {anatomy && <div className="border-t border-[var(--border)] pt-5"><AnatomyChips anatomy={anatomy} flagged={Boolean(result.parsed.username)} /></div>}
                {result.redirectUnwrapped.unwrapped && <div className="theme-alert-warning rounded-lg border p-3"><p className="text-xs font-semibold text-amber-600">Open redirect chain followed</p><p className="mt-1 break-all font-mono text-[11px] text-slate-400">{result.redirectUnwrapped.chain.join(' → ')}</p></div>}
                {hostname && <DnsLookup hostname={hostname} enabled={dohEnabled} />}

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <CopyDefangedButton value={result.refanged} />
                    <SafeReport result={result} />
                    <FaultyLinkReport result={result} />
                  </div>
                  <span className="ml-auto text-[10px] text-slate-500">Report and history remain on this device.</span>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
