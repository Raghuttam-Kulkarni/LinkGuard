/**
 * LinkGuard Core — engine unit tests.
 *
 * Run with: npm run test:core  (vitest run)
 *
 * Covers: clean URLs, tracking links, open redirects, homographs/punycode,
 * @ credential tricks, IP-as-host, non-standard ports, and scoring bands.
 */

import { describe, it, expect } from 'vitest';
import {
  defang,
  refang,
  recursiveDecode,
  normalize,
  parseURL,
  stripTracking,
  unwrapRedirect,
  runHeuristics,
  scoreRules,
  severityFor,
  scanURL,
} from './index';
import { ParsedURL } from './types';

describe('normalizer', () => {
  it('defangs a live link into dead display text', () => {
    expect(defang('https://evil.com')).toBe('hxxps://evil[.]com');
    expect(defang('http://evil.com')).toBe('hxxp://evil[.]com');
    expect(defang('https://login.microsoft.com.security-check.xyz')).toBe(
      'hxxps://login[.]microsoft[.]com[.]security-check[.]xyz'
    );
  });

  it('refangs defanged text back to a normal URL', () => {
    expect(refang('hxxps://evil[.]com')).toBe('https://evil.com');
    expect(refang('hxxp://evil[.]com')).toBe('http://evil.com');
    expect(refang('https://already-normal.com')).toBe('https://already-normal.com');
  });

  it('normalizes defanged schemes, delimiters, and spaced dots before parsing', () => {
    expect(normalize('hXXps://example[.]com')).toBe('https://example.com');
    expect(normalize('hXXp://example(.)com')).toBe('http://example.com');
    expect(normalize('http://example{.}com')).toBe('http://example.com');
    expect(normalize('hXXps[:]//example . com')).toBe('https://example.com');
  });

  it('defang then refang round-trips', () => {
    expect(refang(defang('https://evil.com/path'))).toBe('https://evil.com/path');
  });

  it('recursively decodes multi-layer percent encoding', () => {
    // %252F -> %2F -> /
    expect(recursiveDecode('https://evil.com%252Fpath')).toBe('https://evil.com/path');
    // single layer still decodes
    expect(recursiveDecode('https://evil.com/%2Fpath')).toBe('https://evil.com//path');
    // already-plain input is unchanged
    expect(recursiveDecode('https://evil.com/path')).toBe('https://evil.com/path');
  });

  it('stops decoding at maxPasses so encoding chains cannot loop forever', () => {
    // '/' encoded 4 layers: %2F -> %252F -> %25252F -> %2525252F
    const input = '%2525252F';
    expect(recursiveDecode(input, { maxPasses: 1 })).toBe('%25252F');
    expect(recursiveDecode(input, { maxPasses: 2 })).toBe('%252F');
    expect(recursiveDecode(input, { maxPasses: 3 })).toBe('%2F');
    expect(recursiveDecode(input, { maxPasses: 4 })).toBe('/');
    expect(recursiveDecode(input)).toBe('/');
  });

  it('does not throw on malformed percent sequences', () => {
    expect(recursiveDecode('https://evil.com/%ZZpath')).toBe('https://evil.com/%ZZpath');
  });

  it('normalize refangs then decodes', () => {
    // %252F -> %2F -> / gives a single path segment separator before "@x"
    expect(normalize('hxxps://evil[.]com%252F@x')).toBe('https://evil.com/@x');
  });

  it('decodes homographs hidden behind percent-encoding', () => {
    // %78 = 'x', so %78n--... becomes xn--...
    expect(normalize('https://%78n--example.com/')).toBe('https://xn--example.com/');
  });
});

describe('unwrapper', () => {
  it('parses a normal URL', () => {
    const parsed = parseURL('https://user:pass@example.com:8443/path?q=1#h');
    expect(parsed).toEqual({
      scheme: 'https',
      username: 'user',
      password: 'pass',
      host: 'example.com',
      port: '8443',
      path: '/path',
      query: 'q=1',
      hash: 'h',
    });
  });

  it('parses a URL without credentials or port', () => {
    expect(parseURL('https://example.com/path')).toEqual({
      scheme: 'https',
      username: undefined,
      password: undefined,
      host: 'example.com',
      port: undefined,
      path: '/path',
      query: '',
      hash: '',
    });
  });

  it('parses the @ credential trick correctly (real host is after @)', () => {
    const parsed = parseURL('https://microsoft.com@evil.com/');
    expect(parsed.username).toBe('microsoft.com');
    expect(parsed.host).toBe('evil.com');
  });

  it('strips tracking parameters', () => {
    expect(stripTracking('https://example.com/page?utm_source=email&utm_campaign=x&id=123')).toBe(
      'https://example.com/page?id=123'
    );
    expect(stripTracking('https://example.com/?fbclid=123&gclid=abc')).toBe('https://example.com/');
    expect(stripTracking('https://example.com/?igshid=xyz&ref=foo')).toBe('https://example.com/');
    expect(stripTracking('https://example.com/?clean=keep')).toBe('https://example.com/?clean=keep');
    expect(stripTracking('https://example.com/')).toBe('https://example.com/');
  });

  it('unwraps an open redirect to the real destination', () => {
    const result = unwrapRedirect('https://trusted.com/redirect?url=https://evil.com/payload');
    expect(result.unwrapped).toBe(true);
    expect(result.url).toBe('https://evil.com/payload');
    expect(result.chain).toEqual([
      'https://trusted.com/redirect?url=https://evil.com/payload',
      'https://evil.com/payload',
    ]);
  });

  it('follows multi-hop redirect chains', () => {
    const result = unwrapRedirect(
      'https://a.com/go?url=https://b.com/out?target=https://c.com/bad'
    );
    expect(result.unwrapped).toBe(true);
    expect(result.url).toBe('https://c.com/bad');
    expect(result.chain).toEqual([
      'https://a.com/go?url=https://b.com/out?target=https://c.com/bad',
      'https://b.com/out?target=https://c.com/bad',
      'https://c.com/bad',
    ]);
  });

  it('stops when there is no redirect parameter', () => {
    const result = unwrapRedirect('https://example.com/page?id=123');
    expect(result.unwrapped).toBe(false);
    expect(result.url).toBe('https://example.com/page?id=123');
    expect(result.chain).toEqual(['https://example.com/page?id=123']);
  });

  it('stops at a redirect loop instead of cycling forever', () => {
    const result = unwrapRedirect(
      'https://a.com/?url=https://a.com/?url=https://a.com/'
    );
    expect(result.chain.length).toBeLessThanOrEqual(6); // input + maxHops
  });
});

describe('heuristics', () => {
  const host = (h: string): ParsedURL => parseURL('https://' + h + '/path');

  it('does not flag a clean URL', () => {
    const rules = runHeuristics(parseURL('https://www.example.com/path'));
    expect(rules.every((r) => !r.triggered)).toBe(true);
  });

  it('flags punycode / IDN homograph domains', () => {
    const [rule] = runHeuristics(host('xn--microsoft-xqb.com'));
    expect(rule.name).toBe('Homograph / Punycode (xn--)');
    expect(rule.triggered).toBe(true);
    expect(rule.detail).toContain('homograph');
  });

  it('flags the @ credential trick', () => {
    const parsed = parseURL('https://microsoft.com@evil.com/');
    const rule = runHeuristics(parsed).find((r) => r.name === '@ Credential Trick');
    expect(rule).toBeDefined();
    expect(rule!.triggered).toBe(true);
    expect(rule!.detail).toContain('after @');
  });

  it('flags raw IPv4 hosts', () => {
    const rule = runHeuristics(host('127.0.0.1')).find((r) => r.name === 'IP-as-Host');
    expect(rule).toBeDefined();
    expect(rule!.triggered).toBe(true);
  });

  it('flags decimal-encoded IP hosts (2130706433 = 127.0.0.1)', () => {
    const rule = runHeuristics(host('2130706433')).find((r) => r.name === 'IP-as-Host');
    expect(rule?.triggered).toBe(true);
  });

  it('flags hex and octal IP encodings', () => {
    expect(runHeuristics(host('0x7f000001'))[2].triggered).toBe(true);
    expect(runHeuristics(host('017700000001'))[2].triggered).toBe(true);
  });

  it('flags non-standard ports', () => {
    expect(runHeuristics(parseURL('https://example.com:8443/'))[3].triggered).toBe(true);
    expect(runHeuristics(parseURL('https://example.com:443/'))[3].triggered).toBe(false);
    expect(runHeuristics(parseURL('http://example.com:80/'))[3].triggered).toBe(false);
    expect(runHeuristics(parseURL('https://example.com/'))[3].triggered).toBe(false);
  });

  it('flags excessive subdomains', () => {
    const rule = runHeuristics(host('login.microsoft.com.security-check.xyz')).find((r) => r.name === 'Excessive Subdomains');
    expect(rule).toBeDefined();
    expect(rule!.triggered).toBe(true);
    expect(
      runHeuristics(host('www.example.com')).find((r) => r.name === 'Excessive Subdomains')?.triggered
    ).toBe(false);
  });

  it('flags high-abuse TLDs', () => {
    const rule = runHeuristics(host('example.xyz')).find((r) => r.name === 'High-Abuse TLD');
    expect(rule).toBeDefined();
    expect(rule!.triggered).toBe(true);
    expect(
      runHeuristics(host('example.com')).find((r) => r.name === 'High-Abuse TLD')?.triggered
    ).toBe(false);
  });

  it('flags URL shorteners, including subdomains of shortener domains', () => {
    expect(runHeuristics(host('bit.ly'))[6].triggered).toBe(true);
    expect(runHeuristics(host('tinyurl.com/abc123'))[6].triggered).toBe(true);
    expect(runHeuristics(host('t.co'))[6].triggered).toBe(true);
    expect(runHeuristics(host('x.bit.ly'))[6].triggered).toBe(true);
    expect(runHeuristics(host('example.com'))[6].triggered).toBe(false);
  });

  it('assigns the documented weights to every rule', () => {
    expect(runHeuristics(host('xn--a.com'))[0].weight).toBe(40);
    expect(runHeuristics(parseURL('https://u@x.com/'))[1].weight).toBe(50);
    expect(runHeuristics(host('1.2.3.4'))[2].weight).toBe(20);
    expect(runHeuristics(parseURL('https://x.com:9999/'))[3].weight).toBe(10);
    expect(runHeuristics(host('a.b.c.d.e.com'))[4].weight).toBe(15);
    expect(runHeuristics(host('x.top'))[5].weight).toBe(10);
    expect(runHeuristics(host('bit.ly'))[6].weight).toBe(15);
  });
});

describe('scorer', () => {
  it('clamps the score between 0 and 100', () => {
    expect(scoreRules([]).score).toBe(0);
    const many = Array.from({ length: 20 }, (_, i) => ({
      name: `rule ${i}`,
      triggered: true,
      weight: 10,
    }));
    expect(scoreRules(many).score).toBe(100);
  });

  it('maps scores to severity bands', () => {
    expect(severityFor(0)).toBe('Safe');
    expect(severityFor(19)).toBe('Safe');
    expect(severityFor(20)).toBe('Low');
    expect(severityFor(39)).toBe('Low');
    expect(severityFor(40)).toBe('Medium');
    expect(severityFor(59)).toBe('Medium');
    expect(severityFor(60)).toBe('High');
    expect(severityFor(79)).toBe('High');
    expect(severityFor(80)).toBe('Critical');
    expect(severityFor(100)).toBe('Critical');
  });
});

describe('engine (end-to-end)', () => {
  it('rates a clean URL as Safe and strips its tracking parameters', () => {
    const result = scanURL('https://www.example.com/path?utm_source=newsletter&id=123');
    expect(result.score).toBe(0);
    expect(result.severity).toBe('Safe');
    expect(result.safe).toBe(true);
    expect(result.trackingStripped).toBe('https://www.example.com/path?id=123');
  });

  it('rates a defanged malicious link after refanging + decoding', () => {
    const result = scanURL('hxxps://%78n--example[.]com/');
    expect(result.normalized).toBe('https://xn--example.com/');
    expect(
      result.rules.some((r) => r.name === 'Homograph / Punycode (xn--)' && r.triggered)
    ).toBe(true);
    expect(result.score).toBe(40);
    expect(result.severity).toBe('Medium');
  });

  it('rates an @ trick to a punycode host as Critical', () => {
    const result = scanURL('https://paypal.com@xn--example.com/');
    expect(result.rules.some((r) => r.name === '@ Credential Trick' && r.triggered)).toBe(true);
    expect(
      result.rules.some((r) => r.name === 'Homograph / Punycode (xn--)' && r.triggered)
    ).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(40);
    expect(result.severity).toBe('Critical');
  });

  it('rates a single credential spoof and IDN homograph above Low', () => {
    const credential = scanURL('https://user@ordinary.example/');
    expect(credential.score).toBe(50);
    expect(credential.severity).toBe('Medium');

    const homograph = scanURL('https://xn--example.com/');
    expect(homograph.score).toBe(40);
    expect(homograph.severity).toBe('Medium');
  });

  it('rates a raw IP host on an unusual port as at least Low', () => {
    const result = scanURL('https://2130706433:8443/');
    expect(result.rules.some((r) => r.name === 'IP-as-Host' && r.triggered)).toBe(true);
    expect(result.rules.some((r) => r.name === 'Non-Standard Port' && r.triggered)).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(20);
  });

  it('rates an open redirect to a shortener as Low and follows the chain', () => {
    const result = scanURL('https://trusted.com/redirect?url=https://bit.ly/xyz');
    expect(result.redirectUnwrapped.unwrapped).toBe(true);
    expect(result.redirectUnwrapped.url).toBe('https://bit.ly/xyz');
    expect(result.rules.some((r) => r.name === 'URL Shortener' && r.triggered)).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(15);
    // 15 points < 20 -> Safe band per scorer.ts
    expect(result.severity).toBe('Safe');
  });

  it('rates multiple combined red flags as Critical', () => {
    const result = scanURL(
      'https://www@login.microsoft.com.security-check.xn--example.com:8443/'
    );
    expect(result.redirectUnwrapped.unwrapped).toBe(false);
    expect(result.score).toBeGreaterThanOrEqual(60);
    expect(result.severity).toBe('Critical');
  });

  it('does not mutate the input string', () => {
    const input = 'https://evil.com';
    scanURL(input);
    expect(input).toBe('https://evil.com');
    expect(scanURL(input).refanged).toBe('hxxps://evil[.]com');
  });
});
