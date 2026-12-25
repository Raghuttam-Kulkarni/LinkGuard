/**
 * LinkGuard Core — URL unwrapping.
 *
 * Pure-logic URL parsing plus:
 *   - open-redirect unwrapping (follow ?url= ?redirect= ?next= … chains)
 *   - tracking-query stripping (utm_*, fbclid, gclid, igshid, ref, …)
 *
 * No DOM, no network. Safe to run in Node.js.
 */

import type { RedirectUnwrapResult } from './types';

export interface ParsedURL {
  scheme: string;
  username: string | undefined;
  password: string | undefined;
  host: string;
  port: string | undefined;
  path: string;
  query: string;
  hash: string;
}

const SCHEME_RE = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;

/**
 * Parse a URL string into its components without using the browser `URL` API.
 * Malformed input is degraded gracefully rather than throwing.
 */
export function parseURL(input: string): ParsedURL {
  let rest = input.trim();
  let scheme = '';

  const schemeMatch = rest.match(SCHEME_RE);
  if (schemeMatch) {
    scheme = schemeMatch[1].toLowerCase();
    rest = rest.slice(schemeMatch[0].length);
  }

  let username: string | undefined;
  let password: string | undefined;
  let host = '';
  let port: string | undefined;
  let path = '';
  let query = '';
  let hash = '';

  if (rest.startsWith('//')) {
    rest = rest.slice(2);
    const authorityEnd = rest.search(/[/?#]/);
    const authority = authorityEnd === -1 ? rest : rest.slice(0, authorityEnd);
    rest = authorityEnd === -1 ? '' : rest.slice(authorityEnd);

    const atIndex = authority.lastIndexOf('@');
    let hostPort = authority;
    if (atIndex !== -1) {
      const userinfo = authority.slice(0, atIndex);
      hostPort = authority.slice(atIndex + 1);
      const colon = userinfo.indexOf(':');
      if (colon === -1) {
        username = userinfo;
      } else {
        username = userinfo.slice(0, colon);
        password = userinfo.slice(colon + 1);
      }
    }

    if (hostPort.startsWith('[')) {
      const close = hostPort.indexOf(']');
      host = hostPort.slice(1, close === -1 ? hostPort.length : close);
      const after = hostPort.slice(close === -1 ? hostPort.length : close + 1);
      if (after.startsWith(':')) port = after.slice(1);
    } else {
      const lastColon = hostPort.lastIndexOf(':');
      if (lastColon !== -1) {
        host = hostPort.slice(0, lastColon);
        port = hostPort.slice(lastColon + 1);
      } else {
        host = hostPort;
      }
    }
  }

  const hashIndex = rest.indexOf('#');
  if (hashIndex !== -1) {
    hash = rest.slice(hashIndex + 1);
    rest = rest.slice(0, hashIndex);
  }
  const queryIndex = rest.indexOf('?');
  if (queryIndex !== -1) {
    query = rest.slice(queryIndex + 1);
    rest = rest.slice(0, queryIndex);
  }
  path = rest;
  if (path !== '' && !path.startsWith('/')) path = '/' + path;

  return { scheme, username, password, host, port, path, query, hash };
}

/**
 * Rebuild a URL string from parsed components.
 */
export function serializeURL(parsed: ParsedURL): string {
  let out = '';
  if (parsed.scheme) out += parsed.scheme + ':';
  out += '//';
  if (parsed.username !== undefined) {
    out += parsed.username;
    if (parsed.password !== undefined) out += ':' + parsed.password;
    out += '@';
  }
  out += parsed.host;
  if (parsed.port !== undefined) out += ':' + parsed.port;
  out += parsed.path;
  if (parsed.query) out += '?' + parsed.query;
  if (parsed.hash) out += '#' + parsed.hash;
  return out;
}

export type QueryParams = [string, string][];

/**
 * Parse a query string into [key, value] pairs (order preserved, duplicates kept).
 */
export function parseQuery(query: string): QueryParams {
  const params: QueryParams = [];
  if (!query) return params;
  for (const part of query.split('&')) {
    if (part === '') continue;
    const eq = part.indexOf('=');
    if (eq === -1) params.push([part, '']);
    else params.push([part.slice(0, eq), part.slice(eq + 1)]);
  }
  return params;
}

/**
 * Rebuild a query string from [key, value] pairs.
 */
export function buildQuery(params: QueryParams): string {
  return params
    .map(([key, value]) => (value === '' ? key : `${key}=${value}`))
    .join('&');
}

/**
 * Query parameters commonly used for open redirects.
 */
const REDIRECT_PARAMS = new Set([
  'url', 'redirect', 'uri', 'return', 'return_to', 'returnto', 'next', 'target',
  'dest', 'destination', 'u', 'r', 'go', 'link', 'out', 'exit', 'redirect_url',
  'redirect_uri', 'continue',
]);

/**
 * Query parameters used for marketing/session tracking. Removed by stripTracking.
 */
const TRACKING_PARAMS = new Set([
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'utm_id',
  'fbclid', 'gclid', 'igshid', 'igsh', 'ref', 'mc_cid', 'mc_eid',
  'utm_source_fb', 'utm_medium_fb',
]);

function paramValue(params: QueryParams, key: string): string | undefined {
  const lower = key.toLowerCase();
  for (const [k, v] of params) {
    if (k.toLowerCase() === lower) return v;
  }
  return undefined;
}

const SCHEME_PREFIX_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

/**
 * Follow open-redirect hops: ?url=https://evil.com inside a trusted domain.
 * Stops when no redirect parameter remains, on a redirect loop, or after maxHops.
 */
export function unwrapRedirect(
  input: string,
  options: { maxHops?: number } = {}
): RedirectUnwrapResult {
  const maxHops = options.maxHops ?? 5;
  let current = input;
  const chain: string[] = [current];
  let unwrapped = false;

  for (let i = 0; i < maxHops; i++) {
    const parsed = parseURL(current);
    const params = parseQuery(parsed.query);

    const redirectKeyName = [...REDIRECT_PARAMS].find((k) => paramValue(params, k) !== undefined);
    if (!redirectKeyName) break;

    const target = paramValue(params, redirectKeyName);
    if (!target) break;

    let next: string;
    if (target.startsWith('//')) {
      next = (parsed.scheme ? parsed.scheme : 'https') + ':' + target;
    } else if (SCHEME_PREFIX_RE.test(target)) {
      next = target;
    } else {
      // Relative redirect target — cannot resolve safely without the base origin.
      break;
    }

    if (chain.includes(next)) break; // redirect loop guard
    current = next;
    chain.push(current);
    unwrapped = true;
  }

  return { url: current, chain, unwrapped };
}

/**
 * Remove tracking query parameters so the scanned URL is clean and private.
 */
export function stripTracking(input: string): string {
  const parsed = parseURL(input);
  const params = parseQuery(parsed.query).filter(
    ([key]) => !TRACKING_PARAMS.has(key.toLowerCase())
  );
  parsed.query = buildQuery(params);
  return serializeURL(parsed);
}

/**
 * Default maximum recursive decoding passes (see normalizer.ts).
 */
export const MAX_DECODE_PASSES = 5;