export type RegistrationStatus = 'pending' | 'accepted' | 'denied';

/** A person who applied through the estate's self-registration link. */
export type RegistrationRequest = {
  id: string;
  estate_id: string;
  registration_link_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number?: string | null;
  home_address: string;
  gender: 'male' | 'female' | 'prefer_not_to_say';
  role: 'resident' | 'security';
  status: RegistrationStatus;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
};

export type RegistrationRequestListResponse = {
  items: RegistrationRequest[];
  total: number;
  page: number;
  limit: number;
};
