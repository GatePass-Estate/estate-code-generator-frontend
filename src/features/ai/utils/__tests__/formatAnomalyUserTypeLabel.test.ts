import {
  anomalyPredictionDisplayName,
  enrichAnomalyPredictionsWithSubordinateNames,
  formatAnomalyUserTypeLabel,
  normalizeAnomalyPredictionRow,
  readAnomalySubordinateFlag,
} from '@/src/features/ai/utils/anomalyShapes';

describe('formatAnomalyUserTypeLabel', () => {
  it('maps visitor and guest to Guest from API user_type', () => {
    expect(formatAnomalyUserTypeLabel({ user_type: 'visitor' })).toBe('Guest');
    expect(formatAnomalyUserTypeLabel({ user_type: 'guest' })).toBe('Guest');
  });

  it('maps API user_type subordinate to Subordinate', () => {
    expect(formatAnomalyUserTypeLabel({ user_type: 'subordinate' })).toBe('Subordinate');
  });

  it('prefers the subordinate flag over visitor user_type', () => {
    expect(formatAnomalyUserTypeLabel({ user_type: 'visitor', is_subordinate: true })).toBe(
      'Subordinate'
    );
    expect(formatAnomalyUserTypeLabel({ user_type: 'guest', subordinate: true })).toBe(
      'Subordinate'
    );
  });

  it('does not infer Subordinate from display_name', () => {
    const row = normalizeAnomalyPredictionRow({
      user_type: 'guest',
      display_name: 'Subordinate',
      gender: 'male',
    });
    expect(readAnomalySubordinateFlag(row)).toBe(false);
    expect(formatAnomalyUserTypeLabel(row)).toBe('Guest');
    expect(anomalyPredictionDisplayName(row)).toBe('Subordinate');
  });

  it('reads nested subordinate flags', () => {
    expect(readAnomalySubordinateFlag({ guest: { is_subordinate: true } })).toBe(true);
    expect(
      formatAnomalyUserTypeLabel(
        normalizeAnomalyPredictionRow({
          user_type: 'visitor',
          visitor: { isSubordinate: '1' },
        })
      )
    ).toBe('Subordinate');
  });

  it('keeps resident and security labels', () => {
    expect(formatAnomalyUserTypeLabel({ user_type: 'resident' })).toBe('Resident');
    expect(formatAnomalyUserTypeLabel({ role: 'security' })).toBe('Security');
  });

  it('does not promote guests by name matching', () => {
    const enriched = enrichAnomalyPredictionsWithSubordinateNames(
      [
        {
          id: '1',
          created_at: '',
          prediction_type: 'access',
          user_type: 'guest',
          gender: 'female',
          display_name: 'Jessy Doe',
          final_score: 1,
          is_anomalous: true,
          severity: 'low',
          anomaly_type: 'x',
          has_tier1_summary: false,
          has_tier2_summary: false,
        },
      ],
      new Set(['jessy doe']),
      { syncVisitorMembership: true }
    );
    expect(enriched[0].is_subordinate).toBe(false);
    expect(formatAnomalyUserTypeLabel(enriched[0])).toBe('Guest');
  });
});
