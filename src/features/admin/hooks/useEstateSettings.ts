import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/src/shared/services/api/queryKeys';
import {
  getEstateSettings,
  updateEstateSettings,
} from '@/src/features/admin/services/estateSettings';
import type { EstateSettings } from '@/src/features/admin/types/estateSettings';

/** The estate's feature flags (Admin Tools → KYC Settings). */
export function useEstateSettings() {
  return useQuery({
    queryKey: queryKeys.estateSettings.all,
    queryFn: getEstateSettings,
  });
}

export function useUpdateEstateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateEstateSettings,
    onSuccess: (settings: EstateSettings) => {
      queryClient.setQueryData(queryKeys.estateSettings.all, settings);
    },
  });
}
