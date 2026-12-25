import { parseURL, type ParsedURL } from '@linkguard/core';

/**
 * Tracking parameter names mirrored from @linkguard/core (unwrapper.ts).
 * Kept in sync with the core stripTracking list so the UI shows exactly what
 * the engine strips before scoring.
 */
export const TRACKING_PARAMS = new Set([
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'utm_id',
  'fbclid',
  'gclid',
  'igshid',
  'igsh',
  'ref',
  'mc_cid',
  'mc_eid',
  'utm_source_fb',
  'utm_medium_fb',
]);

export type QueryEntry = [string, string];

export interface UrlAnatomy {
  scheme: string;
  userinfo: string | null;
  subdomains: string[];
  registrableDomain: string | null;
  port: string | null;
  pathSegments: string[];
  queryKept: QueryEntry[];
  queryStripped: QueryEntry[];
  fragment: string | null;
}

/**
 * Parse a query string into [key, value] pairs (order preserved, duplicates kept).
 */
export function parseQuery(query: string): QueryEntry[] {
  if (!query) return [];
  return query
    .split('&')
    .filter(Boolean)
    .map((part) => {
      const eq = part.indexOf('=');
      return eq === -1 ? [part, ''] : [part.slice(0, eq), part.slice(eq + 1)];
    });
}

/**
 * Partition query params into tracking (stripped by core) vs kept params.
 */
export function splitTracking(params: QueryEntry[]) {
  const queryStripped = params.filter(([key]) =>
    TRACKING_PARAMS.has(key.toLowerCase())
  );
  const queryKept = params.filter(
    ([key]) => !TRACKING_PARAMS.has(key.toLowerCase())
  );
  return { queryKept, queryStripped };
}

/**
 * Tokenize the anatomy of a scanned URL for the chip breakdown.
 *
 * - `parsed` describes the final cleaned/unwrapped URL (structure: scheme,
 *   userinfo, domain, port, path, fragment).
 * - `input` is the user's original paste; its query string is split into
 *   kept vs. stripped tracking parameters.
 */
export function buildAnatomy(input: string, parsed: ParsedURL): UrlAnatomy {
  const labels = parsed.host.split('.').filter((label) => label !== '');
  const registrableDomain =
    labels.length >= 2 ? labels.slice(-2).join('.') : labels.join('.') || null;
  const subdomains = labels.slice(0, Math.max(0, labels.length - 2));

  const allParams = parseQuery(parseURL(input).query);
  const { queryKept, queryStripped } = splitTracking(allParams);

  return {
    scheme: parsed.scheme,
    userinfo: parsed.username
      ? parsed.password !== undefined
        ? `${parsed.username}:${parsed.password}`
        : parsed.username
      : null,
    subdomains,
    registrableDomain,
    port: parsed.port ?? null,
    pathSegments: parsed.path === '/' ? [] : parsed.path.slice(1).split('/').filter(Boolean),
    queryKept,
    queryStripped,
    fragment: parsed.hash || null,
  };
}
