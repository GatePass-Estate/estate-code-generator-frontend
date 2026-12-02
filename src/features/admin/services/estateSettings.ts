import { raiseApiError } from '@/src/shared/services/api/errors';
import Api from '@/src/shared/services/api/client';
import type {
  EstateSettings,
  UpdateEstateSettingsPayload,
} from '@/src/features/admin/types/estateSettings';

/** GET /estates/settings — any member of the estate can read them. */
export const getEstateSettings = async (): Promise<EstateSettings> => {
  try {
    const { data } = await Api().get<EstateSettings>('/estates/settings');
    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not load the estate settings');
  }
};

/** PATCH /estates/settings — primary admin only. */
export const updateEstateSettings = async (
  payload: UpdateEstateSettingsPayload
): Promise<EstateSettings> => {
  try {
    const { data } = await Api().patch<EstateSettings>('/estates/settings', payload);
    return data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not save the estate settings');
  }
};
