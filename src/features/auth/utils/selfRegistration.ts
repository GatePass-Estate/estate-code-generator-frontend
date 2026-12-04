import type { FormData, FormErrors } from '@/src/shared/types/general';
import type {
  RegistrationLinkInfo,
  RegistrationLinkInfoResponse,
  SelfRegistrationPayload,
} from '@/src/features/auth/types/selfRegistration';
import { formatRegistrationAddress } from '@/src/features/auth/utils/registrationValidation';

/** Estate location from the link, with blanks where the backend did not send a value. */
export function toRegistrationLinkInfo(
  response: RegistrationLinkInfoResponse,
  fallbackCity = ''
): RegistrationLinkInfo {
  return {
    estateName: response.estate_name?.trim() ?? '',
    city: (response.estate_city || response.city || response.lga || fallbackCity || '').trim(),
    state: (response.estate_state || response.state || '').trim(),
    postalCode: (response.estate_postal_code || response.postal_code || '').trim(),
  };
}

/**
 * Fills any blank estate location field from another source (the public estate search). Values
 * the link already sent are kept.
 */
export function fillEstateLocation(
  info: RegistrationLinkInfo,
  fallback: Partial<Omit<RegistrationLinkInfo, 'estateName'>>
): RegistrationLinkInfo {
  return {
    ...info,
    city: info.city || (fallback.city ?? '').trim(),
    state: info.state || (fallback.state ?? '').trim(),
    postalCode: info.postalCode || (fallback.postalCode ?? '').trim(),
  };
}

/**
 * Address step for someone who opened a link. There is no household to pick (an admin assigns
 * it when approving), and city, state and postal code are the estate's, so only a missing city
 * or state blocks the form.
 */
export function validateSelfRegistrationAddress(
  values: Pick<FormData, 'apartmentNumber' | 'apartmentName' | 'city' | 'state'>
): FormErrors {
  const errors: FormErrors = {};
  if (!values.apartmentNumber.trim()) {
    errors.apartmentNumber = 'Apartment number or suite is required';
  }
  if (!values.apartmentName.trim()) errors.apartmentName = 'Apartment name is required';
  if (!values.city.trim()) errors.city = 'City is required';
  if (!values.state.trim()) errors.state = 'State is required';
  return errors;
}

export function buildSelfRegistrationPayload(
  token: string,
  form: FormData
): SelfRegistrationPayload {
  return {
    token,
    first_name: form.firstName.trim(),
    last_name: form.lastName.trim(),
    email: form.email.trim(),
    phone_number: form.phoneNumber.trim(),
    home_address: formatRegistrationAddress(form),
    gender: form.gender as SelfRegistrationPayload['gender'],
    role: form.userType as SelfRegistrationPayload['role'],
  };
}
