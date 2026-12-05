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
  if (kindByName.get(name) === kind) return;
  kindByName.set(name, kind);
  notify();
}

export function rememberActivityGuestKinds(guests: Guest[]): void {
  let changed = false;
  for (const guest of guests) {
    if (!guest?.id || guest.is_deleted) continue;
    const name = normalizePersonName(guest.guest_name);
    if (!name) continue;
    const kind: ActivityGuestKind = isSubordinateGuest(guest) ? 'subordinate' : 'guest';
    if (kindByName.get(name) === kind) continue;
    kindByName.set(name, kind);
    changed = true;
  }
  if (changed) notify();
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
