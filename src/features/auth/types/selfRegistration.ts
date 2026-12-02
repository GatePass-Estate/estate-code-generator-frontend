import type { GenderType } from '@/src/shared/types/general';

/** `GET /registration/validate?token=…` (public). Location fields appear once the backend sends them. */
export type RegistrationLinkInfoResponse = {
  valid: boolean;
  estate_name: string;
  city?: string | null;
  state?: string | null;
  lga?: string | null;
  postal_code?: string | null;
};

/** What the form needs from a valid link: the estate and its location, ready to prefill. */
export type RegistrationLinkInfo = {
  estateName: string;
  city: string;
  state: string;
  postalCode: string;
};

export type SelfRegistrationRole = 'resident' | 'security';

/** `POST /registration/apply` (public). The estate comes from the token. */
export type SelfRegistrationPayload = {
  token: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  home_address: string;
  gender: Exclude<GenderType, null>;
  role: SelfRegistrationRole;
};

export type SelfRegistrationResponse = {
  id: string;
  message: string;
};
