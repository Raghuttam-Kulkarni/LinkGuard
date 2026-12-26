/**
 * LinkGuard Core — heuristic security rules.
 *
 * Each rule is the automated equivalent of a manual red-flag check a security
 * analyst performs. Rules are pure functions over a ParsedURL: no DOM, no
 * network, no side effects.
 *
 * See scorer.ts for how rule weights are combined into a 0-100 risk score.
 */

import { ParsedURL, RuleResult } from './types';

/** Internationalized domains are punycode-encoded as xn--.... Lookalike
 *  homograph attacks hide behind these (e.g. Cyrillic "а" instead of Latin "a"). */
const PUNYCODE_PREFIX = 'xn--';

const IPV4_RE =
  /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9]?[0-9])$/;
const MAX_IPV4_DECIMAL = 4294967295; // 0xFFFFFFFF

const HIGH_ABUSE_TLDS = new Set([
  'xyz', 'top', 'club', 'loan', 'work', 'win', 'bid', 'date', 'review',
  'country', 'streaming', 'download', 'cf', 'ga', 'gq', 'ml', 'tk', 'buzz',
  'kim', 'asia', 'monster', 'rest',
]);

const URL_SHORTENERS = new Set([
  'bit.ly', 'bitly.com', 'tinyurl.com', 't.co', 'goo.gl', 'ow.ly', 'buff.ly',
  'rebrand.ly', 'cutt.ly', 'shorturl.at', 'tiny.cc', 'is.gd', 't.ly', 'rb.gy',
  's.id', 'cli.re', 'tr.im',
]);

/** Ports that are ordinary for their scheme; anything else is flagged. */
const DEFAULT_PORTS: Record<string, number> = { http: 80, https: 443, ws: 80, wss: 443, ftp: 21 };

/** More than this many subdomains is considered excessive. */
const MAX_SUBDOMAINS = 2;

function domainLabels(host: string): string[] {
  return host.split('.').filter((label) => label !== '');
}

/** 1. Homograph / Punycode (xn--) */
export function ruleHomograph(parsed: ParsedURL): RuleResult {
  const triggered = parsed.host.toLowerCase().includes(PUNYCODE_PREFIX);
  return {
    name: 'Homograph / Punycode (xn--)',
    triggered,
    weight: 40,
    detail: triggered
      ? 'Domain uses punycode (xn--), possible IDN homograph spoof of a brand'
      : undefined,
  };
}

/** 2. @ credential trick: user:pass@host — the real server is after @ */
export function ruleAtCredential(parsed: ParsedURL): RuleResult {
  const triggered = parsed.username !== undefined;
  return {
    name: '@ Credential Trick',
    triggered,
    weight: 50,
    detail: triggered
      ? 'Credentials before @; the browser connects to the host after @'
      : undefined,
  };
}

/**
 * 8. @ credential trick with domain-like userinfo: `accounts.google.com@evil.com`
 * — the userinfo before @ looks like a domain, so the attacker is borrowing a
 * trusted domain's lookalike as the fake credential. Bonus on top of rule 2.
 *
 * Domain-like = contains a dot followed by a TLD-like suffix (2-6 letters)
 * at the end of the userinfo, e.g. `accounts.google.com`, `paypal.com`.
 */
const DOMAIN_LIKE_USERINFO_RE = /\.[a-zA-Z]{2,6}$/;

export function ruleAtCredentialDomainLike(parsed: ParsedURL): RuleResult {
  const triggered =
    parsed.username !== undefined && DOMAIN_LIKE_USERINFO_RE.test(parsed.username);
  return {
    name: '@ Credential Trick (domain-like userinfo)',
    triggered,
    weight: 15,
    detail: triggered
      ? `Userinfo "${parsed.username}" before @ looks like a domain; likely spoofing that domain`
      : undefined,
  };
}

/** 3. IP-as-Host: raw IPv4 or a decimal/hex/octal number (2130706433 = 127.0.0.1) */
export function ruleIPAsHost(parsed: ParsedURL): RuleResult {
  const host = parsed.host;
  const triggered =
    IPV4_RE.test(host) ||
    (/^\d+$/.test(host) && Number(host) <= MAX_IPV4_DECIMAL) ||
    /^0[xX][0-9a-fA-F]+$/.test(host) ||
    /^0[0-7]+$/.test(host);

  return {
    name: 'IP-as-Host',
    triggered,
    weight: 20,
    detail: triggered ? `Host is a raw IP address or numeric IP encoding: ${host}` : undefined,
  };
}

/** 4. Non-standard ports: normal web traffic is 80/443 */
export function ruleNonStandardPort(parsed: ParsedURL): RuleResult {
  if (!parsed.port) {
    return { name: 'Non-Standard Port', triggered: false, weight: 10 };
  }
  const port = Number(parsed.port);
  const expected = DEFAULT_PORTS[parsed.scheme];
  const triggered =
    Number.isFinite(port) && port !== (expected ?? 80) && port !== 80 && port !== 443;

  return {
    name: 'Non-Standard Port',
    triggered,
    weight: 10,
    detail: triggered ? `Unusual port ${parsed.port} for scheme ${parsed.scheme}` : undefined,
  };
}

/** 5. Excessive subdomains: login.microsoft.com.security-check.xyz is xyz, not microsoft */
export function ruleExcessiveSubdomains(parsed: ParsedURL): RuleResult {
  const labels = domainLabels(parsed.host);
  // Everything except the registrable domain (approx. last 2 labels) is subdomain.
  const subdomains = Math.max(0, labels.length - 2);
  const triggered = subdomains > MAX_SUBDOMAINS;

  return {
    name: 'Excessive Subdomains',
    triggered,
    weight: 15,
    detail: triggered ? `${subdomains} subdomains detected` : undefined,
  };
}

/** 6. High-abuse TLDs: .xyz, .top, .club, … frequently abused by phishing kits */
export function ruleHighAbuseTLD(parsed: ParsedURL): RuleResult {
  const labels = domainLabels(parsed.host);
  const tld = labels[labels.length - 1]?.toLowerCase();
  const triggered = tld !== undefined && HIGH_ABUSE_TLDS.has(tld);

  return {
    name: 'High-Abuse TLD',
    triggered,
    weight: 10,
    detail: triggered ? `TLD .${tld} is frequently abused` : undefined,
  };
}

/** 7. URL shorteners: bit.ly, tinyurl.com, … hide the destination until resolved */
export function ruleURLShortener(parsed: ParsedURL): RuleResult {
  const host = parsed.host.toLowerCase();
  const triggered =
    URL_SHORTENERS.has(host) ||
    [...URL_SHORTENERS].some((shortener) => host.endsWith('.' + shortener));

  return {
    name: 'URL Shortener',
    triggered,
    weight: 15,
    detail: triggered ? 'Shortened link hides the true destination' : undefined,
  };
}

/** All rules, in evaluation order. */
export const HEURISTIC_RULES = [
  ruleHomograph,
  ruleAtCredential,
  ruleIPAsHost,
  ruleNonStandardPort,
  ruleExcessiveSubdomains,
  ruleHighAbuseTLD,
  ruleURLShortener,
  ruleAtCredentialDomainLike,
] as const;

/** Run every heuristic rule against a parsed URL. */
export function runHeuristics(parsed: ParsedURL): RuleResult[] {
  return HEURISTIC_RULES.map((rule) => rule(parsed));
}
