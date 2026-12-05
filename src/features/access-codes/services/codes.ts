import { raiseApiError } from '@/src/shared/services/api/errors';
import Api from '@/src/shared/services/api/client';
import {
  Codes,
  CodesApiResponse,
  ExtendCodeResponse,
  FreezeCodeResponse,
  GenerateCodePayload,
} from '@/src/features/access-codes/types/codes';
import { GenderType, RelationshipType } from '@/src/shared/types/general';

export async function getAllCodes(id: string): Promise<CodesApiResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(`/codeservice/all/${id}?receiver=visitor`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch code', true);
  }
}

export async function getUpcomingCodes(id: string): Promise<CodesApiResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(`/codeservice/all/${id}?receiver=visitor&upcoming=true`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch upcoming codes', true);
  }
}

export async function getMyCode(id: string): Promise<Codes> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(`/codeservice/all/${id}?receiver=resident`);
    const data = axiosRes.data;

    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch code', true);
  }
}

export async function validateCode(code: string): Promise<Codes> {
  try {
    const api = Api('code');
    const hashed = encodeURIComponent(String(code).replace(/\s+/g, '').trim());
    const axiosRes = await api.get(`/codeservice/${hashed}`);
    const data = axiosRes.data;

    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch code', true);
  }
}

export const deleteCode = async (code: string): Promise<boolean> => {
  try {
    const api = Api('code');
    const hashed = encodeURIComponent(String(code).replace(/\s+/g, '').trim());

    const axiosRes = await api.delete(`/codeservice/${hashed}`);
    const data = axiosRes.data;

    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'An error occured', true);
  }
};

export const freezeCode = async (code: string, frozen: boolean): Promise<FreezeCodeResponse> => {
  try {
    const api = Api('code');
    const hashed = encodeURIComponent(String(code).replace(/\s+/g, '').trim());

    const axiosRes = await api.patch(`/codeservice/${hashed}/freeze`, { frozen });
    const data = axiosRes.data;

    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not freeze code', true);
  }
};

export const extendCode = async (code: string): Promise<ExtendCodeResponse> => {
  try {
    const api = Api('code');
    const hashed = encodeURIComponent(String(code).replace(/\s+/g, '').trim());

    const axiosRes = await api.patch(`/codeservice/${hashed}/extend`);
    const data = axiosRes.data as ExtendCodeResponse;

    if (data?.success === false) {
      throw new Error(data.message || 'Could not extend code');
    }

    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not extend code', true);
  }
};

export const generateCode = async (
  payload: {
    user_id: string;
    estate_id: string;
    visitor_fullname?: string;
    relationship_with_resident?: RelationshipType;
    gender?: GenderType;
    is_subordinate?: boolean;
    additional_note?: string | null;
    guest_email?: string | null;
    send_code_to_email?: boolean;
    /** A `null` start means "now" on the server. */
    validity_period?: { start: string | null; end: string } | null;
    validity_window?: { start: string; end: string } | null;
  },
  type: 'visitor' | 'resident' = 'visitor'
): Promise<GenerateCodePayload> => {
  try {
    const api = Api('code');

    const body: Record<string, unknown> = {
      user_id: payload.user_id,
      estate_id: payload.estate_id,
      visitor_fullname: payload.visitor_fullname,
      relationship_with_resident: payload.relationship_with_resident,
      gender: payload.gender,
    };

    if (type === 'visitor') {
      if (payload.validity_period) body.validity_period = payload.validity_period;
      if (payload.validity_window) body.validity_window = payload.validity_window;
      if (typeof payload.is_subordinate === 'boolean') {
        body.is_subordinate = payload.is_subordinate;
      }
      if (payload.additional_note?.trim()) body.additional_note = payload.additional_note.trim();
      if (payload.guest_email?.trim()) body.guest_email = payload.guest_email.trim();
      if (typeof payload.send_code_to_email === 'boolean') {
        body.send_code_to_email = payload.send_code_to_email;
      }
    }

    const axiosRes = await api.post(`/codeservice?receiver=${type}`, body);
    const data = axiosRes.data;

    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'An error occured', true);
  }
};

export type ShareCodeResponse = {
  shared: boolean;
  email_share_count: number;
};

/** Resend an existing visitor code by email. Server hard-caps at 3 sends per code. */
export const sendCodeToEmail = async (code: string): Promise<ShareCodeResponse> => {
  try {
    const api = Api('code');
    // OpenAPI: POST /codeservice/{code}/share (no body — uses guest_email stored on the code).
    const hashed = encodeURIComponent(String(code).replace(/\s+/g, '').trim());
    const axiosRes = await api.post(`/codeservice/${hashed}/share`);
    return axiosRes.data as ShareCodeResponse;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not send code to email', true);
  }
};
