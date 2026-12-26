/**
 * LinkGuard Core — risk scorer.
 *
 * Sums the weights of every triggered heuristic rule, clamps the result to
 * 0-100, and maps it to a severity band:
 *   0 - 19   Safe
 *   20 - 39  Low
 *   40 - 59  Medium
 *   60 - 79  High
 *   80 - 100 Critical
 */

import { RuleResult, Severity } from './types';

const MAX_SCORE = 100;

/** Severity band boundaries (inclusive lower bound, checked high to low). */
const SEVERITY_BOUNDARIES: [number, Severity][] = [
  [80, 'Critical'],
  [60, 'High'],
  [40, 'Medium'],
  [20, 'Low'],
  [0, 'Safe'],
];

export function severityFor(score: number): Severity {
  for (const [threshold, severity] of SEVERITY_BOUNDARIES) {
    if (score >= threshold) return severity;
  }
  return 'Safe';
}

/**
 * Add up triggered rule weights and clamp to [0, 100].
 */
export function scoreRules(rules: RuleResult[]): { score: number; severity: Severity } {
  let total = 0;
  for (const rule of rules) {
    if (rule.triggered) total += rule.weight;
  }
  const score = Math.min(MAX_SCORE, Math.max(0, total));
  return { score, severity: severityFor(score) };
}
