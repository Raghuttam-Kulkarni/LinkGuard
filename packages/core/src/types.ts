/**
 * LinkGuard Core — shared types.
 *
 * Zero-DOM / zero-network: every type here is pure data. No browser APIs,
 * no network types. Everything is serializable and safe to handle in Node.js.
 */

export type Severity = 'Safe' | 'Low' | 'Medium' | 'High' | 'Critical';

export interface RuleResult {
  /** Human-readable rule name, e.g. "IP-as-Host". */
  name: string;
  /** Whether the rule fired for the scanned URL. */
  triggered: boolean;
  /** Points added to the risk score when triggered. */
  weight: number;
  /** Short explanation of why the rule fired (undefined when not triggered). */
  detail?: string;
}

export interface ParsedURL {
  scheme: string;           // lowercase, without trailing colon, e.g. "https"
  username: string | undefined;
  password: string | undefined;
  host: string;             // hostname or IP, without port
  port: string | undefined; // raw port string, e.g. "8443"
  path: string;             // starts with "/"
  query: string;            // without leading "?"
  hash: string;             // without leading "#"
}

export interface RedirectUnwrapResult {
  url: string;              // final destination after unwrapping
  chain: string[];          // every hop observed, starting with the input
  unwrapped: boolean;       // true if at least one redirect hop was followed
}

export interface URLAnalysis {
  input: string;
  refanged: string;
  normalized: string;
  parsed: ParsedURL;
  trackingStripped: string;
  redirectUnwrapped: RedirectUnwrapResult;
  rules: RuleResult[];
}

export interface ScanResult {
  input: string;
  refanged: string;
  normalized: string;
  parsed: ParsedURL;
  trackingStripped: string;
  redirectUnwrapped: RedirectUnwrapResult;
  rules: RuleResult[];
  score: number;            // 0 - 100
  severity: Severity;
  safe: boolean;            // score < 20
}