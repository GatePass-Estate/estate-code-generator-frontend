import {
  formatAnomalyUserTypeLabel,
  normalizeAnomalyPredictionRow,
  readAnomalySubordinateFlag,
} from '@/src/features/ai/utils/anomalyShapes';

describe('formatAnomalyUserTypeLabel', () => {
  it('maps visitor to Guest', () => {
    expect(formatAnomalyUserTypeLabel({ user_type: 'visitor' })).toBe('Guest');
  });

  it('prefers the subordinate flag over visitor user_type', () => {
    expect(formatAnomalyUserTypeLabel({ user_type: 'visitor', is_subordinate: true })).toBe(
      'Subordinate'
    );
    expect(formatAnomalyUserTypeLabel({ user_type: 'guest', subordinate: true })).toBe(
      'Subordinate'
    );
  });

  it('reads nested subordinate flags', () => {
    expect(readAnomalySubordinateFlag({ guest: { is_subordinate: true } })).toBe(true);
    expect(
      formatAnomalyUserTypeLabel({
        user_type: 'visitor',
        ...normalizeAnomalyPredictionRow({
          user_type: 'visitor',
          visitor: { isSubordinate: '1' },
        }),
      })
    ).toBe('Subordinate');
  });

  it('keeps resident and security labels', () => {
    expect(formatAnomalyUserTypeLabel({ user_type: 'resident' })).toBe('Resident');
    expect(formatAnomalyUserTypeLabel({ role: 'security' })).toBe('Security');
  });
});
