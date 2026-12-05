import {
  isSubordinateGuest,
  listRememberedGuests,
  listRememberedSubordinates,
} from '@/src/features/visitors/utils/guestFlags';
import { normalizePersonName } from '@/src/features/history/utils/visitorLogKind';
import { cachedActivityGuestKind } from '@/src/features/notifications/utils/activityGuestKindCache';
import { metadataId } from '@/src/features/notifications/utils/notificationDetail';
import type { NotificationItem } from '@/src/features/notifications/types/notification';

type Metadata = Record<string, unknown> | null | undefined;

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

function mentionsSubordinate(title?: string | null, body?: string | null): boolean {
  return `${title ?? ''} ${body ?? ''}`.toLowerCase().includes('subordinate');
}

/** Guest-book match when notification metadata omits `is_subordinate`. */
function rememberedBookKind(visitorName: string | null): 'guest' | 'subordinate' | null {
  const needle = normalizePersonName(visitorName ?? '');
  if (!needle) return null;

  const cached = cachedActivityGuestKind(visitorName);
  if (cached) return cached;

  for (const guest of [...listRememberedSubordinates(), ...listRememberedGuests()]) {
    if (!guest?.id || guest.is_deleted) continue;
    if (normalizePersonName(guest.guest_name) !== needle) continue;
    return isSubordinateGuest(guest) ? 'subordinate' : 'guest';
  }
  return null;
}

/** True when a GUEST_CODE_USED activity is about a subordinate, not a guest. */
export function isSubordinateCodeUsedActivity(
  activity: Pick<NotificationItem, 'type' | 'title' | 'body' | 'metadata'>
): boolean {
  if (activity.type !== 'GUEST_CODE_USED') return false;

  const metadata = activity.metadata;
  if (
    metadataFlag(metadata, 'is_subordinate') ||
    metadataFlag(metadata, 'isSubordinate') ||
    metadataFlag(metadata, 'subordinate')
  ) {
    return true;
  }

  if (mentionsSubordinate(activity.title, activity.body)) return true;

  return rememberedBookKind(metadataId(metadata, 'visitor_name')) === 'subordinate';
}

/**
 * List / detail title for activities. Backend often labels subordinate scans as
 * "Visitor arrived"; rewrite when we know it is a subordinate.
 */
export function displayActivityTitle(
  activity: Pick<NotificationItem, 'type' | 'title' | 'body' | 'metadata'>,
  options?: { isSubordinate?: boolean }
): string {
  const title = activity.title?.trim() || '';
  const subordinate = options?.isSubordinate ?? isSubordinateCodeUsedActivity(activity);
  if (!title || !subordinate) return title;

  return title
    .replace(/\bvisitors?\b/gi, (match) =>
      match[0] === match[0].toUpperCase() ? 'Subordinate' : 'subordinate'
    )
    .replace(/\bguests?\b/gi, (match) =>
      match[0] === match[0].toUpperCase() ? 'Subordinate' : 'subordinate'
    );
}

/** Metadata row label for the person who arrived. */
export function visitorMetadataLabel(isSubordinate: boolean): string {
  return isSubordinate ? 'Subordinate' : 'Visitor';
}

export const SUBORDINATE_HISTORY_CTA = 'View subordinates history';
export const GUEST_HISTORY_CTA = 'View guest history';
/** Neutral CTA while guest-book kind is still loading — avoids guest→subordinate flicker. */
export const PENDING_HISTORY_CTA = 'View history';
