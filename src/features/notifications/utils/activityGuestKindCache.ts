import { normalizePersonName } from '@/src/features/history/utils/visitorLogKind';
import { isSubordinateGuest } from '@/src/features/visitors/utils/guestFlags';
import type { Guest } from '@/src/features/visitors/types/guests';

export type ActivityGuestKind = 'guest' | 'subordinate';

/** Session cache: normalized visitor name → guest book kind. */
const kindByName = new Map<string, ActivityGuestKind>();

let cacheVersion = 0;
const listeners = new Set<() => void>();

function notify() {
  cacheVersion += 1;
  for (const listener of listeners) listener();
}

/** Subscribe so list rows re-render when guest-book kinds are learned. */
export function subscribeActivityGuestKindCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getActivityGuestKindCacheVersion(): number {
  return cacheVersion;
}

export function rememberActivityGuestKindByName(
  visitorName: string,
  kind: ActivityGuestKind
): void {
  const name = normalizePersonName(visitorName);
  if (!name) return;
  const existing = kindByName.get(name);
  // Never downgrade a known subordinate to guest (avoids settle-race corruption).
  if (existing === 'subordinate' && kind === 'guest') return;
  if (existing === kind) return;
  kindByName.set(name, kind);
  notify();
}

/**
 * Update the map during render without notifying subscribers (avoids
 * "setState while rendering"). Pair with `notifyActivityGuestKindCache()` in
 * useLayoutEffect when listeners should refresh.
 */
export function seedActivityGuestKinds(guests: Guest[]): boolean {
  let changed = false;
  for (const guest of guests) {
    if (!guest?.id || guest.is_deleted) continue;
    const name = normalizePersonName(guest.guest_name);
    if (!name) continue;
    const kind: ActivityGuestKind = isSubordinateGuest(guest) ? 'subordinate' : 'guest';
    const existing = kindByName.get(name);
    if (existing === 'subordinate' && kind === 'guest') continue;
    if (existing === kind) continue;
    kindByName.set(name, kind);
    changed = true;
  }
  return changed;
}

export function notifyActivityGuestKindCache(): void {
  notify();
}

export function rememberActivityGuestKinds(guests: Guest[]): void {
  if (seedActivityGuestKinds(guests)) notify();
}

export function cachedActivityGuestKind(
  visitorName: string | null | undefined
): ActivityGuestKind | null {
  const name = normalizePersonName(visitorName ?? '');
  if (!name) return null;
  return kindByName.get(name) ?? null;
}

export function clearActivityGuestKindCache(): void {
  if (kindByName.size === 0) return;
  kindByName.clear();
  notify();
}
