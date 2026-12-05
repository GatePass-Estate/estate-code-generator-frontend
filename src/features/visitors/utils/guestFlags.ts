import type { Guest } from '@/src/features/visitors/types/guests';
import type { GenderType, RelationshipType } from '@/src/shared/types/general';

/**
 * Optimistic rows for a just-saved guest until the list refetch lands.
 * Never overrides an API `is_subordinate` value — the persisted flag is the source of truth.
 */
const guestSnapshotById = new Map<string, Guest>();

export function rememberGuestSubordinateFlag(_id: string, _isSubordinate: boolean) {
  // Kept for call-site compatibility; lists trust the API flag only.
}

export function rememberGuestSnapshot(guest: Guest) {
  if (!guest?.id) return;
  guestSnapshotById.set(guest.id, {
    ...guest,
    is_subordinate: coerceSubordinateFlag(guest.is_subordinate),
  });
}

export function forgetGuestSubordinateFlag(id: string) {
  if (!id) return;
  guestSnapshotById.delete(id);
}

export function clearGuestSubordinateFlags() {
  guestSnapshotById.clear();
}

/** Guests remembered this session that should appear on Subordinates. */
export function listRememberedSubordinates(): Guest[] {
  return [...guestSnapshotById.values()].filter(
    (guest) => isSubordinateGuest(guest) && !guest.is_deleted
  );
}

/** Guests remembered this session that should appear on My Guests. */
export function listRememberedGuests(): Guest[] {
  return [...guestSnapshotById.values()].filter(
    (guest) => !isSubordinateGuest(guest) && !guest.is_deleted
  );
}

/**
 * Optimistic “just saved” rows only. Never overrides an API row’s `is_subordinate`.
 * When `listIsSubordinate` is set, only inject snapshots that belong on that list.
 */
export function mergeGuestSnapshots(items: Guest[], listIsSubordinate?: boolean): Guest[] {
  if (guestSnapshotById.size === 0) return items;

  const byId = new Map<string, Guest>();
  for (const guest of items) {
    byId.set(guest.id, {
      ...guest,
      is_subordinate: coerceSubordinateFlag(guest.is_subordinate),
    });
  }

  for (const [id, snap] of guestSnapshotById) {
    if (snap.is_deleted) continue;
    if (byId.has(id)) continue; // API row wins — do not override the flag
    const snapFlag = coerceSubordinateFlag(snap.is_subordinate);
    if (listIsSubordinate !== undefined && snapFlag !== listIsSubordinate) continue;
    byId.set(id, { ...snap, is_subordinate: snapFlag });
  }

  const apiIds = new Set(items.map((g) => g.id));
  const extras = [...byId.values()].filter((g) => !apiIds.has(g.id));
  const fromApi = items.map((g) => byId.get(g.id)!).filter(Boolean);
  return [...extras, ...fromApi];
}

/** True / false when the API sent the field; null when it was omitted. */
export function readSubordinateFlag(raw: unknown): boolean | null {
  const root = (raw ?? {}) as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<
    string,
    unknown
  >;
  if (!('is_subordinate' in data) && !('isSubordinate' in data)) return null;
  return coerceSubordinateFlag(data.is_subordinate ?? data.isSubordinate);
}

/** Treat common API truthy encodings as subordinate. */
export function coerceSubordinateFlag(value: unknown): boolean {
  if (value === true || value === 1) return true;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
  }
  return false;
}

/** True/false when the value is an explicit boolean-like encoding; null when absent/unknown. */
export function coerceExplicitSubordinateFlag(value: unknown): boolean | null {
  if (value === undefined || value === null) return null;
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === 0) return value === 1;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'no') return false;
  }
  return null;
}

/**
 * Sole differentiator for Guests vs Subordinates: the persisted `is_subordinate` flag.
 * Session cache must not override this.
 */
export function isSubordinateGuest(
  guest: Pick<Guest, 'is_subordinate' | 'id'> | Record<string, unknown> | null | undefined
): boolean {
  if (!guest) return false;
  const record = guest as Record<string, unknown>;
  return coerceSubordinateFlag(record.is_subordinate ?? record.isSubordinate);
}

/**
 * Some responses nest the guest or use camelCase. Always return the shape our UI expects.
 */
export function normalizeGuest(raw: unknown, _options?: { applyOverride?: boolean }): Guest {
  const root = (raw ?? {}) as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<
    string,
    unknown
  >;
  const id = String(data.id ?? data.guest_id ?? data.guestId ?? '');
  const is_subordinate = coerceSubordinateFlag(data.is_subordinate ?? data.isSubordinate);
  return {
    id,
    resident_id: String(data.resident_id ?? data.residentId ?? ''),
    guest_name: String(data.guest_name ?? data.guestName ?? ''),
    gender: (data.gender as GenderType) ?? null,
    guest_phone_number: (data.guest_phone_number ?? data.guestPhoneNumber ?? null) as string | null,
    relationship: (data.relationship as RelationshipType) ?? null,
    email: (data.email ?? data.guest_email ?? data.guestEmail ?? null) as string | null,
    is_subordinate,
    created_at: String(data.created_at ?? data.createdAt ?? ''),
    updated_at: String(data.updated_at ?? data.updatedAt ?? ''),
    is_deleted: Boolean(data.is_deleted ?? data.isDeleted ?? false),
  };
}
