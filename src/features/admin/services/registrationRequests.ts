import { isAxiosError } from 'axios';
import { raiseApiError } from '@/src/shared/services/api/errors';
import Api from '@/src/shared/services/api/client';
import type { RegistrationRequestListResponse } from '@/src/features/admin/types/registrationRequest';

/** GET /registration/pending — admins see their estate's applications, newest first. */
export const getPendingRegistrations = async (): Promise<RegistrationRequestListResponse> => {
  try {
    const { data } = await Api().get<RegistrationRequestListResponse>('/registration/pending', {
      params: { status: 'pending', page: 1, limit: 50 },
    });
    return data;
  } catch (error: unknown) {
    // Nothing to list (or the server has no registration feature yet): show the empty state.
    if (isAxiosError(error) && error.response?.status === 404) {
      return { items: [], total: 0, page: 1, limit: 50 };
    }
    raiseApiError(error, 'Could not load registration requests');
  }
};

/** POST /registration/pending/{id}/accept — creates the user and emails them to set up. */
export const acceptRegistration = async (id: string): Promise<void> => {
  try {
    await Api().post(`/registration/pending/${encodeURIComponent(id)}/accept`);
  } catch (error: unknown) {
    raiseApiError(error, 'Could not approve this registration');
  }
};

/** POST /registration/pending/{id}/deny */
export const denyRegistration = async (id: string): Promise<void> => {
  try {
    await Api().post(`/registration/pending/${encodeURIComponent(id)}/deny`);
  } catch (error: unknown) {
    raiseApiError(error, 'Could not deny this registration');
  }
};
