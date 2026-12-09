import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { listAdminBroadcasts } from '@/src/features/notifications/services/broadcast';
import type {
  BroadcastAudienceRole,
  BroadcastItem,
} from '@/src/features/notifications/types/broadcast';
import { errorMessage as thrownMessage } from '@/src/shared/services/api/errors';

/** Broadcasts fetched per page as the list scrolls. */
export const BROADCAST_PAGE_SIZE = 5;

type Page = { items: BroadcastItem[]; hasMore: boolean };

/**
 * GET /broadcasts/admin: every broadcast in the estate, newest first. The audience
 * filter is applied by the API.
 */
async function fetchPage(page: number, audience: BroadcastAudienceRole[]): Promise<Page> {
  const response = await listAdminBroadcasts(page, BROADCAST_PAGE_SIZE, audience);
  return {
    items: response?.items ?? [],
    hasMore: page * BROADCAST_PAGE_SIZE < (response?.total ?? 0),
  };
}

/**
 * TEMPORARY: loads every broadcast (all pages) instead of paging on scroll.
 * Stops when the API's total is reached or a page comes back empty.
 */
async function fetchAllBroadcasts(audience: BroadcastAudienceRole[]): Promise<BroadcastItem[]> {
  const byId = new Map<string, BroadcastItem>();
  for (let page = 1; ; page += 1) {
    const response = await listAdminBroadcasts(page, BROADCAST_PAGE_SIZE, audience);
    const items = response?.items ?? [];
    for (const item of items) byId.set(item.id, item);
    const total = response?.total ?? 0;
    if (items.length === 0 || byId.size >= total) break;
  }
  return Array.from(byId.values());
}

/** Adds the new page, skipping anything already listed (a page can shift while scrolling). */
function appendUnique(current: BroadcastItem[], next: BroadcastItem[]): BroadcastItem[] {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...next.filter((item) => !seen.has(item.id))];
}

/**
 * Broadcasts the admin can see, one page at a time. The first page reloads on
 * every focus so a message sent from the compose screen shows up as soon as
 * the admin returns to the list. Call `loadMore` when the list reaches its end.
 */
export function useBroadcastList(audience: BroadcastAudienceRole[] = []) {
  // A stable key so a new array with the same roles does not reload the list.
  const audienceKey = [...audience].sort().join(',');
  const audienceRoles = useMemo(
    () => (audienceKey ? (audienceKey.split(',') as BroadcastAudienceRole[]) : []),
    [audienceKey]
  );
  const [items, setItems] = useState<BroadcastItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // The last page that loaded successfully, and whether a page request is running.
  const lastPage = useRef(1);
  const loadingMoreRef = useRef(false);

  const loadFirstPage = useCallback(async () => {
    try {
      const all = await fetchAllBroadcasts(audienceRoles);
      lastPage.current = 1;
      setItems(all);
      // Everything is already loaded, so there is nothing more to fetch on scroll.
      setHasMore(false);
      setErrorMessage('');
    } catch (error: unknown) {
      setErrorMessage(thrownMessage(error) ?? 'Could not load messages');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [audienceRoles]);

  useFocusEffect(
    useCallback(() => {
      void loadFirstPage();
    }, [loadFirstPage])
  );

  const refresh = useCallback(() => {
    setRefreshing(true);
    void loadFirstPage();
  }, [loadFirstPage]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loading || loadingMoreRef.current) return;

    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const page = await fetchPage(lastPage.current + 1, audienceRoles);
      lastPage.current += 1;
      setItems((current) => appendUnique(current, page.items));
      setHasMore(page.hasMore);
      setErrorMessage('');
    } catch (error: unknown) {
      setErrorMessage(thrownMessage(error) ?? 'Could not load more messages');
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [audienceRoles, hasMore, loading]);

  return { items, loading, loadingMore, hasMore, refreshing, errorMessage, refresh, loadMore };
}
