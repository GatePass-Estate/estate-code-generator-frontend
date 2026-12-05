import { useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useMyGuestsInfinite } from '@/src/features/visitors/hooks/guests';
import { normalizePersonName } from '@/src/features/history/utils/visitorLogKind';
import {
  cachedActivityGuestKind,
  getActivityGuestKindCacheVersion,
  notifyActivityGuestKindCache,
  rememberActivityGuestKindByName,
  seedActivityGuestKinds,
  subscribeActivityGuestKindCache,
  type ActivityGuestKind,
} from '@/src/features/notifications/utils/activityGuestKindCache';
import { metadataId } from '@/src/features/notifications/utils/notificationDetail';
import type { NotificationItem } from '@/src/features/notifications/types/notification';
import { isSubordinateGuest } from '@/src/features/visitors/utils/guestFlags';
import type { Guest } from '@/src/features/visitors/types/guests';

const PAGE_SIZE = 50;

function metadataSaysSubordinate(metadata: Record<string, unknown> | null | undefined): boolean {
  if (!metadata) return false;
  for (const key of ['is_subordinate', 'isSubordinate', 'subordinate'] as const) {
    const value = metadata[key];
    if (typeof value === 'boolean') {
      if (value) return true;
      continue;
    }
    if (typeof value === 'number' && value === 1) return true;
    if (typeof value === 'string') {
      const normalized = value.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
    }
  }
  return false;
}

function copySaysSubordinate(title?: string | null, body?: string | null): boolean {
  return `${title ?? ''} ${body ?? ''}`.toLowerCase().includes('subordinate');
}

function flatGuestPages(data: { pages: { items: Guest[] }[] } | undefined): Guest[] {
  return data?.pages.flatMap((page) => page.items) ?? [];
}

/** Build name→kind from the pages we already have (subordinates win). */
function kindsFromGuests(subordinates: Guest[], guests: Guest[]): Map<string, ActivityGuestKind> {
  const map = new Map<string, ActivityGuestKind>();
  for (const guest of guests) {
    if (!guest?.id || guest.is_deleted) continue;
    const name = normalizePersonName(guest.guest_name);
    if (!name) continue;
    map.set(name, isSubordinateGuest(guest) ? 'subordinate' : 'guest');
  }
  for (const guest of subordinates) {
    if (!guest?.id || guest.is_deleted) continue;
    const name = normalizePersonName(guest.guest_name);
    if (!name) continue;
    map.set(name, isSubordinateGuest(guest) ? 'subordinate' : 'guest');
  }
  return map;
}

/**
 * Prefetch the guest book into the activity name→kind cache, and report when
 * arrival rows can render without flashing "Visitor" → "Subordinate".
 *
 * Query pages are seeded into the cache during render (before children paint),
 * so list titles never read a stale empty cache on the first ready frame.
 */
export function useActivityGuestKindIndex(enabled: boolean, activities: NotificationItem[] = []) {
  useSyncExternalStore(subscribeActivityGuestKindCache, getActivityGuestKindCacheVersion);

  const {
    data: subordinateData,
    hasNextPage: subordinateHasNextPage,
    isFetchingNextPage: subordinateFetchingNextPage,
    isPending: subordinatePending,
    isError: subordinateError,
    fetchNextPage: fetchNextSubordinatePage,
  } = useMyGuestsInfinite(PAGE_SIZE, {
    enabled,
    filters: { is_subordinate: true },
  });
  const {
    data: guestData,
    hasNextPage: guestHasNextPage,
    isFetchingNextPage: guestFetchingNextPage,
    isError: guestError,
    fetchNextPage: fetchNextGuestPage,
  } = useMyGuestsInfinite(PAGE_SIZE, {
    enabled,
    filters: { is_subordinate: false },
  });

  const subordinateItems = useMemo(() => flatGuestPages(subordinateData), [subordinateData]);
  const guestItems = useMemo(() => flatGuestPages(guestData), [guestData]);
  const kindsFromQueries = useMemo(
    () => kindsFromGuests(subordinateItems, guestItems),
    [subordinateItems, guestItems]
  );

  // Seed the module cache during render so ActivityRow's displayActivityTitle
  // sees subordinate kinds on the same commit that flips isReady.
  const seededRef = useRef<string>('');
  const seedKey = `${subordinateItems.length}:${guestItems.length}:${subordinateData?.pages.length ?? 0}:${guestData?.pages.length ?? 0}`;
  if (enabled && seedKey !== seededRef.current && (subordinateItems.length || guestItems.length)) {
    seededRef.current = seedKey;
    seedActivityGuestKinds([...subordinateItems, ...guestItems]);
  }

  useEffect(() => {
    if (!enabled) return;
    if (subordinateHasNextPage && !subordinateFetchingNextPage && !subordinateError) {
      void fetchNextSubordinatePage();
    }
  }, [
    enabled,
    subordinateHasNextPage,
    subordinateFetchingNextPage,
    subordinateError,
    subordinateData,
    fetchNextSubordinatePage,
  ]);

  useEffect(() => {
    if (!enabled) return;
    if (guestHasNextPage && !guestFetchingNextPage && !guestError) {
      void fetchNextGuestPage();
    }
  }, [enabled, guestHasNextPage, guestFetchingNextPage, guestError, guestData, fetchNextGuestPage]);

  useLayoutEffect(() => {
    // Notify list rows after paint-phase seeding from other screens / modal lookups.
    notifyActivityGuestKindCache();
  }, [seedKey]);

  const subordinatesSettled =
    !enabled ||
    subordinateError ||
    (!subordinatePending &&
      !subordinateFetchingNextPage &&
      !subordinateHasNextPage &&
      (subordinateError || subordinateData != null));

  const arrivalNamesNeedingKind = useMemo(() => {
    const names: string[] = [];
    for (const item of activities) {
      if (item.type !== 'GUEST_CODE_USED') continue;
      if (metadataSaysSubordinate(item.metadata)) continue;
      if (copySaysSubordinate(item.title, item.body)) continue;
      const name = metadataId(item.metadata, 'visitor_name');
      if (!name) continue;
      names.push(name);
    }
    return names;
  }, [activities]);

  const resolveKind = (visitorName: string): ActivityGuestKind | null => {
    const cached = cachedActivityGuestKind(visitorName);
    if (cached) return cached;
    return kindsFromQueries.get(normalizePersonName(visitorName)) ?? null;
  };

  useLayoutEffect(() => {
    if (!subordinatesSettled) return;
    for (const name of arrivalNamesNeedingKind) {
      if (resolveKind(name) == null) {
        rememberActivityGuestKindByName(name, 'guest');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resolveKind is render-local
  }, [subordinatesSettled, arrivalNamesNeedingKind, kindsFromQueries]);

  const isReady =
    !enabled ||
    arrivalNamesNeedingKind.every((name) => {
      if (resolveKind(name) != null) return true;
      // Keep showing the loader until subordinates finish loading — never paint
      // "Visitor arrived" for someone who might still be on a later page.
      return subordinatesSettled;
    });

  return { isReady };
}
