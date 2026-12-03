import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import {
  getEstateAdminPhotoUrl,
  listEstateAdmins,
} from '@/src/features/admin/services/estateAdmins';
import { queryKeys } from '@/src/shared/services/api/queryKeys';

const PAGE = 1;

function nextAdminPage(lastPage: { page: number; limit: number; total: number }) {
  const loaded = lastPage.page * lastPage.limit;
  return loaded < lastPage.total ? lastPage.page + 1 : undefined;
}

export function useEstateAdminsInfinite(limit = 20, options: { enabled?: boolean } = {}) {
  return useInfiniteQuery({
    queryKey: queryKeys.estateAdmins.infinite(limit),
    queryFn: ({ pageParam }) => listEstateAdmins(pageParam, limit),
    initialPageParam: PAGE,
    getNextPageParam: nextAdminPage,
    enabled: options.enabled ?? true,
  });
}

export function useEstateAdminPhoto(adminId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.estateAdmins.photo(adminId),
    queryFn: () => getEstateAdminPhotoUrl(adminId),
    enabled: enabled && adminId.length > 0,
    staleTime: 60_000,
  });
}
