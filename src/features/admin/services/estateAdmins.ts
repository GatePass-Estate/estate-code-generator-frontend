import Api from '@/src/shared/services/api/client';
import { toApiError } from '@/src/shared/services/api/errors';

export type EstateAdminRole = 'admin' | 'primary_admin' | string;

export type EstateAdmin = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string | null;
  home_address?: string | null;
  role: EstateAdminRole;
};

export type EstateAdminListResponse = {
  total: number;
  page: number;
  limit: number;
  items: EstateAdmin[];
};

export async function listEstateAdmins(
  page = 1,
  limit = 20,
  estateId?: string
): Promise<EstateAdminListResponse> {
  try {
    const api = Api();
    const search = new URLSearchParams({
      page: String(page),
      limit: String(limit),
    });
    if (estateId) search.set('estate_id', estateId);
    const axiosRes = await api.get(`/estates/admins?${search.toString()}`);
    return axiosRes.data;
  } catch (error) {
    throw toApiError(error);
  }
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Returns a displayable photo URI, or null when unavailable. */
export async function getEstateAdminPhotoUrl(adminId: string): Promise<string | null> {
  try {
    const api = Api();
    // Native Image cannot reliably consume blob: URLs, so use a data URI everywhere.
    const axiosRes = await api.get(`/estates/admins/${adminId}/photo`, {
      responseType: 'arraybuffer',
    });
    const data = axiosRes.data as ArrayBuffer;
    if (!data || data.byteLength === 0) return null;
    const contentType =
      String(axiosRes.headers['content-type'] ?? 'image/jpeg').split(';')[0] || 'image/jpeg';
    return `data:${contentType};base64,${arrayBufferToBase64(data)}`;
  } catch {
    return null;
  }
}
