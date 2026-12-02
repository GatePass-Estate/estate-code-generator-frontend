import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { queryKeys } from '@/src/shared/services/api/queryKeys';
import {
  acceptRegistration,
  denyRegistration,
  getPendingRegistrations,
} from '@/src/features/admin/services/registrationRequests';

/** Pending self-registration requests, and approving or denying them. */
export function useRegistrationRequests() {
  const queryClient = useQueryClient();
  const refreshList = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.registrationRequests.all });

  const query = useQuery({
    queryKey: queryKeys.registrationRequests.all,
    queryFn: getPendingRegistrations,
  });

  const approve = useMutation({
    mutationFn: acceptRegistration,
    onSuccess: () => {
      void refreshList();
      // Approving creates a user, so the estate's user list and seat count change too.
      void queryClient.invalidateQueries({ queryKey: queryKeys.estateUsers.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.users.all });
    },
  });

  const deny = useMutation({
    mutationFn: denyRegistration,
    onSuccess: () => void refreshList(),
  });

  return { query, requests: query.data?.items ?? [], approve, deny };
}
