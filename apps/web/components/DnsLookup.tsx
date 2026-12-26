'use client';

import { useState } from 'react';

import { dohLookup, type DohLookupResult } from '@/lib/doh';

type DnsStatus = 'idle' | 'checking' | 'ok' | 'error';

export function DnsLookup({
  hostname,
  enabled,
}: {
  /** Hostname to look up (from the last scan result). */
  hostname: string | null;
  /** True only when the user has explicitly opted in to live DoH lookups. */
  enabled: boolean;
}) {
  const [status, setStatus] = useState<DnsStatus>('idle');
  const [result, setResult] = useState<DohLookupResult | null>(null);

  const handleCheck = async () => {
    if (!hostname || !enabled || status === 'checking') return;
    setStatus('checking');
    setResult(null);
    const lookup = await dohLookup(hostname);
    setResult(lookup);
    setStatus(lookup.ok ? 'ok' : 'error');
  };

  // Opt-in feature: render nothing until the user enables it in the header.
  if (!enabled || !hostname) return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          DNS A record (Cloudflare DoH)
        </span>
        <button
          onClick={handleCheck}
          disabled={status === 'checking'}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none transition-colors"
        >
          {status === 'checking' ? 'Checking…' : 'Check DNS Record'}
        </button>
      </div>

      {status === 'ok' && result && result.addresses.length > 0 && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3">
          <p className="text-xs font-semibold text-green-800 mb-1">
            Resolved IPv4 addresses
          </p>
          <ul className="text-xs text-green-700 font-mono space-y-1">
            {result.addresses.map((ip) => (
              <li key={ip}>• {ip}</li>
            ))}
          </ul>
        </div>
      )}

      {status === 'ok' && result && result.addresses.length === 0 && (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-semibold text-slate-700 mb-1">
            No A records found
          </p>
          {result.statusCode === 3 ? (
            <p className="text-xs text-slate-500">
              NXDOMAIN: this hostname does not exist in DNS.
            </p>
          ) : (
            <p className="text-xs text-slate-500">
              The resolver returned no IPv4 address records for this hostname.
            </p>
          )}
        </div>
      )}

      {status === 'error' && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3">
          <p className="text-xs font-semibold text-red-800 mb-1">
            Lookup failed
          </p>
          <p className="text-xs text-red-600">
            {result?.error ?? 'Unable to resolve DNS A records.'}
          </p>
        </div>
      )}
    </section>
  );
}
