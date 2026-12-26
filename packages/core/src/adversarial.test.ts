/**
 * LinkGuard Core — adversarial edge-case tests.
 *
 * These fixtures exercise attacker obfuscation techniques against the scanning
 * engine: defanged links, multi-layer percent-encoding, redirect chains, IDN
 * homographs / mixed-script domains, @ credential tricks, numeric IP
 * obfuscation, unusual ports, and tracking-parameter stripping.
 *
 * Zero-DOM and zero-network: pure string logic in Node.js. No browser APIs,
 * no network requests.
 *
 * Run with: npm run test:core  (vitest run)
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
  scanURL,
} from './index';
import { ParsedURL } from './types';

const host = (h: string): ParsedURL => parseURL('https://' + h + '/path');

describe('adversarial: defanged inputs', () => {
  it('normalizes parenthesized, braced, and colon defang variants', () => {
    expect(normalize('hXXp://example(.)com')).toBe('http://example.com');
    expect(normalize('https://example{.}com')).toBe('https://example.com');
    expect(normalize('hXXps[:]//example . com')).toBe('https://example.com');
  });
  it('refangs hxxps / hxxp defanged links back to live URLs', () => {
    expect(refang('hxxps://example[.]com/login')).toBe(
      'https://example.com/login'
    );
    expect(refang('hxxp://192.0.2.1/admin')).toBe('http://192.0.2.1/admin');
  });

  it('defang then refang round-trips for defanged fixtures', () => {
    expect(refang(defang('https://example.com/login'))).toBe(
      'https://example.com/login'
    );
    expect(refang(defang('http://192.0.2.1/admin'))).toBe(
      'http://192.0.2.1/admin'
    );
  });

  it('scans a defanged clean link as Safe', () => {
    const result = scanURL('hxxps://example[.]com/login');
    expect(result.normalized).toBe('https://example.com/login');
    expect(result.score).toBe(0);
    expect(result.severity).toBe('Safe');
    expect(result.safe).toBe(true);
  });

  it('still flags an IP host hidden behind a defanged link', () => {
    const result = scanURL('hxxp://192.0.2.1/admin');
    expect(result.normalized).toBe('http://192.0.2.1/admin');
    expect(
      result.rules.some((r) => r.name === 'IP-as-Host' && r.triggered)
    ).toBe(true);
    expect(result.score).toBe(20);
    expect(result.severity).toBe('Low');
    expect(result.safe).toBe(false);
  });
});
describe('adversarial: multi-layer percent-encoding', () => {
  it('decodes 3, 4, and 5 encoding layers (%25252F ... -> /)', () => {
    // 3 layers: %25252F -> %252F -> %2F -> /
    expect(recursiveDecode('https://evil.com%25252Fpath')).toBe(
      'https://evil.com/path'
    );
    // 4 layers: %2525252F -> ... -> /
    expect(recursiveDecode('https://evil.com%2525252Fpath')).toBe(
      'https://evil.com/path'
    );
    // 5 layers: %252525252F -> ... -> / (default maxPasses = 5)
    expect(recursiveDecode('https://evil.com%252525252Fpath')).toBe(
      'https://evil.com/path'
    );
  });

  it('already-plain and single-layer input still decode correctly', () => {
    expect(recursiveDecode('https://evil.com/path')).toBe(
      'https://evil.com/path'
    );
    expect(recursiveDecode('https://evil.com/%2Fpath')).toBe(
      'https://evil.com//path'
    );
  });

  it('stops at maxPasses so an encoding chain cannot loop forever (runaway guard)', () => {
    // 6 layers: %25 x5 + 2F. Five passes leaves one layer undecoded (%2F).
    const sixLayers = '%25252525252F';
    const capped = recursiveDecode(sixLayers, { maxPasses: 5 });
    expect(capped).toBe('%2F');
    expect(capped).toContain('%'); // runaway stopped before full decode
    // Default cap (5) behaves the same: the chain is never fully decoded.
    expect(recursiveDecode(sixLayers)).toBe('%2F');
  });

  it('an encoded @ still exposes the credential trick after normalization', () => {
    // %2540 -> %40 -> @
    expect(normalize('https://evil.com%2540target.com/')).toBe(
      'https://evil.com@target.com/'
    );
    const rules = runHeuristics(
      parseURL(normalize('https://evil.com%2540target.com/'))
    );
    expect(
      rules.some((r) => r.name === '@ Credential Trick' && r.triggered)
    ).toBe(true);
  });
});

describe('adversarial: chained redirects', () => {
  it('unwraps redirect-param chains to the final destination', () => {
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

  it('follows a chain where every hop is on a trusted-looking domain', () => {
    const result = unwrapRedirect(
      'https://trusted.com/redirect?url=https://trusted.com/out?next=https://evil.com/payload'
    );
    expect(result.unwrapped).toBe(true);
    expect(result.url).toBe('https://evil.com/payload');
    expect(result.chain.length).toBe(3);
  });

  it('scans the final destination of a chained redirect end-to-end', () => {
    const result = scanURL(
      'https://a.com/go?url=https://b.com/out?target=https://xn--example.com/bad'
    );
    expect(result.redirectUnwrapped.unwrapped).toBe(true);
    expect(result.redirectUnwrapped.url).toBe('https://xn--example.com/bad');
    expect(result.rules.find((r) => r.name === 'Homograph / Punycode (xn--)')?.triggered).toBe(true);
    expect(result.score).toBe(40);
    expect(result.severity).toBe('Medium');
  });

  it('stops at a redirect loop instead of cycling forever', () => {
    const result = unwrapRedirect(
      'https://a.com/?url=https://a.com/?url=https://a.com/?url=https://a.com/'
    );
    expect(result.chain.length).toBeLessThanOrEqual(6); // input + maxHops
  });
});
describe('adversarial: IDN homograph and punycode', () => {
  it('flags punycode (xn--) IDN hosts', () => {
    const rule = runHeuristics(host('xn--n8j.com'))[0];
    expect(rule.name).toBe('Homograph / Punycode (xn--)');
    expect(rule.triggered).toBe(true);
    expect(rule.detail).toContain('homograph');
  });

  it('flags percent-encoded punycode after normalization', () => {
    // %78 = 'x': %78n--... -> xn--...
    const parsed = parseURL(normalize('https://%78n--microsoft.com/'));
    expect(parsed.host).toBe('xn--microsoft.com');
    expect(
      runHeuristics(parsed).some(
        (r) => r.name === 'Homograph / Punycode (xn--)' && r.triggered
      )
    ).toBe(true);
  });

  it('rates an IDN homograph link as Medium end-to-end', () => {
    const result = scanURL('https://xn--n8j.com/login');
    expect(
      result.rules.some(
        (r) => r.name === 'Homograph / Punycode (xn--)' && r.triggered
      )
    ).toBe(true);
    expect(result.score).toBe(40);
    expect(result.severity).toBe('Medium');
  });

  it('does not flag a plain ASCII domain', () => {
    const rules = runHeuristics(host('example.com'));
    expect(rules.every((r) => !r.triggered)).toBe(true);
  });

  it('raw mixed-script Unicode hosts are a known gap (not punycode-encoded)', () => {
    // Cyrillic "а" (U+0430) instead of Latin "a": never encoded as xn-- here,
    // so the homograph rule does not fire. See docs/THREAT_MODEL.md.
    const cyrillicA = '\u0430'; // Cyrillic small letter a (lookalike of Latin "a")
    const parsed = parseURL(`https://${cyrillicA}aypal.com/`);
    expect(parsed.host).toContain(cyrillicA);
    const rule = runHeuristics(parsed).find(
      (r) => r.name === 'Homograph / Punycode (xn--)'
    );
    expect(rule?.triggered).toBe(false);
  });
});

describe('adversarial: @ credential trick', () => {
  it('parses accounts.google.com@attacker.example (real host is after @)', () => {
    const parsed = parseURL('https://accounts.google.com@attacker.example/');
    expect(parsed.username).toBe('accounts.google.com');
    expect(parsed.host).toBe('attacker.example');
  });

  it('flags the @ credential trick with weight 50', () => {
    const rule = runHeuristics(
      parseURL('https://accounts.google.com@attacker.example/')
    ).find((r) => r.name === '@ Credential Trick');
    expect(rule).toBeDefined();
    expect(rule!.triggered).toBe(true);
    expect(rule!.weight).toBe(50);
  });

  it('adds 15 points when credential userinfo looks like a domain', () => {
    const result = scanURL('https://accounts.google.com@example.com/');
    const bonus = result.rules.find((r) => r.name === '@ Credential Trick (domain-like userinfo)');
    expect(bonus?.triggered).toBe(true);
    expect(bonus?.weight).toBe(15);
    expect(result.score).toBe(65);
    expect(result.severity).toBe('High');
  });

  it('rates an @ trick to a lookalike domain as High end-to-end', () => {
    const result = scanURL('https://accounts.google.com@attacker.example/');
    expect(
      result.rules.some((r) => r.name === '@ Credential Trick' && r.triggered)
    ).toBe(true);
    expect(result.score).toBe(65);
    expect(result.severity).toBe('High');
    expect(result.safe).toBe(false);
  });
});

describe('adversarial: IP obfuscation and unusual ports', () => {
  it('flags raw IPv4 hosts', () => {
    const rule = runHeuristics(host('192.0.2.1')).find(
      (r) => r.name === 'IP-as-Host'
    );
    expect(rule?.triggered).toBe(true);
  });

  it('flags decimal-encoded IP hosts (2130706433 = 127.0.0.1)', () => {
    const rule = runHeuristics(host('2130706433')).find(
      (r) => r.name === 'IP-as-Host'
    );
    expect(rule?.triggered).toBe(true);
  });

  it('flags decimal and hex IPv4 obfuscation examples', () => {
    for (const url of ['http://3232235777/', 'http://0xc0a80001/']) {
      const result = scanURL(url);
      expect(result.rules.find((r) => r.name === 'IP-as-Host')?.triggered).toBe(true);
      expect(result.score).toBeGreaterThanOrEqual(20);
    }
  });

  it('flags hex-encoded IP hosts (0x7f000001 = 127.0.0.1)', () => {
    const rule = runHeuristics(host('0x7f000001')).find(
      (r) => r.name === 'IP-as-Host'
    );
    expect(rule?.triggered).toBe(true);
  });

  it('flags octal-encoded IP hosts', () => {
    const rule = runHeuristics(host('017700000001')).find(
      (r) => r.name === 'IP-as-Host'
    );
    expect(rule?.triggered).toBe(true);
  });

  it('flags unusual ports :8443 and :9000', () => {
    expect(
      runHeuristics(parseURL('https://example.com:8443/'))[3].triggered
    ).toBe(true);
    expect(
      runHeuristics(parseURL('https://example.com:9000/'))[3].triggered
    ).toBe(true);
  });

  it('does not flag standard ports 80/443 or missing ports', () => {
    expect(
      runHeuristics(parseURL('https://example.com:443/'))[3].triggered
    ).toBe(false);
    expect(
      runHeuristics(parseURL('http://example.com:80/'))[3].triggered
    ).toBe(false);
    expect(runHeuristics(parseURL('https://example.com/'))[3].triggered).toBe(
      false
    );
  });

  it('rates raw IP + unusual port as Low end-to-end', () => {
    const result = scanURL('https://2130706433:8443/');
    expect(
      result.rules.some((r) => r.name === 'IP-as-Host' && r.triggered)
    ).toBe(true);
    expect(
      result.rules.some((r) => r.name === 'Non-Standard Port' && r.triggered)
    ).toBe(true);
    expect(result.score).toBe(30);
    expect(result.severity).toBe('Low');
  });
});

describe('adversarial: tracking parameters', () => {
  it('strips trackers while preserving legitimate query params', () => {
    expect(
      stripTracking(
        'https://example.com/page?utm_source=email&utm_campaign=x&id=123&session=abc'
      )
    ).toBe('https://example.com/page?id=123&session=abc');
    expect(stripTracking('https://example.com/?fbclid=123&gclid=abc')).toBe(
      'https://example.com/'
    );
    expect(stripTracking('https://example.com/?igsh=xyz&ref=foo')).toBe(
      'https://example.com/'
    );
    expect(stripTracking('https://example.com/?clean=keep')).toBe(
      'https://example.com/?clean=keep'
    );
    expect(stripTracking('https://example.com/')).toBe('https://example.com/');
  });

  it('rates a clean URL with tracking params as Safe end-to-end', () => {
    const result = scanURL(
      'https://www.example.com/path?utm_source=newsletter&utm_medium=email&id=123&session=abc'
    );
    expect(result.score).toBe(0);
    expect(result.severity).toBe('Safe');
    expect(result.safe).toBe(true);
    expect(result.trackingStripped).toBe(
      'https://www.example.com/path?id=123&session=abc'
    );
  });
});
