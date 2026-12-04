import { coerceSubordinateFlag } from '@/src/features/visitors/utils/guestFlags';
import type { VisitorLogEntry } from '@/src/features/history/types/accessLogs';

/** Read `is_subordinate` / camelCase / bare `subordinate` from a visitor-log payload. */
export function readVisitorLogSubordinateFlag(
  raw: Record<string, unknown> | VisitorLogEntry | null | undefined
): boolean {
  if (!raw) return false;
  const record = raw as Record<string, unknown>;
  return coerceSubordinateFlag(record.is_subordinate ?? record.isSubordinate ?? record.subordinate);
}

/** Normalize visitor-log rows so UI labels can trust a boolean `is_subordinate`. */
export function normalizeVisitorLogEntry(raw: unknown): VisitorLogEntry {
  const entry = (raw ?? {}) as VisitorLogEntry & Record<string, unknown>;
  return {
    ...entry,
    is_subordinate: readVisitorLogSubordinateFlag(entry),
  };
}

export function normalizeVisitorLogListItems(items: unknown[] | undefined): VisitorLogEntry[] {
  return (items ?? []).map(normalizeVisitorLogEntry);
}

/** Past / security history label: Guest vs Subordinate from the persisted flag. */
export function visitorAccessKindLabel(
  entry: Pick<VisitorLogEntry, 'is_subordinate'> | Record<string, unknown> | null | undefined
): 'Guest' | 'Subordinate' {
  return readVisitorLogSubordinateFlag(entry as Record<string, unknown>) ? 'Subordinate' : 'Guest';
}
