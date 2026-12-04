import { raiseApiError } from '@/src/shared/services/api/errors';
import Api from '@/src/shared/services/api/client';
import { searchPublicEstates } from '@/src/features/admin/services/estate';
import type {
  RegistrationLinkInfo,
  RegistrationLinkInfoResponse,
  SelfRegistrationPayload,
  SelfRegistrationResponse,
} from '@/src/features/auth/types/selfRegistration';
import {
  fillEstateLocation,
  toRegistrationLinkInfo,
} from '@/src/features/auth/utils/selfRegistration';

/**
 * City, state and postal code from the public estate search, for links whose validate response
 * leaves them blank. Nothing is found when the search fails or the name does not match.
 */
async function lookupEstateLocation(estateName: string) {
  try {
    const { items } = await searchPublicEstates(estateName);
    const wanted = estateName.trim().toLowerCase();
    const match = items.find((item) => item.name?.trim().toLowerCase() === wanted);
    return {
      city: match?.city || match?.lga || '',
      state: match?.state || '',
      postalCode: match?.postal_code || '',
    };
  } catch {
    return { city: '', state: '', postalCode: '' };
  }
}

/** GET /registration/validate — public. Throws with the server's message for a bad or expired link. */
export async function validateRegistrationLink(token: string): Promise<RegistrationLinkInfo> {
  let response: RegistrationLinkInfoResponse;
  try {
    const { data } = await Api().get<RegistrationLinkInfoResponse>('/registration/validate', {
      params: { token },
    });
    response = data;
  } catch (error: unknown) {
    raiseApiError(error, 'This registration link is invalid or has expired');
  }

  const info = toRegistrationLinkInfo(response);
  const complete = info.city && info.state && info.postalCode;
  if (!complete && info.estateName) {
    return fillEstateLocation(info, await lookupEstateLocation(info.estateName));
  }
  return info;
}

/** POST /registration/apply — public. Creates a pending request an admin must approve. */
export async function applyForRegistration(
  payload: SelfRegistrationPayload
): Promise<SelfRegistrationResponse> {
  try {
    const { data } = await Api().post<SelfRegistrationResponse>('/registration/apply', payload);
    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not submit your registration');
  }
}
