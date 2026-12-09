import { useMutation, useQueryClient } from '@tanstack/react-query';
import { deleteBroadcast } from '@/src/features/notifications/services/broadcast';
import { errorMessage as thrownMessage } from '@/src/shared/services/api/errors';
import { queryKeys } from '@/src/shared/services/api/queryKeys';

/**
 * Deletes a broadcast for everyone. On success, every cached broadcast list and
 * detail is refreshed so the deleted item disappears from the list.
 */
export function useDeleteBroadcast(broadcastId: string | undefined) {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: () => {
      if (!broadcastId) throw new Error('No broadcast selected');
      return deleteBroadcast(broadcastId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.broadcasts.all });
    },
  });

  return {
    deleting: mutation.isPending,
    deleteError: mutation.isError
      ? thrownMessage(mutation.error) || 'Could not delete this broadcast.'
      : '',
    deleteBroadcast: () => mutation.mutateAsync(),
    reset: mutation.reset,
  };
}
