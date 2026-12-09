import type { BroadcastItem } from '@/src/features/notifications/types/broadcast';
import {
  audienceForRoles,
  DEFAULT_BROADCAST_FILTERS,
  filterBroadcasts,
  formatCardDate,
  sortBroadcastsByDate,
} from '@/src/features/admin/utils/broadcastList';

function broadcast(overrides: Partial<BroadcastItem>): BroadcastItem {
  return {
    id: 'id',
    sender_id: 'sender',
    title: 'Vandalism on the wall',
    message: 'There will be a reduction in blackouts',
    audience: ['resident', 'security'],
    category: 'BROADCAST',
    priority: 'LOW',
    status: true,
    is_read: false,
    created_at: '2026-10-20T10:00:00Z',
    updated_at: '2026-10-20T10:00:00Z',
    ...overrides,
  };
}

describe('filterBroadcasts', () => {
  const items = [
    broadcast({ id: 'a', priority: 'HIGH', audience: ['security'] }),
    broadcast({ id: 'b', priority: 'MEDIUM', audience: ['resident'], title: 'Water Works' }),
    broadcast({ id: 'c', priority: 'LOW', audience: ['resident', 'security'] }),
  ];

  it('returns everything with default filters', () => {
    expect(filterBroadcasts(items, DEFAULT_BROADCAST_FILTERS)).toHaveLength(3);
  });

  it('keeps only the selected priorities', () => {
    const result = filterBroadcasts(items, { ...DEFAULT_BROADCAST_FILTERS, priorities: ['HIGH'] });
    expect(result.map((item) => item.id)).toEqual(['a']);
  });

  it('leaves the role filter to the API', () => {
    const result = filterBroadcasts(items, { ...DEFAULT_BROADCAST_FILTERS, roles: ['residents'] });
    expect(result).toHaveLength(3);
  });

  it('searches title and message case-insensitively', () => {
    const result = filterBroadcasts(items, { ...DEFAULT_BROADCAST_FILTERS, query: '  WATER ' });
    expect(result.map((item) => item.id)).toEqual(['b']);
  });

  it('combines filters', () => {
    const result = filterBroadcasts(items, {
      ...DEFAULT_BROADCAST_FILTERS,
      query: 'blackouts',
      priorities: ['LOW', 'HIGH'],
    });
    expect(result.map((item) => item.id)).toEqual(['a', 'c']);
  });
});

describe('audienceForRoles', () => {
  it('sends no audience when no role is selected', () => {
    expect(audienceForRoles([])).toEqual([]);
  });

  it('maps each role to its API audience values', () => {
    expect(audienceForRoles(['residents'])).toEqual(['resident']);
    expect(audienceForRoles(['security'])).toEqual(['security']);
    expect(audienceForRoles(['admins'])).toEqual(['admin', 'primary_admin']);
  });

  it('combines several selected roles without duplicates', () => {
    expect(audienceForRoles(['residents', 'security'])).toEqual(['resident', 'security']);
    expect(audienceForRoles(['admins', 'admins'])).toEqual(['admin', 'primary_admin']);
  });
});

describe('sortBroadcastsByDate', () => {
  const older = broadcast({ id: 'old', created_at: '2026-10-01T00:00:00Z' });
  const newer = broadcast({ id: 'new', created_at: '2026-10-20T00:00:00Z' });

  it('sorts newest first when descending', () => {
    expect(sortBroadcastsByDate([older, newer], 'desc').map((item) => item.id)).toEqual([
      'new',
      'old',
    ]);
  });

  it('sorts oldest first when ascending and does not mutate the input', () => {
    const input = [newer, older];
    expect(sortBroadcastsByDate(input, 'asc').map((item) => item.id)).toEqual(['old', 'new']);
    expect(input[0]).toBe(newer);
  });
});

describe('formatCardDate', () => {
  it('formats as "Oct 20, 2026"', () => {
    // Build the input from local time so the expectation holds in any timezone.
    expect(formatCardDate(new Date(2026, 9, 20, 12).toISOString())).toBe('Oct 20, 2026');
  });

  it('returns an empty string for missing or invalid dates', () => {
    expect(formatCardDate(null)).toBe('');
    expect(formatCardDate('not a date')).toBe('');
  });
});
