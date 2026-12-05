import type { Href } from 'expo-router';
import { canViewBilling } from '@/src/features/billing/utils/billing';
import { ADMIN_ROLES, USER_HOME_ROLES } from '@/src/features/auth/utils/roleRoutes';
import {
  GUEST_HISTORY_CTA,
  SUBORDINATE_HISTORY_CTA,
} from '@/src/features/notifications/utils/activityDisplay';
import { cachedActivityGuestKind } from '@/src/features/notifications/utils/activityGuestKindCache';
import {
  ANOMALY_NOTIFICATION_TYPE,
  anomalyRoute,
  metadataId,
} from '@/src/features/notifications/utils/notificationDetail';
import type { UserRolesType } from '@/src/shared/types/general';

export type ActivityTarget = { href: Href; label: string };
type ActivityContext = { title?: string | null; body?: string | null };

type Metadata = Record<string, unknown> | null | undefined;

const PROFILE: ActivityTarget = { href: '/profile', label: 'View profile' };
const DEVICES: ActivityTarget = { href: '/linked-devices', label: 'View devices' };
const SECURITY: ActivityTarget = { href: '/account-security', label: 'View security settings' };

const PROFILE_TYPES = new Set([
  'EDIT_REQUEST_REVIEWED',
  'HOUSEHOLD_HEAD_ASSIGNED',
  'HOUSEHOLD_TRANSFERRED',
]);
const DEVICE_TYPES = new Set(['LOGIN_NEW_DEVICE', 'SESSION_REVOKED']);
const SECURITY_TYPES = new Set([
  'PASSWORD_CHANGED',
  'TWO_FA_ENABLED',
  'TWO_FA_DISABLED',
  'TWO_FA_RECOVERY_USED',
]);

function metadataFlag(metadata: Metadata, key: string): boolean {
  const value = metadata?.[key];
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
  }
  return false;
}

/** Notification title/body often names the kind when metadata omits `is_subordinate`. */
function mentionsSubordinate(context?: ActivityContext): boolean {
  const text = `${context?.title ?? ''} ${context?.body ?? ''}`.toLowerCase();
  return text.includes('subordinate');
}

function hasRole(roles: readonly string[], role: UserRolesType | undefined): boolean {
  return !!role && roles.includes(role);
}

/** `SUBSCRIPTION_*` / `AI_GRANT_*` sent to the primary admin; `*_ADMIN` copies only say "ask them". */
function isActionableBillingType(type: string, prefix: string): boolean {
  return type.startsWith(prefix) && !type.endsWith('_ADMIN');
}

/**
 * Where an activity (in-app notification or its push) leads, and the button label for it; null
 * when it has nowhere useful to go or this role can't open the screen. `metadata` is the in-app
 * item's metadata or the push data payload (same keys, every value stringified).
 */
export function activityTarget(
  type: string | null | undefined,
  metadata: Metadata,
  role: UserRolesType | undefined,
  context?: ActivityContext
): ActivityTarget | null {
  if (!type) return null;

  if (type === ANOMALY_NOTIFICATION_TYPE) {
    return { href: anomalyRoute(metadata), label: 'View anomaly' };
  }

  if (type === 'INCIDENT_REPORT_FILED') {
    if (!hasRole(ADMIN_ROLES, role)) return null;
    const id = metadataId(metadata, 'incident_id');
    return {
      // Same `returnTo` as the Admin Tools entry, so leaving the list with nothing to pop lands on
      // Admin Tools rather than the default `/user`.
      href: id
        ? { pathname: '/admin/report/[id]', params: { id } }
        : { pathname: '/admin/report', params: { returnTo: '/admin' } },
      label: 'View report',
    };
  }

  if (type === 'EDIT_REQUEST_PENDING') {
    if (!hasRole(ADMIN_ROLES, role)) return null;
    const requestId = metadataId(metadata, 'request_id');
    return {
      href: requestId
        ? { pathname: '/admin/edit-requests/[requestId]', params: { requestId } }
        : '/admin/edit-requests',
      label: 'View request',
    };
  }

  if (type === 'REGISTRATION_PENDING') {
    if (!hasRole(ADMIN_ROLES, role)) return null;
    const requestId = metadataId(metadata, 'pending_registration_id');
    return {
      href: requestId
        ? { pathname: '/admin/registration-request', params: { id: requestId } }
        : '/admin/registration-requests',
      label: 'View request',
    };
  }

  if (type === 'GUEST_CODE_USED') {
    if (!hasRole(USER_HOME_ROLES, role)) return null;
    // `code_id` is the guest code's hashed code, which is what the history detail is keyed by.
    const codeId = metadataId(metadata, 'code_id');
    const name = metadataId(metadata, 'visitor_name');
    // Prefer the metadata flag; guest-book cache / notification copy fill gaps.
    const isSubordinate =
      metadataFlag(metadata, 'is_subordinate') ||
      metadataFlag(metadata, 'isSubordinate') ||
      metadataFlag(metadata, 'subordinate') ||
      cachedActivityGuestKind(name) === 'subordinate' ||
      mentionsSubordinate(context);
    return {
      href: codeId
        ? {
            pathname: '/code-history/[codeId]',
            params: name ? { codeId, name } : { codeId },
          }
        : '/user/history',
      label: isSubordinate ? SUBORDINATE_HISTORY_CTA : GUEST_HISTORY_CTA,
    };
  }

  if (type === 'RESIDENT_CODE_USED') {
    // The resident's own code history lives under Profile → Access Log (`/user/history` only
    // lists guests). The list rather than the detail: `code_id` here is the code as typed at the
    // gate, not necessarily the stored hashed code the detail screen looks up.
    return { href: '/profile/access-log', label: 'View history' };
  }

  if (PROFILE_TYPES.has(type)) return PROFILE;
  if (DEVICE_TYPES.has(type)) return DEVICES;
  if (SECURITY_TYPES.has(type)) return SECURITY;

  if (isActionableBillingType(type, 'SUBSCRIPTION_')) {
    return canViewBilling(role) ? { href: '/billing', label: 'View plan' } : null;
  }

  if (isActionableBillingType(type, 'AI_GRANT_')) {
    // Same roles as the AI Store card on the More menu (admin, primary admin, root).
    return canViewBilling(role) ? { href: '/ai-store', label: 'View AI Store' } : null;
  }

  return null;
}
