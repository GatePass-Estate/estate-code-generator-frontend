import { raiseApiError } from '@/src/shared/services/api/errors';
import Api from '@/src/shared/services/api/client';
import type {
  BroadcastAudienceRole,
  BroadcastItem,
  BroadcastListResponse,
  BroadcastViewerItem,
  BroadcastViewerListResponse,
  CreateBroadcastPayload,
} from '@/src/features/notifications/types/broadcast';

/** Page size for the viewers request. The API default is 20. */
const VIEWERS_PAGE_SIZE = 50;

/** One page of people who have read a broadcast (sender-only endpoint). */
export async function listBroadcastViewers(
  broadcast_id: string,
  page = 1,
  limit = VIEWERS_PAGE_SIZE
): Promise<BroadcastViewerListResponse> {
  try {
    const api = Api();
    const axiosRes = await api.get(`/broadcasts/${broadcast_id}/viewers`, {
      params: { page, limit },
    });
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not load viewers');
  }
}

/** Every viewer of a broadcast, fetched page by page until the total is reached. */
export async function listAllBroadcastViewers(
  broadcast_id: string
): Promise<BroadcastViewerItem[]> {
  const first = await listBroadcastViewers(broadcast_id, 1, VIEWERS_PAGE_SIZE);
  const viewers = [...(first?.items ?? [])];
  const total = first?.total ?? viewers.length;

  for (let page = 2; viewers.length < total; page += 1) {
    const next = await listBroadcastViewers(broadcast_id, page, VIEWERS_PAGE_SIZE);
    const items = next?.items ?? [];
    if (items.length === 0) break;
    viewers.push(...items);
  }
  return viewers;
}

/** Broadcasts visible to the current user. Dismissed ones are already excluded. */
/**
 * Every broadcast in the estate, for admins: GET /broadcasts/admin. `audience`
 * is sent as repeated query values (`audience=resident&audience=security`).
 * An empty list sends no audience filter.
 */
export async function listAdminBroadcasts(
  page = 1,
  limit = 20,
  audience: BroadcastAudienceRole[] = []
): Promise<BroadcastListResponse> {
  try {
    const api = Api();
    const axiosRes = await api.get(`/broadcasts/admin`, {
      params: { page, limit, audience: audience.length ? audience : undefined },
      paramsSerializer: {
        serialize: (p) =>
          Object.entries(p)
            .filter(([, v]) => v !== undefined && v !== null && v !== '')
            .flatMap(([k, v]) =>
              Array.isArray(v)
                ? v.map((item) => `${encodeURIComponent(k)}=${encodeURIComponent(String(item))}`)
                : [`${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`]
            )
            .join('&'),
      },
    });
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not load messages');
  }
}

/** One broadcast for the admin tool, from the estate-wide admin endpoint (not scoped to the admin's role). */
export async function getAdminBroadcast(broadcast_id: string): Promise<BroadcastItem> {
  try {
    const api = Api();
    const axiosRes = await api.get(`/broadcasts/admin/${broadcast_id}`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not load this message');
  }
}

export async function listBroadcasts(page = 1, limit = 20): Promise<BroadcastListResponse> {
  try {
    const api = Api();
    const axiosRes = await api.get(`/broadcasts`, { params: { page, limit } });
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not load messages');
  }
}

export async function getBroadcast(broadcast_id: string): Promise<BroadcastItem> {
  try {
    const api = Api();
    const axiosRes = await api.get(`/broadcasts/${broadcast_id}`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not load this message');
  }
}

export async function getUnreadBroadcastCount(): Promise<{ count: number }> {
  try {
    const api = Api();
    const axiosRes = await api.get(`/broadcasts/unread-count`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not load unread count');
  }
}

/**
 * Marks a broadcast read for this user. The item stays in their list — it just
 * stops counting as unread, which is what the popup's "Got it!" does.
 */
export async function markBroadcastRead(broadcast_id: string): Promise<{ id: string }> {
  try {
    const api = Api();
    const axiosRes = await api.post(`/broadcasts/${broadcast_id}/read`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not mark this as read');
  }
}

/**
 * Removes a broadcast from this user's list only (it stays live for everyone
 * else). This is the swipe-to-delete action.
 *
 * AD-category broadcasts are rejected by the API with a 400.
 */
export async function dismissBroadcast(broadcast_id: string): Promise<{ id: string }> {
  try {
    const api = Api();
    const axiosRes = await api.post(`/broadcasts/${broadcast_id}/dismiss`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not remove this message');
  }
}

/** Clears every dismissible broadcast from this user's list. */
export async function dismissAllBroadcasts(): Promise<{ dismissed?: number }> {
  try {
    const api = Api();
    const axiosRes = await api.post(`/broadcasts/dismiss-all`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not clear your messages');
  }
}

/**
 * True when a failure was the paid-plan gate rather than a real error.
 *
 * `POST /broadcasts` is entitlement-gated: estates on the free tier get a 403
 * reading `Estate is not entitled to 'admin_broadcast'`, which deserves an
 * upgrade prompt rather than a generic failure message.
 */
export function isBroadcastEntitlementError(message?: string | null): boolean {
  if (!message) return false;
  const normalised = message.toLowerCase();
  return normalised.includes('not entitled') && normalised.includes('admin_broadcast');
}

/**
 * Deletes a broadcast for everyone. Only the sender or a root user may do this;
 * the API rejects anyone else.
 */
export async function deleteBroadcast(broadcast_id: string): Promise<{ is_deleted: boolean }> {
  try {
    const api = Api();
    const axiosRes = await api.delete(`/broadcasts/${broadcast_id}`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not delete this broadcast');
  }
}

/** Admin/primary-admin only: sends a new broadcast. */
export async function createBroadcast(payload: CreateBroadcastPayload): Promise<{ id: string }> {
  try {
    const api = Api();
    const axiosRes = await api.post(`/broadcasts`, payload);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not send broadcast');
  }
}
