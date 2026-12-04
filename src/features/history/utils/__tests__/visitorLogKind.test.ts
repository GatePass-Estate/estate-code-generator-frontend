import {
  enrichVisitorLogsWithSubordinateNames,
  normalizePersonName,
  normalizeVisitorLogEntry,
  readVisitorLogSubordinateFlag,
  subordinateGuestNameSet,
  unwrapVisitorLogListPayload,
  visitorAccessKindLabel,
} from '@/src/features/history/utils/visitorLogKind';
import type { VisitorLogEntry } from '@/src/features/history/types/accessLogs';

const baseLog = (overrides: Partial<VisitorLogEntry> = {}): VisitorLogEntry =>
  ({
    id: '1',
    created_at: '',
    updated_at: '',
    user_id: 'u1',
    estate_id: 'e1',
    visitor_fullname: 'Ada Lovelace',
    relationship_with_resident: 'friend',
    gender: 'female',
    hashed_code: 'abc',
    security_id: 's1',
    visit_time: '2026-01-01T00:00:00Z',
    ...overrides,
  }) as VisitorLogEntry;

describe('visitorLogKind', () => {
  it('coerces is_subordinate / isSubordinate / subordinate encodings', () => {
    expect(readVisitorLogSubordinateFlag({ is_subordinate: true })).toBe(true);
    expect(readVisitorLogSubordinateFlag({ isSubordinate: 'true' })).toBe(true);
    expect(readVisitorLogSubordinateFlag({ subordinate: 1 })).toBe(true);
    expect(readVisitorLogSubordinateFlag({ is_subordinate: false })).toBe(false);
    expect(readVisitorLogSubordinateFlag({})).toBe(false);
  });

  it('reads nested guest/code subordinate flags', () => {
    expect(readVisitorLogSubordinateFlag({ guest: { is_subordinate: true } })).toBe(true);
    expect(readVisitorLogSubordinateFlag({ code: { isSubordinate: '1' } })).toBe(true);
  });

  it('normalizes list rows to a boolean is_subordinate', () => {
    const entry = normalizeVisitorLogEntry({
      id: '1',
      visitor_fullname: 'Ada',
      isSubordinate: '1',
    });
    expect(entry.is_subordinate).toBe(true);
    expect(visitorAccessKindLabel(entry)).toBe('Subordinate');
  });

  it('labels guests when the flag is false', () => {
    expect(visitorAccessKindLabel({ is_subordinate: false })).toBe('Guest');
    expect(visitorAccessKindLabel(normalizeVisitorLogEntry({ is_subordinate: 'false' }))).toBe(
      'Guest'
    );
  });

  it('unwraps nested visitorlog payloads', () => {
    const result = unwrapVisitorLogListPayload({
      data: {
        page: 2,
        limit: 10,
        total: 1,
        items: [{ id: '1', visitor_fullname: 'Ada', isSubordinate: true }],
      },
    });
    expect(result.page).toBe(2);
    expect(result.items).toHaveLength(1);
    expect(result.items[0].is_subordinate).toBe(true);
  });

  it('uses the request subordinate filter as a fallback when rows omit the flag', () => {
    const result = unwrapVisitorLogListPayload(
      {
        data: {
          items: [{ id: '1', visitor_fullname: 'Ada' }],
        },
      },
      { is_subordinate: true }
    );
    expect(result.items[0].is_subordinate).toBe(true);
    expect(visitorAccessKindLabel(result.items[0])).toBe('Subordinate');
  });

  it('normalizes person names for matching', () => {
    expect(normalizePersonName('  Ada   Lovelace ')).toBe('ada lovelace');
  });

  it('builds subordinate name sets from guest rows', () => {
    const names = subordinateGuestNameSet([
      { guest_name: 'Ada Lovelace', is_subordinate: true, is_deleted: false },
      { guest_name: 'Guest Only', is_subordinate: false, is_deleted: false },
      { guest_name: 'Gone', is_subordinate: true, is_deleted: true },
    ]);
    expect(names.has('ada lovelace')).toBe(true);
    expect(names.has('guest only')).toBe(false);
    expect(names.has('gone')).toBe(false);
  });

  it('enriches visitor logs missing the flag when the name is on the subordinate list', () => {
    const enriched = enrichVisitorLogsWithSubordinateNames(
      [baseLog({ visitor_fullname: 'Ada Lovelace', is_subordinate: false })],
      new Set(['ada lovelace'])
    );
    expect(enriched[0].is_subordinate).toBe(true);
    expect(visitorAccessKindLabel(enriched[0])).toBe('Subordinate');
  });

  it('leaves unmatched visitors labelled as guests', () => {
    const enriched = enrichVisitorLogsWithSubordinateNames(
      [baseLog({ visitor_fullname: 'Someone Else' })],
      new Set(['ada lovelace'])
    );
    expect(enriched[0].is_subordinate).toBe(false);
    expect(visitorAccessKindLabel(enriched[0])).toBe('Guest');
  });
});
