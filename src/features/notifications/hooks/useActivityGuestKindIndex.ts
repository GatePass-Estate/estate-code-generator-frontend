import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { useMyGuestsInfinite } from '@/src/features/visitors/hooks/guests';
import {
  cachedActivityGuestKind,
  getActivityGuestKindCacheVersion,
  rememberActivityGuestKindByName,
  rememberActivityGuestKinds,
  subscribeActivityGuestKindCache,
} from '@/src/features/notifications/utils/activityGuestKindCache';
import { metadataId } from '@/src/features/notifications/utils/notificationDetail';
import type { NotificationItem } from '@/src/features/notifications/types/notification';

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

/**
 * Prefetch the guest book into the activity name→kind cache, and report when
 * arrival rows can render without flashing "Visitor" → "Subordinate".
 *
 * Readiness only needs the subordinates list: anyone not found there is treated
 * as a guest once paging finishes.
 */
export function useActivityGuestKindIndex(enabled: boolean, activities: NotificationItem[] = []) {
  const cacheVersion = useSyncExternalStore(
    subscribeActivityGuestKindCache,
    getActivityGuestKindCacheVersion
  );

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

  useEffect(() => {
    const items = [
      ...(subordinateData?.pages.flatMap((page) => page.items) ?? []),
      ...(guestData?.pages.flatMap((page) => page.items) ?? []),
    ];
    if (items.length) rememberActivityGuestKinds(items);
  }, [subordinateData, guestData]);

  const unresolvedArrivalNames = useMemo(() => {
    const names: string[] = [];
    for (const item of activities) {
      if (item.type !== 'GUEST_CODE_USED') continue;
      if (metadataSaysSubordinate(item.metadata)) continue;
      if (copySaysSubordinate(item.title, item.body)) continue;
      const name = metadataId(item.metadata, 'visitor_name');
      if (!name) continue;
      if (cachedActivityGuestKind(name) != null) continue;
      names.push(name);
    }
    return names;
    // cacheVersion invalidates when kinds are learned mid-fetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional cache bump
  }, [activities, cacheVersion]);

  const subordinatesSettled =
    !enabled ||
    subordinateError ||
    (!subordinatePending && !subordinateFetchingNextPage && !subordinateHasNextPage);

  // After the full subordinates list is in, anyone still unknown is not a subordinate.
  useEffect(() => {
    if (!subordinatesSettled || unresolvedArrivalNames.length === 0) return;
    for (const name of unresolvedArrivalNames) {
      if (cachedActivityGuestKind(name) == null) {
        rememberActivityGuestKindByName(name, 'guest');
      }
    }
  }, [subordinatesSettled, unresolvedArrivalNames]);

  const isReady = !enabled || unresolvedArrivalNames.length === 0 || subordinatesSettled;

  return { isReady };
}
