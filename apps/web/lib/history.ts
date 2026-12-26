/**
 * LinkGuard Web — local-only scan history.
 *
 * Scan results are persisted in `localStorage` and NEVER sent to any server.
 * The list is capped at the 20 most recent scans so `localStorage` stays small.
 */

import type { Severity } from '@linkguard/core';

export const HISTORY_STORAGE_KEY = 'linkguard:scan-history';
export const MAX_HISTORY_ENTRIES = 20;

export interface HistoryEntry {
  id: string;
  timestamp: number;
  input: string;
  refanged: string;
  score: number;
  severity: Severity;
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Load up to the 20 most recent history entries, newest first. */
export function loadHistory(): HistoryEntry[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const entries = parsed
      .filter(isHistoryEntry)
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, MAX_HISTORY_ENTRIES);
    if (entries.length !== parsed.length) {
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(entries));
      } catch {
        // History remains readable in memory if storage is unavailable.
      }
    }
    return entries;
  } catch {
    // Corrupt storage — treat as empty rather than crashing the inspector.
    return [];
  }
}

/** Persist a new scan entry at the top of the history, capped at 20 entries. */
export function saveHistoryEntry(
  entry: Omit<HistoryEntry, 'id'>,
): HistoryEntry {
  const next: HistoryEntry = { ...entry, id: generateId() };
  const current = loadHistory();
  try {
    localStorage.setItem(
      HISTORY_STORAGE_KEY,
      JSON.stringify([next, ...current].slice(0, MAX_HISTORY_ENTRIES)),
    );
  } catch {
    // Scanning still works when local storage is full or disabled.
  }
  return next;
}

/** Wipe all scan history from localStorage immediately. */
export function clearHistory(): void {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY);
  } catch {
    // Ignore unavailable local storage.
  }
}

function isHistoryEntry(e: unknown): e is HistoryEntry {
  if (!e || typeof e !== 'object') return false;
  const r = e as Record<string, unknown>;
  return (
    typeof r.id === 'string' &&
    typeof r.timestamp === 'number' &&
    typeof r.input === 'string' &&
    typeof r.refanged === 'string' &&
    typeof r.score === 'number' &&
    (r.severity === 'Safe' ||
      r.severity === 'Low' ||
      r.severity === 'Medium' ||
      r.severity === 'High' ||
      r.severity === 'Critical')
  );
}
