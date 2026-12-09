import { findDummyBroadcast } from '@/src/features/admin/data/dummyBroadcasts';
import type {
  BroadcastAudienceRole,
  BroadcastItem,
  BroadcastPriority,
  BroadcastViewerItem,
} from '@/src/features/notifications/types/broadcast';

/** "All Users" applies no audience filter. */
export type RoleFilter = 'all' | 'residents' | 'security' | 'admins';
export type SortOrder = 'asc' | 'desc';

export type BroadcastListFilters = {
  query: string;
  /** Empty means every priority. */
  priorities: BroadcastPriority[];
  /** Empty means every role. Sent to the API as the audience filter, not applied on the device. */
  roles: Exclude<RoleFilter, 'all'>[];
};

export const DEFAULT_BROADCAST_FILTERS: BroadcastListFilters = {
  query: '',
  priorities: [],
  roles: [],
};

/** Audience roles that count as each role filter. */
const ROLE_AUDIENCE: Record<Exclude<RoleFilter, 'all'>, BroadcastAudienceRole[]> = {
  residents: ['resident'],
  security: ['security'],
  admins: ['admin', 'primary_admin'],
};

/** The audience values to send to the API for the selected roles. Empty means no audience filter. */
export function audienceForRoles(roles: Exclude<RoleFilter, 'all'>[]): BroadcastAudienceRole[] {
  return [...new Set(roles.flatMap((role) => ROLE_AUDIENCE[role]))];
}

export const PRIORITY_FILTER_OPTIONS: { label: string; value: BroadcastPriority }[] = [
  { label: 'High Priority', value: 'HIGH' },
  { label: 'Medium Priority', value: 'MEDIUM' },
  { label: 'Low Priority', value: 'LOW' },
];

export const ROLE_FILTER_OPTIONS: { label: string; value: RoleFilter }[] = [
  { label: 'All Users', value: 'all' },
  { label: 'Residents', value: 'residents' },
  { label: 'Security', value: 'security' },
  { label: 'Admins', value: 'admins' },
];

/** Matches the search box against title and body, ignoring case and surrounding spaces. */
export function filterBroadcasts(
  items: BroadcastItem[],
  filters: BroadcastListFilters
): BroadcastItem[] {
  const query = filters.query.trim().toLowerCase();

  return items.filter((item) => {
    if (filters.priorities.length > 0 && !filters.priorities.includes(item.priority)) {
      return false;
    }
    if (query && !`${item.title} ${item.message}`.toLowerCase().includes(query)) {
      return false;
    }
    return true;
  });
}

/** Sorts by when the broadcast was sent. Returns a new array. */
export function sortBroadcastsByDate(items: BroadcastItem[], order: SortOrder): BroadcastItem[] {
  const direction = order === 'asc' ? 1 : -1;
  const time = (iso: string) => Date.parse(iso) || 0;
  return [...items].sort((a, b) => (time(a.created_at) - time(b.created_at)) * direction);
}

/** "Oct 20, 2026" — the date line on each card. */
export function formatCardDate(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

/** True when the broadcast reaches security staff, so the card shows the shield. */
export function reachesSecurity(item: BroadcastItem): boolean {
  return item.audience.includes('security');
}

/** True when the broadcast reaches residents, so the card shows the house. */
export function reachesResidents(item: BroadcastItem): boolean {
  return item.audience.includes('resident');
}

/** True when the broadcast reaches admins (primary or regular), so the card shows the padlock. */
export function reachesAdmins(item: BroadcastItem): boolean {
  return item.audience.includes('admin') || item.audience.includes('primary_admin');
}

export type BroadcastViewer = {
  id: string;
  name: string;
  role: 'admin' | 'security' | 'resident';
  /** The person who sent the broadcast. */
  is_creator: boolean;
};

/**
 * Maps one row from GET /broadcasts/{id}/viewers to the viewers screen's shape.
 * Admin-level roles (root, primary_admin, admin) show as Admin. Any other role
 * the API adds later is shown as Resident until it is mapped here.
 */
export function toBroadcastViewer(item: BroadcastViewerItem): BroadcastViewer {
  const role: BroadcastViewer['role'] =
    item.role === 'security'
      ? 'security'
      : item.role === 'root' || item.role === 'primary_admin' || item.role === 'admin'
        ? 'admin'
        : 'resident';
  const name = `${item.first_name} ${item.last_name}`.trim();
  return {
    id: item.user_id,
    name: name || 'Unknown',
    role,
    is_creator: !!item.is_sender,
  };
}

export const VIEWER_ROLE_LABEL: Record<BroadcastViewer['role'], string> = {
  admin: 'Admin',
  security: 'Security',
  resident: 'Resident',
};

/**
 * Applies the viewers sheet's role filter and name order. Empty `roles` means every role,
 * otherwise a viewer is kept when their role is any of the selected ones. Returns a new array.
 */
export function arrangeViewers(
  viewers: BroadcastViewer[],
  roles: Exclude<RoleFilter, 'all'>[],
  order: SortOrder
): BroadcastViewer[] {
  const direction = order === 'asc' ? 1 : -1;
  const roleMatch: Record<Exclude<RoleFilter, 'all'>, BroadcastViewer['role']> = {
    residents: 'resident',
    security: 'security',
    admins: 'admin',
  };
  const allowed = roles.map((role) => roleMatch[role]);

  return viewers
    .filter((viewer) => allowed.length === 0 || allowed.includes(viewer.role))
    .sort((a, b) => a.name.localeCompare(b.name) * direction);
}

/**
 * Only the admin who sent the broadcast or the primary admin can delete it. Root counts as
 * the primary admin. Dummy items never reach the API, so they cannot be deleted.
 */
export function canDeleteBroadcast(
  item: Pick<BroadcastItem, 'id' | 'sender_id'>,
  userId: string | null | undefined,
  role: string | null | undefined
): boolean {
  if (!userId || findDummyBroadcast(item.id)) return false;
  return item.sender_id === userId || role === 'primary_admin' || role === 'root';
}
