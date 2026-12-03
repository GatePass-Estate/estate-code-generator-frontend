import Api from '@/src/shared/services/api/client';
import { toApiError } from '@/src/shared/services/api/errors';
import {
  DeleteGuestResponse,
  Guest,
  GuestApiResponse,
  ListGuestsParams,
  UpdateGuestApiResponse,
  UpdateGuestPayload,
} from '@/src/features/visitors/types/guests';
import {
  coerceSubordinateFlag,
  forgetGuestSubordinateFlag,
  mergeGuestSnapshots,
  normalizeGuest,
  readSubordinateFlag,
  rememberGuestSnapshot,
  rememberGuestSubordinateFlag,
} from '@/src/features/visitors/utils/guestFlags';
import { useUserStore } from '@/src/store/userStore';
import { GenderType, RelationshipType } from '@/src/shared/types/general';
import { getErrorMessage } from '@/src/shared/utils/helpers';
import { logger } from '@/src/shared/utils/logger';

function isNoFieldsToUpdateError(error: unknown): boolean {
  return getErrorMessage(error).toLowerCase().includes('no fields to update');
}

function sameEmail(a?: string | null, b?: string | null): boolean {
  return (a?.trim() || '') === (b?.trim() || '');
}

/** Fields the update endpoint actually persists (is_subordinate is handled separately). */
function buildChangedGuestFields(current: Guest, payload: UpdateGuestPayload): UpdateGuestPayload {
  const next: UpdateGuestPayload = {};

  if (
    payload.guest_name != null &&
    payload.guest_name.trim() &&
    payload.guest_name.trim() !== current.guest_name
  ) {
    next.guest_name = payload.guest_name.trim();
  }
  if (payload.gender != null && payload.gender !== current.gender) {
    next.gender = payload.gender;
  }
  if (payload.relationship != null && payload.relationship !== current.relationship) {
    next.relationship = payload.relationship;
  }
  if (payload.email !== undefined && !sameEmail(payload.email, current.email)) {
    next.email = payload.email?.trim() || null;
  }
  if (
    payload.guest_phone_number !== undefined &&
    (payload.guest_phone_number || null) !== (current.guest_phone_number || null)
  ) {
    next.guest_phone_number = payload.guest_phone_number;
  }

  return next;
}

function buildGuestQuery(params: ListGuestsParams = {}) {
  const search = new URLSearchParams();
  const page = params.page ?? 1;
  const limit = params.limit ?? 6;

  search.set('page', String(page));
  search.set('limit', String(limit));

  if (params.guest_name?.trim()) search.set('guest_name', params.guest_name.trim());
  if (params.guest_phone_number?.trim()) {
    search.set('guest_phone_number', params.guest_phone_number.trim());
  }
  if (params.guest_gender?.trim()) search.set('guest_gender', params.guest_gender.trim());
  if (params.relationship?.trim()) search.set('relationship', params.relationship.trim());
  if (params.email?.trim()) search.set('email', params.email.trim());
  if (typeof params.is_subordinate === 'boolean') {
    search.set('is_subordinate', String(params.is_subordinate));
  }
  if (params.from_date) search.set('from_date', params.from_date);
  if (params.to_date) search.set('to_date', params.to_date);

  return `?${search.toString()}`;
}

export const getMyGuests = async (
  pageOrParams: number | ListGuestsParams = 1,
  limit: number = 6
): Promise<GuestApiResponse> => {
  try {
    const params: ListGuestsParams =
      typeof pageOrParams === 'number'
        ? { page: pageOrParams, limit }
        : { page: 1, limit: 6, ...pageOrParams };

    const api = Api();
    const axiosRes = await api.get(`/users/guest${buildGuestQuery(params)}`);
    const data = axiosRes.data as GuestApiResponse;
    let items = Array.isArray(data?.items) ? data.items.map((item) => normalizeGuest(item)) : [];

    // Enforce the flag locally even if the API ignores `is_subordinate` query params.
    if (typeof params.is_subordinate === 'boolean') {
      items = items.filter(
        (guest) => coerceSubordinateFlag(guest.is_subordinate) === params.is_subordinate
      );
    }

    return {
      ...data,
      // First page: inject only matching just-saved rows; never override API flags.
      items: (params.page ?? 1) <= 1 ? mergeGuestSnapshots(items, params.is_subordinate) : items,
    };
  } catch (error) {
    throw toApiError(error);
  }
};

export const deleteMyGuest = async (id: string): Promise<DeleteGuestResponse> => {
  try {
    const api = Api();
    const axiosRes = await api.delete(`/users/guest/${id}`);
    forgetGuestSubordinateFlag(id);
    return axiosRes.data;
  } catch (error) {
    throw toApiError(error);
  }
};

export const getSingleGuest = async (
  id: string,
  options?: { applyOverride?: boolean }
): Promise<Guest> => {
  try {
    const api = Api();
    const axiosRes = await api.get(`/users/guest/${id}`);
    return normalizeGuest(axiosRes.data, options);
  } catch (error) {
    throw toApiError(error);
  }
};

function createdGuestId(data: unknown): string {
  const root = (data ?? {}) as Record<string, unknown>;
  const nested =
    root.data && typeof root.data === 'object' ? (root.data as Record<string, unknown>) : null;
  const raw =
    nested?.id ?? nested?.guest_id ?? nested?.guestId ?? root.id ?? root.guest_id ?? root.guestId;
  if (typeof raw === 'string' && raw.length > 0) return raw;
  if (typeof raw === 'number' && Number.isFinite(raw)) return String(raw);
  return '';
}

export const createGuest = async (payload: {
  resident_id: string;
  guest_name: string;
  gender: GenderType;
  relationship: RelationshipType;
  guest_phone_number?: string | null;
  email?: string | null;
  is_subordinate?: boolean;
}): Promise<Guest> => {
  try {
    const api = Api();
    const wantsSubordinate = Boolean(payload.is_subordinate);
    const email = payload.email?.trim() || null;
    const body: Record<string, unknown> = {
      resident_id: payload.resident_id,
      guest_name: payload.guest_name,
      gender: payload.gender,
      relationship: payload.relationship,
      is_subordinate: wantsSubordinate,
    };
    if (payload.guest_phone_number) body.guest_phone_number = payload.guest_phone_number;
    if (email) body.email = email;

    const axiosRes = await api.post(`/users/guest/register`, body);
    const id = createdGuestId(axiosRes.data);
    if (!id) {
      throw toApiError(
        new Error('Guest was created but no id was returned.'),
        'Guest was created but no id was returned.',
        false
      );
    }

    const createdAt = String(
      (axiosRes.data as { created_at?: string })?.created_at ?? new Date().toISOString()
    );

    let fetched: Guest | null = null;
    let fetchedRaw: unknown = null;
    try {
      const detail = await api.get(`/users/guest/${id}`);
      fetchedRaw = detail.data;
      fetched = normalizeGuest(detail.data);
    } catch {
      // Register succeeded; list/detail can lag. Seed from the request payload.
    }

    // Only recreate when the API explicitly returned the opposite flag.
    // Omitting the field is treated as unknown (do not delete/recreate).
    const apiFlag = readSubordinateFlag(fetchedRaw);
    if (fetched && apiFlag !== null && apiFlag !== wantsSubordinate) {
      try {
        await deleteMyGuest(id);
        const retryRes = await api.post(`/users/guest/register`, body);
        const retryId = createdGuestId(retryRes.data);
        if (retryId) {
          try {
            const detail = await api.get(`/users/guest/${retryId}`);
            fetched = normalizeGuest(detail.data);
          } catch {
            fetched = null;
          }
          const retryCreatedAt = String(
            (retryRes.data as { created_at?: string })?.created_at ?? new Date().toISOString()
          );
          const created: Guest = {
            id: fetched?.id || retryId,
            resident_id: fetched?.resident_id || payload.resident_id,
            guest_name: payload.guest_name,
            gender: payload.gender,
            guest_phone_number: payload.guest_phone_number ?? fetched?.guest_phone_number ?? null,
            relationship: payload.relationship,
            email,
            is_subordinate: wantsSubordinate,
            created_at: fetched?.created_at || retryCreatedAt,
            updated_at: fetched?.updated_at || retryCreatedAt,
            is_deleted: fetched?.is_deleted ?? false,
          };
          rememberGuestSnapshot(created);
          rememberGuestSubordinateFlag(created.id, wantsSubordinate);
          return created;
        }
      } catch {
        // Fall through and return the original register result with the intended flag.
      }
    }

    const created: Guest = {
      id: fetched?.id || id,
      resident_id: fetched?.resident_id || payload.resident_id,
      guest_name: payload.guest_name,
      gender: payload.gender,
      guest_phone_number: payload.guest_phone_number ?? fetched?.guest_phone_number ?? null,
      relationship: payload.relationship,
      email,
      is_subordinate: wantsSubordinate,
      created_at: fetched?.created_at || createdAt,
      updated_at: fetched?.updated_at || createdAt,
      is_deleted: fetched?.is_deleted ?? false,
    };
    rememberGuestSnapshot(created);
    rememberGuestSubordinateFlag(created.id, wantsSubordinate);
    return created;
  } catch (error) {
    throw toApiError(error);
  }
};

export const updateGuest = async (
  id: string,
  payload: UpdateGuestPayload
): Promise<UpdateGuestApiResponse> => {
  try {
    const api = Api();
    const axiosRes = await api.patch(`/users/guest/${id}`, payload);
    return axiosRes.data;
  } catch (error) {
    throw toApiError(error);
  }
};

/**
 * Save guest edits. Persists regular fields via PATCH when they changed.
 * `is_subordinate` is not reliably updated by PATCH on this API ("no fields to update"),
 * so a flag change recreates the guest through register instead.
 */
export const saveGuestUpdate = async (id: string, payload: UpdateGuestPayload): Promise<Guest> => {
  // Use API truth (no session override) so we still recreate when the backend dropped the flag.
  const current = await getSingleGuest(id, { applyOverride: false });
  const wantsSubordinate =
    typeof payload.is_subordinate === 'boolean' ? payload.is_subordinate : null;
  const changedFields = buildChangedGuestFields(current, payload);

  if (Object.keys(changedFields).length > 0) {
    try {
      await updateGuest(id, changedFields);
    } catch (error) {
      // Unchanged payloads (or backends that reject empty diffs) should not block a
      // subordinate flag change handled below.
      if (!isNoFieldsToUpdateError(error)) throw error;
    }
  }

  let latest =
    Object.keys(changedFields).length > 0
      ? await getSingleGuest(id, { applyOverride: false })
      : current;

  if (wantsSubordinate === null || Boolean(latest.is_subordinate) === wantsSubordinate) {
    const resolvedFlag =
      wantsSubordinate === null ? Boolean(latest.is_subordinate) : wantsSubordinate;
    const saved: Guest = {
      ...latest,
      guest_name: payload.guest_name?.trim() || latest.guest_name,
      gender: ((payload.gender as GenderType) || latest.gender) as Guest['gender'],
      relationship: ((payload.relationship as RelationshipType) ||
        latest.relationship) as Guest['relationship'],
      email: payload.email === undefined ? latest.email : payload.email,
      is_subordinate: resolvedFlag,
    };
    rememberGuestSnapshot(saved);
    return saved;
  }

  const gender = ((payload.gender as GenderType) || latest.gender) as GenderType;
  const relationship = ((payload.relationship as RelationshipType) ||
    latest.relationship) as RelationshipType;
  if (!gender || !relationship) {
    throw toApiError(
      new Error('Guest gender and relationship are required to update subordinate status.'),
      'Guest gender and relationship are required to update subordinate status.',
      false
    );
  }

  const residentId = latest.resident_id || useUserStore.getState().user_id || current.resident_id;
  if (!residentId) {
    throw toApiError(
      new Error('Could not determine the resident for this guest.'),
      'Could not determine the resident for this guest.',
      false
    );
  }

  const nextGuest = {
    resident_id: residentId,
    guest_name: payload.guest_name?.trim() || latest.guest_name,
    gender,
    relationship,
    guest_phone_number:
      payload.guest_phone_number === undefined
        ? latest.guest_phone_number
        : payload.guest_phone_number,
    email:
      payload.email === undefined ? latest.email?.trim() || null : payload.email?.trim() || null,
    is_subordinate: wantsSubordinate,
  };

  // Delete first so a unique (resident, name) constraint cannot block recreate.
  const snapshot = { ...latest };
  try {
    await deleteMyGuest(id);
  } catch (error) {
    throw toApiError(error, 'Could not replace this guest to update subordinate status.', false);
  }

  try {
    // createGuest already forces is_subordinate from the register payload.
    return await createGuest(nextGuest);
  } catch (error) {
    logger.error('Could not recreate guest for subordinate update', error);
    try {
      await createGuest({
        resident_id: snapshot.resident_id || residentId,
        guest_name: snapshot.guest_name,
        gender: snapshot.gender as GenderType,
        relationship: snapshot.relationship as RelationshipType,
        guest_phone_number: snapshot.guest_phone_number,
        email: snapshot.email ?? null,
        is_subordinate: Boolean(snapshot.is_subordinate),
      });
    } catch (restoreError) {
      logger.error('Could not restore guest after failed subordinate update', restoreError);
    }
    throw toApiError(
      error,
      getErrorMessage(error)?.trim() ||
        'Could not save subordinate status. Try Add Subordinate for a new entry.',
      false
    );
  }
};
