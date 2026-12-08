import type {
  BroadcastAudienceRole,
  BroadcastItem,
  BroadcastPriority,
} from '@/src/features/notifications/types/broadcast';

/** "All Users" applies no audience filter. */
export type RoleFilter = 'all' | 'residents' | 'security';
export type SortOrder = 'asc' | 'desc';

export type BroadcastListFilters = {
  query: string;
  /** Empty means every priority. */
  priorities: BroadcastPriority[];
  role: RoleFilter;
};

export const DEFAULT_BROADCAST_FILTERS: BroadcastListFilters = {
  query: '',
  priorities: [],
  role: 'all',
};

const ROLE_AUDIENCE: Record<Exclude<RoleFilter, 'all'>, BroadcastAudienceRole> = {
  residents: 'resident',
  security: 'security',
};

export const PRIORITY_FILTER_OPTIONS: { label: string; value: BroadcastPriority }[] = [
  { label: 'High', value: 'HIGH' },
  { label: 'Medium', value: 'MEDIUM' },
  { label: 'Low', value: 'LOW' },
];

export const ROLE_FILTER_OPTIONS: { label: string; value: RoleFilter }[] = [
  { label: 'All Users', value: 'all' },
  { label: 'Residents', value: 'residents' },
  { label: 'Security', value: 'security' },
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
    if (filters.role !== 'all' && !item.audience.includes(ROLE_AUDIENCE[filters.role])) {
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

export type BroadcastViewer = {
  id: string;
  name: string;
  role: 'admin' | 'security' | 'resident';
  /** The person who sent the broadcast. */
  is_creator: boolean;
};

export const VIEWER_ROLE_LABEL: Record<BroadcastViewer['role'], string> = {
  admin: 'Admin',
  security: 'Security',
  resident: 'Resident',
};

/** Applies the viewers sheet's role filter and name order. Returns a new array. */
export function arrangeViewers(
  viewers: BroadcastViewer[],
  role: RoleFilter,
  order: SortOrder
): BroadcastViewer[] {
  const direction = order === 'asc' ? 1 : -1;
  const roleMatch: Record<Exclude<RoleFilter, 'all'>, BroadcastViewer['role']> = {
    residents: 'resident',
    security: 'security',
  };

  return viewers
    .filter((viewer) => role === 'all' || viewer.role === roleMatch[role])
    .sort((a, b) => a.name.localeCompare(b.name) * direction);
}
