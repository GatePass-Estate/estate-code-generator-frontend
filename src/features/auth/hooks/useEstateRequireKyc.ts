import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/src/shared/services/api/queryClient';
import { queryKeys } from '@/src/shared/services/api/queryKeys';
import { useUserStore } from '@/src/store/userStore';
import { getEstateSettings } from '@/src/features/admin/services/estateSettings';
import {
  VERIFICATION_REQUIRED_ROLES,
  isKycEnforced,
} from '@/src/features/auth/utils/kycRequirement';

/** A minute: a primary admin switching KYC off reaches everyone's app quickly. */
const SETTINGS_STALE_MS = 60 * 1000;

const settingsQuery = {
  queryKey: queryKeys.estateSettings.all,
  queryFn: getEstateSettings,
  staleTime: SETTINGS_STALE_MS,
};

/** The estate's `require_kyc` flag: `undefined` until it has loaded. */
export function useEstateRequireKyc(): boolean | undefined {
  const role = useUserStore((s) => s.role);
  // Only roles that can be blocked need the setting, and the primary admin never is.
  const enabled = !!role && VERIFICATION_REQUIRED_ROLES.includes(role);
  const { data } = useQuery({ ...settingsQuery, enabled, retry: false });
  return data?.require_kyc;
}

/** Same flag for code outside React (a tap handler that has to answer before it renders). */
export async function fetchEstateRequireKyc(): Promise<boolean | undefined> {
  try {
    const settings = await queryClient.fetchQuery({ ...settingsQuery, retry: false });
    return settings.require_kyc;
  } catch {
    return undefined;
  }
}

/** Warms the flag at sign-in so a user in an estate with KYC off is never shown the prompt. */
export function prefetchEstateRequireKyc(role: string | null | undefined) {
  if (!isKycEnforced(role, undefined)) return;
  void queryClient.prefetchQuery({ ...settingsQuery, retry: false });
}
