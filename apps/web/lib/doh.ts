/**
 * LinkGuard Web — optional Cloudflare DNS-over-HTTPS (DoH) lookup.
 *
 * This module lives in apps/web, NOT in @linkguard/core, so the core package
 * stays strictly zero-network. Nothing is fetched here unless the user has
 * opted in AND clicks the explicit "Check DNS Record" button.
 *
 * Only the extracted hostname is sent to Cloudflare's public DoH resolver
 * (https://cloudflare-dns.com/dns-query). The full URL path, query string,
 * and any QR image never leave the browser.
 */

const CLOUDFLARE_DOH_URL = 'https://cloudflare-dns.com/dns-query';

// DoH response status codes (dns-json): 0 = NOERROR, 3 = NXDOMAIN.
const DOH_STATUS_NOERROR = 0;
const DOH_STATUS_NXDOMAIN = 3;

// DNS resource record type A (IPv4 address).
const DNS_TYPE_A = 1;

export interface DohLookupResult {
  /** Whether the lookup completed (true) or failed (false). NXDOMAIN counts as completed. */
  ok: boolean;
  /** Hostname that was looked up. */
  hostname: string;
  /** Resolved IPv4 addresses (empty for NXDOMAIN / no records). */
  addresses: string[];
  /** DoH response status code, when the response body includes one. */
  statusCode?: number;
  /** Human-readable error message when ok is false. */
  error?: string;
}

/**
 * Look up IPv4 A records for a hostname via Cloudflare's public DoH resolver.
 *
 * Returns resolved addresses, a clean NXDOMAIN/no-records result, or an error.
 * This function never throws — callers inspect `ok` / `error`.
 */
export async function dohLookup(hostname: string): Promise<DohLookupResult> {
  const url = `${CLOUDFLARE_DOH_URL}?name=${encodeURIComponent(hostname)}&type=A`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: {
        accept: 'application/dns-json',
      },
    });
  } catch (err) {
    return {
      ok: false,
      hostname,
      addresses: [],
      error: err instanceof Error ? err.message : 'Network request failed',
    };
  }

  if (!response.ok) {
    return {
      ok: false,
      hostname,
      addresses: [],
      error: `DoH request failed (HTTP ${response.status})`,
    };
  }

  let json: unknown;
  try {
    json = await response.json();
  } catch (err) {
    return {
      ok: false,
      hostname,
      addresses: [],
      error: err instanceof Error ? err.message : 'Failed to parse DoH response',
    };
  }

  // 'Status' in the dns-json body is a number when present (0 = NOERROR, …).
  let statusCode: number | undefined;
  if (json !== null && typeof json === 'object' && 'Status' in json) {
    const raw = (json as { Status: unknown }).Status;
    statusCode = typeof raw === 'number' ? raw : undefined;
  }

  if (typeof statusCode === 'number') {
    if (statusCode === DOH_STATUS_NXDOMAIN) {
      return { ok: true, hostname, addresses: [], statusCode };
    }
    if (statusCode !== DOH_STATUS_NOERROR) {
      return {
        ok: false,
        hostname,
        addresses: [],
        statusCode,
        error: `DoH response status ${statusCode}`,
      };
    }
  }

  const answer =
    json !== null &&
    typeof json === 'object' &&
    'Answer' in json &&
    Array.isArray((json as { Answer: unknown }).Answer)
      ? (json as { Answer: unknown[] }).Answer
      : [];

  const addresses: string[] = [];
  for (const record of answer) {
    if (
      record !== null &&
      typeof record === 'object' &&
      'type' in record &&
      'data' in record &&
      (record as { type: unknown }).type === DNS_TYPE_A &&
      typeof (record as { data: unknown }).data === 'string'
    ) {
      addresses.push((record as { data: string }).data);
    }
  }

  if (addresses.length === 0) {
    return { ok: true, hostname, addresses: [], statusCode };
  }

  return { ok: true, hostname, addresses, statusCode };
}
