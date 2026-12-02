/**
 * Roles that must have an approved ID before using the app. Only the primary admin is exempt,
 * since they approve everyone else's ID.
 */
export const VERIFICATION_REQUIRED_ROLES = ['resident', 'security', 'admin'];

/**
 * Whether this user has to complete ID verification. The estate's `require_kyc` setting switches
 * it off for everyone (the backend skips the ID check the same way). While the setting is unknown
 * (not loaded yet, or the request failed) it stays on, as the backend's default is on.
 */
export function isKycEnforced(role: string | null | undefined, requireKyc: boolean | undefined) {
  if (!role || !VERIFICATION_REQUIRED_ROLES.includes(role)) return false;
  return requireKyc !== false;
}
