import type { Guest } from '@/src/features/visitors/types/guests';
import type { GenderType, RelationshipType } from '@/src/shared/types/general';

/**
 * Session memory for guests just registered/updated. The list API can lag or omit
 * `is_subordinate`, which made Subordinates look empty right after Save to → Subordinate.
 */
const subordinateFlagById = new Map<string, boolean>();
const guestSnapshotById = new Map<string, Guest>();

export function rememberGuestSubordinateFlag(id: string, isSubordinate: boolean) {
  if (!id) return;
  subordinateFlagById.set(id, isSubordinate);
}

export function rememberGuestSnapshot(guest: Guest) {
  if (!guest?.id) return;
  const isSubordinate = Boolean(guest.is_subordinate);
  rememberGuestSubordinateFlag(guest.id, isSubordinate);
  guestSnapshotById.set(guest.id, { ...guest, is_subordinate: isSubordinate });
}

export function forgetGuestSubordinateFlag(id: string) {
  if (!id) return;
  subordinateFlagById.delete(id);
  guestSnapshotById.delete(id);
}

export function clearGuestSubordinateFlags() {
  subordinateFlagById.clear();
  guestSnapshotById.clear();
}

/** Guests remembered this session that should appear on Subordinates. */
export function listRememberedSubordinates(): Guest[] {
  return [...guestSnapshotById.values()].filter(
    (guest) => Boolean(guest.is_subordinate) && !guest.is_deleted
  );
}

/** Guests remembered this session that should appear on My Guests. */
export function listRememberedGuests(): Guest[] {
  return [...guestSnapshotById.values()].filter(
    (guest) => !guest.is_subordinate && !guest.is_deleted
  );
}

/**
 * Merge API pages with session snapshots so a just-saved person never disappears
 * when list/GET lag or drop the subordinate flag.
 */
export function mergeGuestSnapshots(items: Guest[]): Guest[] {
  if (guestSnapshotById.size === 0) return items;

  const byId = new Map<string, Guest>();
  for (const guest of items) {
    const flag = subordinateFlagById.has(guest.id)
      ? subordinateFlagById.get(guest.id)!
      : Boolean(guest.is_subordinate);
    byId.set(guest.id, { ...guest, is_subordinate: flag });
  }

  for (const [id, snap] of guestSnapshotById) {
    if (snap.is_deleted) continue;
    const existing = byId.get(id);
    if (existing) {
      byId.set(id, {
        ...existing,
        ...snap,
        id,
        is_subordinate: subordinateFlagById.get(id) ?? Boolean(snap.is_subordinate),
      });
    } else {
      byId.set(id, {
        ...snap,
        is_subordinate: subordinateFlagById.get(id) ?? Boolean(snap.is_subordinate),
      });
    }
  }

  const merged = [...byId.values()];
  // Keep API order, then prepend any snapshot-only rows (newest first).
  const apiIds = new Set(items.map((g) => g.id));
  const extras = merged.filter((g) => !apiIds.has(g.id));
  const fromApi = items.map((g) => byId.get(g.id)!).filter(Boolean);
  return [...extras, ...fromApi];
}

/** Treat common API truthy encodings as subordinate. */
export function coerceSubordinateFlag(value: unknown): boolean {
  return value === true || value === 1 || value === 'true' || value === 'True' || value === '1';
}

/** Normalize API / cache values so `"true"` / `1` still count as subordinate. */
export function isSubordinateGuest(
  guest: Pick<Guest, 'is_subordinate' | 'id'> | Record<string, unknown> | null | undefined
): boolean {
  if (!guest) return false;
  const record = guest as Record<string, unknown>;
  const id = typeof record.id === 'string' ? record.id : '';
  if (id && subordinateFlagById.has(id)) {
    return subordinateFlagById.get(id) === true;
  }
  return coerceSubordinateFlag(record.is_subordinate ?? record.isSubordinate);
}

/**
 * Some responses nest the guest or use camelCase. Always return the shape our UI expects.
 * Pass `applyOverride: false` when deciding whether the API itself persisted the flag.
 */
export function normalizeGuest(raw: unknown, options?: { applyOverride?: boolean }): Guest {
  const root = (raw ?? {}) as Record<string, unknown>;
  const data = (root.data && typeof root.data === 'object' ? root.data : root) as Record<
    string,
    unknown
  >;
  const id = String(data.id ?? data.guest_id ?? data.guestId ?? '');
  const fromApi = coerceSubordinateFlag(data.is_subordinate ?? data.isSubordinate);
  const applyOverride = options?.applyOverride !== false;
  const is_subordinate =
    applyOverride && subordinateFlagById.has(id) ? subordinateFlagById.get(id)! : fromApi;
  return {
    id,
    resident_id: String(data.resident_id ?? data.residentId ?? ''),
    guest_name: String(data.guest_name ?? data.guestName ?? ''),
    gender: (data.gender as GenderType) ?? null,
    guest_phone_number: (data.guest_phone_number ?? data.guestPhoneNumber ?? null) as string | null,
    relationship: (data.relationship as RelationshipType) ?? null,
    email: (data.email ?? null) as string | null,
    is_subordinate,
    created_at: String(data.created_at ?? data.createdAt ?? ''),
    updated_at: String(data.updated_at ?? data.updatedAt ?? ''),
    is_deleted: Boolean(data.is_deleted ?? data.isDeleted ?? false),
  };
}
