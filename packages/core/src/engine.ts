/**
 * LinkGuard Core — scan engine.
 *
 * Orchestrates normalizer -> unwrapper -> heuristics -> scorer into a single
 * scan. Zero-DOM and zero-network: a user's URL is never sent anywhere.
 */

import { defang, normalize } from './normalizer';
import { parseURL, stripTracking, unwrapRedirect } from './unwrapper';
import { runHeuristics } from './heuristics';
import { scoreRules } from './scorer';
import { ParsedURL, RuleResult, ScanResult } from './types';

/**
 * Scan a URL string and return a complete risk assessment.
 *
 * Pipeline:
 *   1. refang + recursive-decode the input (defanged links made inspectable)
 *   2. strip tracking/query parameters
 *   3. unwrap open-redirect chains to the real destination
 *   4. run heuristic rules on the final destination
 *   5. score + severity
 */
export function scanURL(input: string): ScanResult {
  const refanged = defang(input);
  const normalized = normalize(input);
  const trackingStripped = stripTracking(normalized);
  const redirectUnwrapped = unwrapRedirect(trackingStripped);
  const parsed = parseURL(redirectUnwrapped.url);
  const rules = runHeuristics(parsed);
  const { score, severity } = scoreRules(rules);

  return {
    input,
    refanged,
    normalized,
    parsed,
    trackingStripped,
    redirectUnwrapped,
    rules,
    score,
    severity,
    safe: score < 20,
  };
}

/** Parsed URL accessor used by callers that only need the components. */
export function parse(input: string): ParsedURL {
  return parseURL(normalize(input));
}

/** Rule results accessor used by callers that only need the fired rules. */
export function rules(input: string): RuleResult[] {
  return scanURL(input).rules;
}