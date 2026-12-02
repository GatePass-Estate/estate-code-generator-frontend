import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/src/shared/services/api/queryKeys';
import {
  generateRegistrationLink,
  getRegistrationLinks,
  revokeRegistrationLink,
} from '@/src/features/admin/services/registrationLinks';
import type { RegistrationLink } from '@/src/features/admin/types/registrationLink';

/** A link people can still use: switched on and not past its expiry. */
export const isUsableLink = (link: RegistrationLink, now = Date.now()): boolean =>
  link.is_active && (!link.expires_at || new Date(link.expires_at).getTime() > now);

/**
 * The estate's self-registration link. The backend keeps one active link per estate (a new one
 * revokes the old), so the screen shows the newest usable link and nothing else.
 */
export function useRegistrationLink() {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: queryKeys.registrationLinks.all,
    queryFn: getRegistrationLinks,
  });

  const link =
    [...(query.data?.items ?? [])]
      .filter((item) => isUsableLink(item))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0] ??
    null;

  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.registrationLinks.all });

  const generate = useMutation({
    mutationFn: generateRegistrationLink,
    onSuccess: refresh,
  });

  const revoke = useMutation({
    mutationFn: revokeRegistrationLink,
    onSuccess: refresh,
  });

  return {
    link,
    isLoading: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    generate,
    revoke,
  };
}
