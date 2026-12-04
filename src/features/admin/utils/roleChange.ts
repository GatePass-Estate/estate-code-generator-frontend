import type { UserRolesType } from '@/src/shared/types/general';
import type { DocumentMetadataItem } from '@/src/features/profile/types/userDocuments';
import { isKycEnforced } from '@/src/features/auth/utils/kycRequirement';

export const PROMOTE_REQUIRES_APPROVED_ID_MESSAGE =
  'User must have an approved ID before they can be made an admin.';

/**
 * Whether promoting a resident to admin needs an approved ID. Promote is only offered for
 * residents, and only while the estate's `require_kyc` setting is on.
 */
export function promotionNeedsApprovedId(requireKyc: boolean | undefined): boolean {
  return isKycEnforced('resident', requireKyc);
}

/** Only the primary admin can make a resident an admin, or an admin a resident. */
export function canChangeAdminRole(
  viewerRole: UserRolesType | undefined,
  targetRole: UserRolesType | undefined
): boolean {
  return viewerRole === 'primary_admin' && (targetRole === 'resident' || targetRole === 'admin');
}

/** A user can be promoted to admin only once their ID card has been approved. */
export function hasApprovedIdDocument(documents: readonly DocumentMetadataItem[]): boolean {
  return documents.some(
    (document) => document.document_type === 'id_card' && document.document_status === 'active'
  );
}
