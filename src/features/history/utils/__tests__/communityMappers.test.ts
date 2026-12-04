import {
  mapResidentLogToCommunityEntry,
  mapVisitorLogToCommunityEntry,
} from '@/src/features/history/utils/accessLogMappers';
import type { ResidentLogEntry, VisitorLogEntry } from '@/src/features/history/types/accessLogs';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const visitor = (overrides: Partial<VisitorLogEntry> = {}): VisitorLogEntry => ({
  id: 'v1',
  created_at: '2026-05-27T10:00:00Z',
  updated_at: '2026-05-27T10:00:00Z',
  user_id: 'resident-1',
  estate_id: 'estate-1',
  visitor_fullname: 'silver moon',
  relationship_with_resident: 'technician' as VisitorLogEntry['relationship_with_resident'],
  gender: 'male' as VisitorLogEntry['gender'],
  hashed_code: 'ABC123',
  security_id: 'sec-1',
  visit_time: '2026-05-27T10:30:00Z',
  resident_fullname: 'Tayo',
  ...overrides,
});

describe('mapVisitorLogToCommunityEntry', () => {
  it('shows who was visited, Guest kind, and the relationship under the name', () => {
    const entry = mapVisitorLogToCommunityEntry(visitor());
    expect(entry.subtitle).toBe('Tayo  •  Guest  •  Technician');
    expect(entry.category).toBe('Guest');
    expect(entry.receiver).toBe('visitor');
    expect(entry.hashed_code).toBe('ABC123');
  });

  it('labels subordinates from the visitor-log flag', () => {
    const entry = mapVisitorLogToCommunityEntry(visitor({ is_subordinate: true }));
    expect(entry.category).toBe('Subordinate');
    expect(entry.subtitle).toBe('Tayo  •  Subordinate  •  Technician');
  });

  it('drops the resident when the log has none', () => {
    expect(mapVisitorLogToCommunityEntry(visitor({ resident_fullname: null })).subtitle).toBe(
      'Guest  •  Technician'
    );
  });
});

describe('mapResidentLogToCommunityEntry', () => {
  const resident = (usage: number | null): ResidentLogEntry => ({
    id: 'r1',
    created_at: '2026-05-27T10:00:00Z',
    updated_at: '2026-05-27T10:00:00Z',
    user_id: 'resident-1',
    estate_id: 'estate-1',
    hashed_code: 'XYZ789',
    security_id: 'sec-1',
    access_time: '2026-05-27T10:30:00Z',
    full_name: 'Rita Oden',
    usage_count: usage,
  });

  it('counts accesses and keeps the singular for one', () => {
    expect(mapResidentLogToCommunityEntry(resident(1)).subtitle).toBe('Resident  •  1 access');
    expect(mapResidentLogToCommunityEntry(resident(3)).subtitle).toBe('Resident  •  3 accesses');
    expect(mapResidentLogToCommunityEntry(resident(null)).subtitle).toBe('Resident  •  0 accesses');
  });
});
