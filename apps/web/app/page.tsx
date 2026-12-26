'use client';

import { useCallback, useState } from 'react';

import {
  parseURL,
  scanURL,
  type ScanResult,
} from '@linkguard/core';
import { buildAnatomy } from '@/lib/url';
import type { UrlAnatomy } from '@/lib/url';
import { AnatomyChips } from '@/components/AnatomyChips';
import { EvidenceCards } from '@/components/EvidenceCards';
import { DnsLookup } from '@/components/DnsLookup';
import { Header } from '@/components/Header';
import { QrDecoder } from '@/components/QrDecoder';
import { RecentScans } from '@/components/RecentScans';
import { RiskBadge } from '@/components/RiskBadge';
import { SafeReport } from '@/components/SafeReport';
import { UrlComparison } from '@/components/UrlComparison';
import { UrlInput } from '@/components/UrlInput';
import { saveHistoryEntry } from '@/lib/history';

const SAMPLE_LINKS = [
  {
    label: 'Clean URL',
    value: 'https://www.example.com/path?utm_source=newsletter&id=123',
  },
  {
    label: 'Tracking link',
    value:
      'https://shop.example.com/item?id=42&utm_campaign=spring-sale&fbclid=abc123def',
  },
  {
    label: 'Open redirect',
    value: 'https://trusted.com/redirect?url=https://bit.ly/xyz',
  },
  {
    label: 'Homograph / IDN (defanged)',
    value: 'hxxps://xn--example[.]com/',
  },
] as const;

export default function Page() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scanning, setScanning] = useState(false);
  // Opt-in Cloudflare DoH lookups — strictly off by default (zero-upload default).
  const [dohEnabled, setDohEnabled] = useState(false);
  const [dohHostname, setDohHostname] = useState<string | null>(null);

  const handleScan = useCallback(
    (value: string) => {
      setInput(value);
      setScanning(true);
      // scanURL is 100% client-side: refangs, decodes, unwraps redirects,
      // runs heuristics and scores — nothing leaves the browser.
      const next = scanURL(value);
      setResult(next);
      setDohHostname(next.parsed.host || null);
      // Persist locally only — never uploaded.
      void saveHistoryEntry({
        input: value,
        timestamp: Date.now(),
        refanged: next.refanged,
        score: next.score,
        severity: next.severity,
      });
      setScanning(false);
    },
    []
  );

  const handleDecodedQr = useCallback(
    (data: string) => {
      handleScan(data);
    },
    [handleScan]
  );

  const anatomy: UrlAnatomy | null = result
    ? buildAnatomy(result.input, result.parsed)
    : null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Header dohEnabled={dohEnabled} onDohToggle={setDohEnabled} />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight">LinkGuard URL Inspector</h1>
          <p className="mt-1 text-slate-600">
            Paste a URL or defanged link (hxxps://evil[.]com) above, or decode a
            QR code, to inspect it locally. All scanning happens in this tab.
          </p>
        </div>

        <RecentScans onReload={handleScan} />

        <UrlInput onScan={handleScan} samples={SAMPLE_LINKS} />

        <div className="mt-8">
          <QrDecoder onDecoded={handleDecodedQr} />
        </div>

        {result ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-4">
              <RiskBadge score={result.score} severity={result.severity} />
              <EvidenceCards rules={result.rules} />
              <SafeReport result={result} />
            </div>
            <div className="lg:col-span-8 space-y-6">
              <UrlComparison
                original={result.input}
                cleaned={result.redirectUnwrapped.url}
                defanged={result.refanged}
              />
              {result.redirectUnwrapped.unwrapped && (
                <div
                  className="rounded-lg border border-amber-100 dark:border-amber-900/30 bg-amber-50 dark:bg-amber-900/10 p-3"
                >
                  <p className="text-xs font-semibold text-amber-800 dark:text-amber-400 mb-1">
                    Open-redirect chain followed
                  </p>
                  <p className="text-xs text-amber-700 dark:text-amber-400 font-mono break-all">
                    {result.redirectUnwrapped.chain.join(' &rarr; ')}
                  </p>
                </div>
              )}
              {anatomy && <AnatomyChips anatomy={anatomy} />}
              {dohHostname && (
                <DnsLookup hostname={dohHostname} enabled={dohEnabled} />
              )}
            </div>
          </div>
        ) : (
          <div
            className="mt-8 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 p-10 text-center"
          >
            <p className="text-slate-500 dark:text-slate-400">
              Scan a URL or decode a QR code above to see the risk breakdown.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
