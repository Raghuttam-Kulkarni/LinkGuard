/**
 * LinkGuard Core — public API.
 *
 * Importable by apps/web and apps/extension via the @linkguard/core workspace.
 */

// Normalizer
export { defang, refang, recursiveDecode, normalize } from './normalizer';

// Types
export type {
  ParsedURL,
  RuleResult,
  Severity,
  ScanResult,
  RedirectUnwrapResult,
} from './types';

// Unwrapper / parser
export {
  parseURL,
  serializeURL,
  parseQuery,
  buildQuery,
  stripTracking,
  unwrapRedirect,
  MAX_DECODE_PASSES,
} from './unwrapper';

// Heuristics
export { runHeuristics, HEURISTIC_RULES } from './heuristics';

// Scorer
export { scoreRules, severityFor } from './scorer';

// Engine
export { scanURL, parse, rules } from './engine';