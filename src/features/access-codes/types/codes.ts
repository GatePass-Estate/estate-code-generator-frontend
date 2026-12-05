import { GenderType } from '@/src/shared/types/general';

export type ReceiverType = 'visitor' | 'resident';

export type ValidityRange = {
  start: string | null;
  end: string | null;
};

export type Codes = {
  user_id: string;
  estate_id: string | null;
  visitor_fullname: string | null;
  relationship_with_resident: string;
  hashed_code: string;
  gender: GenderType;
  estate_name?: string | null;
  household_name?: string | null;
  valid_until: string;
  validity_period?: ValidityRange | null;
  validity_window?: ValidityRange | null;
  extended?: boolean;
  frozen?: boolean;
  is_expired: boolean;
  is_valid?: boolean;
  is_anomalous?: boolean | null;
  severity?: 'low' | 'medium' | 'high' | null;
  prediction_result_id?: string | null;
  receiver: ReceiverType;
  is_subordinate?: boolean;
  additional_note?: string | null;
  guest_email?: string | null;
  /** Times this code has been emailed; server caps at 3. */
  email_share_count?: number;
};

export type CodesApiResponse = {
  items: Codes[];
};

export type GenerateCodePayload = {
  hashed_code: string;
  valid_until: string;
};

export type FreezeCodeResponse = {
  hashed_code: string;
  frozen: boolean;
  is_valid?: boolean;
};

export type ExtendCodeResponse = {
  success?: boolean;
  hashed_code: string;
  valid_until: string;
  validity_period?: ValidityRange | null;
  extended?: boolean;
  message?: string;
};
