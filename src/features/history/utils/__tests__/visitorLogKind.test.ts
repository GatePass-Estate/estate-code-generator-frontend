import {
  normalizeVisitorLogEntry,
  readVisitorLogSubordinateFlag,
  visitorAccessKindLabel,
} from '@/src/features/history/utils/visitorLogKind';

describe('visitorLogKind', () => {
  it('coerces is_subordinate / isSubordinate / subordinate encodings', () => {
    expect(readVisitorLogSubordinateFlag({ is_subordinate: true })).toBe(true);
    expect(readVisitorLogSubordinateFlag({ isSubordinate: 'true' })).toBe(true);
    expect(readVisitorLogSubordinateFlag({ subordinate: 1 })).toBe(true);
    expect(readVisitorLogSubordinateFlag({ is_subordinate: false })).toBe(false);
    expect(readVisitorLogSubordinateFlag({})).toBe(false);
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
});
