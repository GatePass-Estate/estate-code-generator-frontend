import {
  coerceExplicitSubordinateFlag,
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

/** Role/category labels that must never be persisted or shown as a person name. */
const VISITOR_ROLE_LABEL_NAMES = new Set([
  'subordinate',
  'guest',
  'visitor',
  'resident',
  'security',
  'guard',
  'unknown user',
]);

/** True when a string is a role label (e.g. "Subordinate"), not a person's name. */
export function isVisitorRoleLabelName(value: unknown): boolean {
  const normalized = normalizePersonName(value);
  return Boolean(normalized) && VISITOR_ROLE_LABEL_NAMES.has(normalized);
}

/** Prefer a real person name; drop role-label fallbacks like "Subordinate" / "Guest". */
export function sanitizeVisitorPersonName(value: unknown): string {
  const trimmed = String(value ?? '').trim();
  if (!trimmed || isVisitorRoleLabelName(trimmed)) return '';
  return trimmed;
}

function readFlagFromRecord(record: Record<string, unknown>): boolean | null {
  for (const key of ['is_subordinate', 'isSubordinate', 'subordinate'] as const) {
    if (!(key in record)) continue;
    const parsed = coerceExplicitSubordinateFlag(record[key]);
    if (parsed !== null) return parsed;
  }
  return null;
}

/**
 * Explicit subordinate flag from a visitor-log payload.
 * `null` when the API omitted it — callers may then use a list-filter hint.
 */
export function readExplicitVisitorLogSubordinateFlag(
  raw: Record<string, unknown> | VisitorLogEntry | null | undefined
): boolean | null {
  if (!raw) return null;
  const record = raw as Record<string, unknown>;
  const top = readFlagFromRecord(record);
  if (top !== null) return top;

  for (const key of ['guest', 'visitor', 'code', 'data'] as const) {
    const nested = asRecord(record[key]);
    if (!nested) continue;
    const nestedFlag = readFlagFromRecord(nested);
    if (nestedFlag !== null) return nestedFlag;
  }

  return null;
}

/** Read `is_subordinate` / camelCase / bare `subordinate` from a visitor-log payload. */
export function readVisitorLogSubordinateFlag(
  raw: Record<string, unknown> | VisitorLogEntry | null | undefined
): boolean {
  return readExplicitVisitorLogSubordinateFlag(raw) === true;
}

/** Normalize visitor-log rows so UI labels can trust a boolean `is_subordinate`. */
export function normalizeVisitorLogEntry(raw: unknown): VisitorLogEntry {
  const entry = (raw ?? {}) as VisitorLogEntry & Record<string, unknown>;
  return {
    ...entry,
    is_subordinate: readVisitorLogSubordinateFlag(entry),
  };
}

/**
 * Normalize a row for an estate list that was requested with `is_subordinate`.
 * - Explicit API true/false always wins (never override a real guest as subordinate).
 * - When the flag is omitted on a filtered estate list, inherit the request filter
 *   so subordinate-tab labels are correct.
 */
export function normalizeVisitorLogEntryForList(
  raw: unknown,
  listFilter?: boolean
): VisitorLogEntry {
  const entry = (raw ?? {}) as VisitorLogEntry & Record<string, unknown>;
  const explicit = readExplicitVisitorLogSubordinateFlag(entry);
  const is_subordinate =
    explicit !== null ? explicit : typeof listFilter === 'boolean' ? listFilter : false;
  return {
    ...entry,
    is_subordinate,
  };
}

export function normalizeVisitorLogListItems(items: unknown[] | undefined): VisitorLogEntry[] {
  return (items ?? []).map(normalizeVisitorLogEntry);
}

/**
 * visitorlog responses sometimes nest the page under `data` or use `results`
 * instead of `items`. Normalize before mapping rows.
 *
 * For estate lists (`is_subordinate` query set):
 * - Keep rows that match the filter or omit the flag (omitted inherits the filter).
 * - Always drop explicit mismatches. Never promote `false` → `true`.
 * - Unfiltered lists never inherit a subordinate label.
 */
export function unwrapVisitorLogListPayload(
  data: unknown,
  params?: { page?: number; limit?: number; is_subordinate?: boolean }
): VisitorLogListResponse {
  const root = asRecord(data) ?? {};
  const nested = asRecord(root.data) ?? root;
  const rawItems = nested.items ?? nested.results ?? nested.data;
  const rawList = Array.isArray(rawItems) ? rawItems : [];
  const listFilter = params?.is_subordinate;

  let items: VisitorLogEntry[];

  if (typeof listFilter === 'boolean') {
    // Never promote an explicit guest (`false`) into a subordinate just because
    // the request used is_subordinate=true. That is why John Klause appeared here.
    items = rawList.flatMap((raw) => {
      const explicit = readExplicitVisitorLogSubordinateFlag(
        raw as Record<string, unknown> | VisitorLogEntry
      );
      if (explicit !== null && explicit !== listFilter) return [];
      return [normalizeVisitorLogEntryForList(raw, listFilter)];
    });
  } else {
    items = rawList.map((item) => normalizeVisitorLogEntry(item));
  }

  return {
    ...(nested as VisitorLogListResponse),
    page: Number(nested.page ?? params?.page ?? 1) || 1,
    limit: Number(nested.limit ?? params?.limit ?? 20) || 20,
    total: Number(nested.total ?? items.length) || 0,
    items,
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
 * Normalize `is_subordinate` from each row's own flag only.
 * Name matching is intentionally not used — guests must not be promoted to subordinates.
 */
export function enrichVisitorLogsWithSubordinateNames(
  logs: VisitorLogEntry[],
  _subordinateNames?: Set<string> | Iterable<string>
): VisitorLogEntry[] {
  return logs.map((entry) => ({
    ...entry,
    is_subordinate: readVisitorLogSubordinateFlag(entry),
  }));
}

/** Past / security history label: Guest vs Subordinate from the persisted flag. */
export function visitorAccessKindLabel(
  entry: Pick<VisitorLogEntry, 'is_subordinate'> | Record<string, unknown> | null | undefined
): 'Guest' | 'Subordinate' {
  return readVisitorLogSubordinateFlag(entry as Record<string, unknown>) ? 'Subordinate' : 'Guest';
}

/**
 * Identifiers from a guest-filtered estate list. Used to strip guests out of a
 * subordinate-filtered page when the API ignores `is_subordinate=true`.
 */
export function visitorLogGuestIdentitySet(
  guests: Pick<VisitorLogEntry, 'id' | 'hashed_code' | 'visitor_fullname'>[]
): { ids: Set<string>; codes: Set<string>; names: Set<string> } {
  const ids = new Set<string>();
  const codes = new Set<string>();
  const names = new Set<string>();
  for (const entry of guests) {
    if (entry.id) ids.add(String(entry.id));
    const code = String(entry.hashed_code ?? '')
      .trim()
      .toUpperCase();
    if (code) codes.add(code);
    const name = normalizePersonName(entry.visitor_fullname);
    if (name) names.add(name);
  }
  return { ids, codes, names };
}

/**
 * Drop visitor-log rows that match a guest-filtered identity set.
 * Prefer an empty subordinate list over showing known guests there.
 */
export function excludeGuestIdentitiesFromVisitorLogs(
  logs: VisitorLogEntry[],
  guests: Pick<VisitorLogEntry, 'id' | 'hashed_code' | 'visitor_fullname'>[]
): VisitorLogEntry[] {
  if (logs.length === 0 || guests.length === 0) return logs;
  const { ids, codes, names } = visitorLogGuestIdentitySet(guests);
  return logs.filter((entry) => {
    if (entry.id && ids.has(String(entry.id))) return false;
    const code = String(entry.hashed_code ?? '')
      .trim()
      .toUpperCase();
    if (code && codes.has(code)) return false;
    const name = normalizePersonName(entry.visitor_fullname);
    if (name && names.has(name)) return false;
    return true;
  });
}

/** Keep coerce available for callers that imported through this module historically. */
export { coerceSubordinateFlag };
