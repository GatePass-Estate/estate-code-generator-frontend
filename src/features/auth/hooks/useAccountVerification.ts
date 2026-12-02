import { useCallback } from 'react';
import { create } from 'zustand';
import { useUserStore } from '@/src/store/userStore';
import {
  fetchEstateRequireKyc,
  useEstateRequireKyc,
} from '@/src/features/auth/hooks/useEstateRequireKyc';
import { isKycEnforced } from '@/src/features/auth/utils/kycRequirement';
import {
  IdApproval,
  useProfileDocumentsStore,
} from '@/src/features/profile/store/profileDocumentsStore';

/**
 * Screens an unverified user can still open: home, notifications (they may carry the "verify your
 * ID" message), their profile (to upload the photo and ID), account settings and the Terms of
 * Service / Privacy Policy. Every other screen sends them back home with the verify prompt.
 */
const VERIFICATION_FREE_PATHS = [
  '/user',
  '/security',
  '/security/more',
  '/info-board',
  '/profile',
  '/profile/edit',
  '/profile/edit/password',
  '/settings',
  '/account-security',
  '/account-security/two-factor',
  '/account-security/recovery-codes',
  '/linked-devices',
  '/delete-account',
  '/auth/tos',
  '/auth/data-protection-policy',
];

/** Where a blocked user lands: their role's home screen. */
export function verificationHomeFor(role: string | null) {
  return role === 'security' ? '/security' : '/user';
}

export function isVerificationFreePath(pathname: string) {
  return VERIFICATION_FREE_PATHS.includes(pathname.replace(/\/+$/, '') || '/');
}

type VerifyAccountPromptStore = {
  visible: boolean;
  show: () => void;
  dismiss: () => void;
};

/** Drives the single app-wide Verify Account modal rendered by `VerifyAccountGuard`. */
export const useVerifyAccountPromptStore = create<VerifyAccountPromptStore>((set) => ({
  visible: false,
  show: () => set({ visible: true }),
  dismiss: () => set({ visible: false }),
}));

/**
 * Where the signed-in user stands on ID verification. `blocked` is true only once the documents
 * have loaded and show no admin-approved ID, so nobody is locked out while they load or offline.
 */
export function useAccountVerification(): {
  approval: IdApproval;
  blocked: boolean;
  /** False when the estate has switched ID verification off (or the role is exempt). */
  kycRequired: boolean;
} {
  const role = useUserStore((s) => s.role);
  const approval = useProfileDocumentsStore((s) => s.idApproval);
  const required = isKycEnforced(role, useEstateRequireKyc());
  return {
    approval,
    kycRequired: required,
    blocked: required && approval !== null && approval !== 'approved',
  };
}

/**
 * Gate a user action behind an approved ID. `requireVerified()` returns `true` when the user may
 * go ahead; otherwise it opens the Verify Account modal and returns `false`.
 */
export function useVerificationGate() {
  const role = useUserStore((s) => s.role);
  const { blocked } = useAccountVerification();
  const show = useVerifyAccountPromptStore((s) => s.show);

  const requireVerified = useCallback(() => {
    if (!blocked) return true;
    show();
    // The admin may have approved the ID since the last check: refresh (past the freshness window)
    // so the next tap goes through.
    const userId = useUserStore.getState().user_id;
    if (userId) void useProfileDocumentsStore.getState().syncDocuments(userId, { force: true });
    return false;
  }, [blocked, show]);

  const requireVerifiedWhenReady = useCallback(async () => {
    // The estate may have switched KYC off: nobody is held up by the ID then.
    if (!isKycEnforced(role, await fetchEstateRequireKyc())) return true;

    const documents = useProfileDocumentsStore.getState();
    const userId = useUserStore.getState().user_id;
    if (documents.idApproval === null && userId) {
      await documents.syncDocuments(userId, { force: true });
    }

    if (useProfileDocumentsStore.getState().idApproval === 'approved') return true;

    show();
    return false;
  }, [role, show]);

  return { blocked, requireVerified, requireVerifiedWhenReady };
}
