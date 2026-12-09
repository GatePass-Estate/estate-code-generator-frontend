import { useQuery } from '@tanstack/react-query';
import { DUMMY_VIEWERS, findDummyBroadcast } from '@/src/features/admin/data/dummyBroadcasts';
import { listAllBroadcastViewers } from '@/src/features/notifications/services/broadcast';
import { toBroadcastViewer, type BroadcastViewer } from '@/src/features/admin/utils/broadcastList';
import { errorMessage as thrownMessage } from '@/src/shared/services/api/errors';
import { queryKeys } from '@/src/shared/services/api/queryKeys';

/**
 * Who has read a broadcast, from GET /broadcasts/{id}/viewers (sender only).
 *
 * Dummy broadcast ids (see dummyBroadcasts.ts) get the static design viewers and
 * never call the API. Every other id is fetched.
 */
export function useBroadcastViewers(broadcastId: string | undefined): {
  viewers: BroadcastViewer[];
  loading: boolean;
  errorMessage: string;
} {
  const dummy = findDummyBroadcast(broadcastId);

  const query = useQuery({
    queryKey: queryKeys.broadcasts.viewers(broadcastId ?? ''),
    queryFn: () => listAllBroadcastViewers(broadcastId as string),
    enabled: !!broadcastId && !dummy,
  });

  if (dummy) return { viewers: DUMMY_VIEWERS, loading: false, errorMessage: '' };

  return {
    viewers: (query.data ?? []).map(toBroadcastViewer),
    loading: query.isPending && !!broadcastId,
    errorMessage: query.isError ? thrownMessage(query.error) || 'Could not load viewers.' : '',
  };
}
