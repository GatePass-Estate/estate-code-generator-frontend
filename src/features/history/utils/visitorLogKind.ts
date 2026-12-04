import {
  coerceSubordinateFlag,
  isSubordinateGuest,
} from '@/src/features/visitors/utils/guestFlags';
import type { Guest } from '@/src/features/visitors/types/guests';
import type {
  VisitorLogEntry,
  VisitorLogListResponse,
} from '@/src/features/history/types/accessLogs';

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Collapse whitespace / case so visitor_fullname can match guest_name. */
export function normalizePersonName(value: unknown): string {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** Read `is_subordinate` / camelCase / bare `subordinate` from a visitor-log payload. */
export function readVisitorLogSubordinateFlag(
  raw: Record<string, unknown> | VisitorLogEntry | null | undefined
): boolean {
  if (!raw) return false;
  const record = raw as Record<string, unknown>;
  if (coerceSubordinateFlag(record.is_subordinate ?? record.isSubordinate ?? record.subordinate)) {
    return true;
  }

  // Some payloads nest the flag under guest / visitor / code objects.
  for (const key of ['guest', 'visitor', 'code', 'data'] as const) {
    const nested = asRecord(record[key]);
    if (
      nested &&
      coerceSubordinateFlag(nested.is_subordinate ?? nested.isSubordinate ?? nested.subordinate)
    ) {
      return true;
    }
  }

  return false;
}

/** Normalize visitor-log rows so UI labels can trust a boolean `is_subordinate`. */
export function normalizeVisitorLogEntry(raw: unknown): VisitorLogEntry {
  const entry = (raw ?? {}) as VisitorLogEntry & Record<string, unknown>;
  return {
    ...entry,
    is_subordinate: readVisitorLogSubordinateFlag(entry),
  };
}

function normalizeVisitorLogEntryWithHint(
  raw: unknown,
  hint: { is_subordinate?: boolean } | undefined
): VisitorLogEntry {
  const entry = normalizeVisitorLogEntry(raw);
  if (entry.is_subordinate === true) return entry;
  if (hint?.is_subordinate !== undefined) {
    return { ...entry, is_subordinate: hint.is_subordinate };
  }
  return entry;
}

export function normalizeVisitorLogListItems(items: unknown[] | undefined): VisitorLogEntry[] {
  return (items ?? []).map(normalizeVisitorLogEntry);
}

/**
 * visitorlog responses sometimes nest the page under `data` or use `results`
 * instead of `items`. Normalize before mapping rows.
 */
export function unwrapVisitorLogListPayload(
  data: unknown,
  params?: { page?: number; limit?: number; is_subordinate?: boolean }
): VisitorLogListResponse {
  const root = asRecord(data) ?? {};
  const nested = asRecord(root.data) ?? root;
  const rawItems = nested.items ?? nested.results ?? nested.data;
  const items = Array.isArray(rawItems) ? rawItems : [];

  return {
    ...(nested as VisitorLogListResponse),
    page: Number(nested.page ?? params?.page ?? 1) || 1,
    limit: Number(nested.limit ?? params?.limit ?? 20) || 20,
    total: Number(nested.total ?? items.length) || 0,
    items: items.map((item) =>
      normalizeVisitorLogEntryWithHint(item, { is_subordinate: params?.is_subordinate })
    ),
  };
}

/** Build a lowercase name set from saved subordinate guests. */
export function subordinateGuestNameSet(
  guests: (
    | (Pick<Guest, 'guest_name' | 'is_subordinate'> & { is_deleted?: boolean | null })
    | null
    | undefined
  )[]
): Set<string> {
  const names = new Set<string>();
  for (const guest of guests) {
    if (!guest || guest.is_deleted) continue;
    if (!isSubordinateGuest(guest)) continue;
    const name = normalizePersonName(guest.guest_name);
    if (name) names.add(name);
  }
  return names;
}

/**
 * visitorlog/me often omits `is_subordinate`. If the visitor appears on the
 * subordinate list, treat the history row as subordinate.
 */
export function enrichVisitorLogsWithSubordinateNames(
  logs: VisitorLogEntry[],
  subordinateNames: Set<string> | Iterable<string>
): VisitorLogEntry[] {
  const names = subordinateNames instanceof Set ? subordinateNames : new Set(subordinateNames);
  if (names.size === 0) return logs;

  return logs.map((entry) => {
    if (readVisitorLogSubordinateFlag(entry)) {
      return { ...entry, is_subordinate: true };
    }
    const visitorName = normalizePersonName(entry.visitor_fullname);
    if (visitorName && names.has(visitorName)) {
      return { ...entry, is_subordinate: true };
    }
    return { ...entry, is_subordinate: false };
  });
}

/** Past / security history label: Guest vs Subordinate from the persisted flag. */
export function visitorAccessKindLabel(
  entry: Pick<VisitorLogEntry, 'is_subordinate'> | Record<string, unknown> | null | undefined
): 'Guest' | 'Subordinate' {
  return readVisitorLogSubordinateFlag(entry as Record<string, unknown>) ? 'Subordinate' : 'Guest';
}
