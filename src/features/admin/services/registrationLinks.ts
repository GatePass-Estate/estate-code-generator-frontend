import { isAxiosError } from 'axios';
import { raiseApiError } from '@/src/shared/services/api/errors';
import Api from '@/src/shared/services/api/client';
import type {
  GenerateRegistrationLinkResponse,
  RegistrationLinkListResponse,
} from '@/src/features/admin/types/registrationLink';

/** Where the public registration page lives. The list endpoint returns only the token. */
const REGISTRATION_BASE_URL = 'https://app.gatepassng.com';

export const buildRegistrationUrl = (token: string): string =>
  `${REGISTRATION_BASE_URL}/register?token=${encodeURIComponent(token)}`;

/** POST /registration/link — primary admin only. Replaces any link that is already active. */
export const generateRegistrationLink = async (): Promise<GenerateRegistrationLinkResponse> => {
  try {
    const { data } = await Api().post<GenerateRegistrationLinkResponse>('/registration/link', {});
    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not generate the registration link');
  }
};

/** GET /registration/link — the estate's links, newest page first. */
export const getRegistrationLinks = async (): Promise<RegistrationLinkListResponse> => {
  try {
    const { data } = await Api().get<RegistrationLinkListResponse>('/registration/link', {
      params: { page: 1, limit: 20 },
    });
    return data;
  } catch (error: unknown) {
    // No link yet: the screen offers to generate one.
    if (isAxiosError(error) && error.response?.status === 404) {
      return { items: [], total: 0, page: 1, limit: 20 };
    }
    raiseApiError(error, 'Could not load the registration link');
  }
};

/** DELETE /registration/link/{id} — the link stops accepting new requests. */
export const revokeRegistrationLink = async (linkId: string): Promise<void> => {
  try {
    await Api().delete(`/registration/link/${encodeURIComponent(linkId)}`);
  } catch (error: unknown) {
    raiseApiError(error, 'Could not revoke the registration link');
  }
};
