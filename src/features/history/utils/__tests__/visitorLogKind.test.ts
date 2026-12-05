import {
  enrichVisitorLogsWithSubordinateNames,
  excludeGuestIdentitiesFromVisitorLogs,
  normalizePersonName,
  normalizeVisitorLogEntry,
  normalizeVisitorLogEntryForList,
  readExplicitVisitorLogSubordinateFlag,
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
    expect(readVisitorLogSubordinateFlag({ is_subordinate: ' YES ' })).toBe(true);
    expect(readVisitorLogSubordinateFlag({ is_subordinate: false })).toBe(false);
    expect(readVisitorLogSubordinateFlag({})).toBe(false);
  });

  it('distinguishes omitted flags from explicit false', () => {
    expect(readExplicitVisitorLogSubordinateFlag({})).toBeNull();
    expect(readExplicitVisitorLogSubordinateFlag({ is_subordinate: false })).toBe(false);
    expect(readExplicitVisitorLogSubordinateFlag({ is_subordinate: '0' })).toBe(false);
    expect(readExplicitVisitorLogSubordinateFlag({ is_subordinate: true })).toBe(true);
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

  it('inherits the estate list filter only when the row omits the flag', () => {
    expect(
      normalizeVisitorLogEntryForList({ id: '1', visitor_fullname: 'Ada' }, true).is_subordinate
    ).toBe(true);
    expect(
      normalizeVisitorLogEntryForList(
        { id: '2', visitor_fullname: 'Bea', is_subordinate: false },
        true
      ).is_subordinate
    ).toBe(false);
  });

  it('drops guests from a mixed subordinate-filtered estate list', () => {
    const result = unwrapVisitorLogListPayload(
      {
        data: {
          items: [
            { id: 'g1', visitor_fullname: 'Guest', is_subordinate: false },
            { id: 's1', visitor_fullname: 'Sub', is_subordinate: true },
            { id: 's2', visitor_fullname: 'Omitted' },
          ],
        },
      },
      { is_subordinate: true }
    );
    expect(result.items.map((item) => item.id)).toEqual(['s1', 's2']);
    expect(result.items.every((item) => item.is_subordinate)).toBe(true);
    expect(visitorAccessKindLabel(result.items[0])).toBe('Subordinate');
    expect(visitorAccessKindLabel(result.items[1])).toBe('Subordinate');
  });

  it('never promotes explicit guests when a subordinate filter returns only false rows', () => {
    const result = unwrapVisitorLogListPayload(
      {
        data: {
          items: [
            { id: 'g1', visitor_fullname: 'John Klause', is_subordinate: false },
            { id: 'g2', visitor_fullname: 'Other Guest', is_subordinate: false },
          ],
        },
      },
      { is_subordinate: true }
    );
    expect(result.items).toEqual([]);
  });

  it('keeps true and omitted rows on a mixed subordinate-filtered page, drops explicit guests', () => {
    const result = unwrapVisitorLogListPayload(
      {
        data: {
          items: [
            { id: 's1', visitor_fullname: 'Sam' },
            { id: 'g1', visitor_fullname: 'John Klause', is_subordinate: false },
            { id: 's2', visitor_fullname: 'Sue', is_subordinate: true },
          ],
        },
      },
      { is_subordinate: true }
    );
    expect(result.items.map((item) => item.id)).toEqual(['s1', 's2']);
    expect(result.items.every((item) => item.is_subordinate)).toBe(true);
  });

  it('drops subordinates from a mixed guest-filtered estate list', () => {
    const result = unwrapVisitorLogListPayload(
      {
        data: {
          items: [
            { id: 'g1', visitor_fullname: 'Guest', is_subordinate: false },
            { id: 's1', visitor_fullname: 'Sub', is_subordinate: true },
            { id: 'g2', visitor_fullname: 'Omitted' },
          ],
        },
      },
      { is_subordinate: false }
    );
    expect(result.items.map((item) => item.id)).toEqual(['g1', 'g2']);
    expect(result.items.every((item) => item.is_subordinate === false)).toBe(true);
    expect(visitorAccessKindLabel(result.items[0])).toBe('Guest');
  });

  it('does not stamp subordinate on unfiltered lists when the flag is omitted', () => {
    const result = unwrapVisitorLogListPayload({
      data: {
        items: [{ id: '1', visitor_fullname: 'Ada' }],
      },
    });
    expect(result.items[0].is_subordinate).toBe(false);
    expect(visitorAccessKindLabel(result.items[0])).toBe('Guest');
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

  it('does not promote guests to subordinate by name matching', () => {
    const enriched = enrichVisitorLogsWithSubordinateNames(
      [baseLog({ visitor_fullname: 'Ada Lovelace', is_subordinate: false })],
      new Set(['ada lovelace'])
    );
    expect(enriched[0].is_subordinate).toBe(false);
    expect(visitorAccessKindLabel(enriched[0])).toBe('Guest');
  });

  it('keeps explicit subordinate flags after enrichment', () => {
    const enriched = enrichVisitorLogsWithSubordinateNames(
      [baseLog({ visitor_fullname: 'Ada Lovelace', is_subordinate: true })],
      new Set()
    );
    expect(enriched[0].is_subordinate).toBe(true);
    expect(visitorAccessKindLabel(enriched[0])).toBe('Subordinate');
  });

  it('strips guest identities out of subordinate history rows', () => {
    const guests = [baseLog({ id: 'g1', hashed_code: 'GUEST1', visitor_fullname: 'John Klause' })];
    const subordinates = [
      baseLog({
        id: 'g1',
        hashed_code: 'GUEST1',
        visitor_fullname: 'John Klause',
        is_subordinate: true,
      }),
      baseLog({
        id: 's1',
        hashed_code: 'SUB1',
        visitor_fullname: 'Jessy Doe',
        is_subordinate: true,
      }),
      baseLog({
        id: 's2',
        hashed_code: 'SUB2',
        visitor_fullname: 'Primidac001',
        is_subordinate: true,
      }),
    ];
    expect(
      excludeGuestIdentitiesFromVisitorLogs(subordinates, guests).map((row) => row.id)
    ).toEqual(['s1', 's2']);
  });

  it('allows an empty subordinate list when every row is a known guest', () => {
    const rows = [
      baseLog({ id: '1', hashed_code: 'A', visitor_fullname: 'Ada' }),
      baseLog({ id: '2', hashed_code: 'B', visitor_fullname: 'Bea' }),
    ];
    expect(excludeGuestIdentitiesFromVisitorLogs(rows, rows)).toEqual([]);
  });
});
