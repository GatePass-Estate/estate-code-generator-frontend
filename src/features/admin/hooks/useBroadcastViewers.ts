import type { BroadcastViewer } from '@/src/features/admin/utils/broadcastList';

/**
 * Who has opened a broadcast.
 *
 * The API has no viewers endpoint yet, so this returns an empty list and the
 * screen shows its empty state. When the backend adds one (for example
 * `GET /broadcasts/{id}/viewers`), fetch it here and return the rows.
 */
export function useBroadcastViewers(_broadcastId: string | undefined): {
  viewers: BroadcastViewer[];
  loading: boolean;
} {
  return { viewers: [], loading: false };
}
