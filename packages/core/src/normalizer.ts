/**
 * LinkGuard Core — URL normalizer.
 *
 * Defanging / refanging for safe display, and recursive percent-decoding so
 * attackers cannot hide characters behind multiple encoding layers.
 *
 * No DOM, no network. Pure string logic, safe in Node.js.
 */

const SCHEME_RE = /^https?:\/\//i;
const DEFANGED_SCHEME_RE = /^hxxps?:\/\//i;

/**
 * Convert a live link into dead display text:
 *   https://evil.com  ->  hxxps://evil[.]com
 *
 * Nobody can accidentally click a defanged link in a chat, email, or report.
 */
export function defang(input: string): string {
  return input
    .replace(SCHEME_RE, (scheme) => scheme.toLowerCase().replace('http', 'hxxp'))
    .replace(/\./g, '[.]');
}

/**
 * Safely convert defanged text back into a normal URL string for inspection:
 *   hxxps://evil[.]com  ->  https://evil.com
 *
 * The refanged string is never opened by this package; it is only inspected.
 */
export function refang(input: string): string {
  return input
    .replace(DEFANGED_SCHEME_RE, (scheme) => scheme.toLowerCase().replace('hxxp', 'http'))
    .replace(/\[\.\]/g, '.');
}

/**
 * Percent-decode layer by layer until the string stops changing or maxPasses
 * is reached. Attackers use chains like %252F -> %2F -> / to smuggle
 * characters past single-pass filters.
 *
 * maxPasses caps the work so an attacker cannot trap the engine in a loop.
 */
export function recursiveDecode(
  input: string,
  options: { maxPasses?: number } = {}
): string {
  const maxPasses = options.maxPasses ?? 5;
  let current = input;
  for (let i = 0; i < maxPasses; i++) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(current);
    } catch {
      // Malformed percent sequence (e.g. "%ZZ") — stop decoding here.
      break;
    }
    if (decoded === current) break; // no change this pass
    current = decoded;
  }
  return current;
}

/**
 * Convenience: refang a possibly-defanged input, then recursively decode it
 * so heuristics always inspect the real, final characters.
 */
export function normalize(
  input: string,
  options: { maxPasses?: number } = {}
): string {
  return recursiveDecode(refang(input), options);
}