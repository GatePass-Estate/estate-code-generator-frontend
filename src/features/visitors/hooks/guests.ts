import { useInfiniteQuery, useMutation, useQuery, type InfiniteData } from '@tanstack/react-query';
import { queryClient } from '@/src/shared/services/api/queryClient';
import {
  createGuest,
  deleteMyGuest,
  getMyGuests,
  getSingleGuest,
  saveGuestUpdate,
} from '@/src/features/visitors/services/guests';
import { queryKeys } from '@/src/shared/services/api/queryKeys';
import {
  nextGuestPage,
  removeGuestFromList,
  removeGuestFromPages,
} from '@/src/features/visitors/utils/filterGuests';
import {
  Guest,
  GuestApiResponse,
  ListGuestsParams,
  UpdateGuestPayload,
} from '@/src/features/visitors/types/guests';
import {
  forgetGuestSubordinateFlag,
  rememberGuestSnapshot,
} from '@/src/features/visitors/utils/guestFlags';

const GUEST_LIST_PAGE = 1;
const GUEST_LIST_LIMIT = 6;
/** Mobile Guests + Subordinates infinite lists both use this page size. */
const MOBILE_GUEST_PAGE_SIZE = 20;

type GuestListFilters = Pick<ListGuestsParams, 'is_subordinate' | 'guest_name' | 'email'>;

export function useMyGuests(
  page = GUEST_LIST_PAGE,
  limit = GUEST_LIST_LIMIT,
  options: { refetchInterval?: number | false; filters?: GuestListFilters; enabled?: boolean } = {}
) {
  const filters = options.filters;
  return useQuery({
    queryKey: queryKeys.guests.list(page, limit, filters),
    queryFn: () => getMyGuests({ page, limit, ...filters }),
    refetchInterval: options.refetchInterval,
    enabled: options.enabled ?? true,
  });
}

/** Every saved guest, loaded a page at a time (mobile list with infinite scroll). */
export function useMyGuestsInfinite(
  limit = GUEST_LIST_LIMIT,
  options: { enabled?: boolean; filters?: GuestListFilters } = {}
) {
  const filters = options.filters;
  return useInfiniteQuery({
    queryKey: queryKeys.guests.infinite(limit, filters),
    queryFn: ({ pageParam }) => getMyGuests({ page: pageParam, limit, ...filters }),
    initialPageParam: GUEST_LIST_PAGE,
    getNextPageParam: nextGuestPage,
    enabled: options.enabled ?? true,
  });
}

export function useGuest(id: string) {
  return useQuery({
    queryKey: queryKeys.guests.detail(id),
    queryFn: () => getSingleGuest(id),
    enabled: id.length > 0,
  });
}

export function useDeleteGuest() {
  return useMutation({
    mutationFn: (id: string) => deleteMyGuest(id),
    onSuccess: (_data, id) => {
      forgetGuestSubordinateFlag(id);
      queryClient.setQueryData<GuestApiResponse>(
        queryKeys.guests.list(GUEST_LIST_PAGE, GUEST_LIST_LIMIT),
        (current) => removeGuestFromList(current, id)
      );
      queryClient.setQueriesData<InfiniteData<GuestApiResponse, number>>(
        { queryKey: [...queryKeys.guests.all, 'infinite'] },
        (current) => removeGuestFromPages(current, id)
      );
      void queryClient.invalidateQueries({ queryKey: queryKeys.guests.all });
    },
  });
}

function upsertGuestInPages(
  current: InfiniteData<GuestApiResponse, number> | undefined,
  guest: Guest,
  /** When set, only keep the guest on lists that match this subordinate filter. */
  listFilter?: boolean
): InfiniteData<GuestApiResponse, number> {
  const belongs = listFilter === undefined ? true : Boolean(guest.is_subordinate) === listFilter;

  if (!current?.pages.length) {
    if (!belongs) {
      return {
        pages: [{ items: [], total: 0, page: 1, limit: GUEST_LIST_LIMIT }],
        pageParams: [GUEST_LIST_PAGE],
      };
    }
    return {
      pages: [{ items: [guest], total: 1, page: 1, limit: GUEST_LIST_LIMIT }],
      pageParams: [GUEST_LIST_PAGE],
    };
  }

  // Drop from the wrong filtered list (guest ↔ subordinate move).
  if (!belongs) {
    const pages = current.pages.map((page) => {
      const items = page.items.filter((item) => item.id !== guest.id);
      const removed = page.items.length - items.length;
      return {
        ...page,
        items,
        total: Math.max(0, page.total - removed),
      };
    });
    return { ...current, pages };
  }

  let found = false;
  const pages = current.pages.map((page) => ({
    ...page,
    items: page.items.map((item) => {
      if (item.id !== guest.id) return item;
      found = true;
      return { ...item, ...guest, is_subordinate: guest.is_subordinate };
    }),
  }));

  if (found) return { ...current, pages };

  const [first, ...rest] = pages;
  return {
    ...current,
    pages: [
      {
        ...first,
        items: [guest, ...first.items],
        total: first.total + 1,
      },
      ...rest,
    ],
  };
}

function seedGuestLists(guest: Guest) {
  rememberGuestSnapshot(guest);
  queryClient.setQueryData<Guest>(queryKeys.guests.detail(guest.id), guest);

  const filterSets: (GuestListFilters | undefined)[] = [
    undefined,
    { is_subordinate: true },
    { is_subordinate: false },
  ];

  // Seed unfiltered + filtered (guest / subordinate) infinite caches so both lists stay correct.
  for (const limit of [MOBILE_GUEST_PAGE_SIZE, GUEST_LIST_LIMIT]) {
    for (const filters of filterSets) {
      const listFilter =
        filters && typeof filters.is_subordinate === 'boolean' ? filters.is_subordinate : undefined;
      const key = queryKeys.guests.infinite(limit, filters);
      const current = queryClient.getQueryData<InfiniteData<GuestApiResponse, number>>(key);
      // Only create a cache entry for the matching filtered list (or unfiltered).
      if (!current && listFilter !== undefined && listFilter !== Boolean(guest.is_subordinate)) {
        continue;
      }
      queryClient.setQueryData(key, upsertGuestInPages(current, guest, listFilter));
    }
  }
}

export function useCreateGuest() {
  return useMutation({
    mutationFn: createGuest,
    onSuccess: async (guest) => {
      // Seed first so the matching list (guest vs subordinate) shows immediately.
      seedGuestLists(guest);
      await queryClient.invalidateQueries({ queryKey: queryKeys.guests.all });
      // Re-seed after refetch so a lagging API response cannot drop a just-saved person.
      seedGuestLists(guest);
    },
  });
}

export function useUpdateGuest() {
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateGuestPayload }) =>
      saveGuestUpdate(id, payload),
    onSuccess: async (latest, { id }) => {
      const previousId = id;
      const nextId = latest.id;

      if (previousId !== nextId) {
        forgetGuestSubordinateFlag(previousId);
        queryClient.removeQueries({ queryKey: queryKeys.guests.detail(previousId) });
        queryClient.setQueriesData<InfiniteData<GuestApiResponse, number>>(
          { queryKey: [...queryKeys.guests.all, 'infinite'] },
          (current) => removeGuestFromPages(current, previousId)
        );
      }

      seedGuestLists(latest);
      await queryClient.invalidateQueries({ queryKey: queryKeys.guests.all });
      seedGuestLists(latest);
    },
  });
}
