/** An estate's self-registration link (`GET /registration/link`). */
export type RegistrationLink = {
  id: string;
  estate_id: string;
  created_by: string;
  token: string;
  is_active: boolean;
  expires_at?: string | null;
  created_at: string;
};

export type RegistrationLinkListResponse = {
  items: RegistrationLink[];
  total: number;
  page: number;
  limit: number;
};

/** `POST /registration/link`. Generating a link revokes the estate's previous active one. */
export type GenerateRegistrationLinkResponse = {
  id: string;
  token: string;
  registration_url: string;
  is_active: boolean;
  expires_at?: string | null;
  created_at: string;
};
