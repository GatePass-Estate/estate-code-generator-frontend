import {
  enrichAnomalyPredictionsWithSubordinateNames,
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
        // nested via normalize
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

  it('enriches visitor predictions whose name is on the current subordinate list', () => {
    const enriched = enrichAnomalyPredictionsWithSubordinateNames(
      [
        {
          id: '1',
          created_at: '',
          prediction_type: 'access',
          user_type: 'visitor',
          gender: 'female',
          display_name: 'Ada Lovelace',
          final_score: 1,
          is_anomalous: true,
          severity: 'high',
          anomaly_type: 'x',
          has_tier1_summary: false,
          has_tier2_summary: false,
          is_subordinate: false,
        },
      ],
      new Set(['ada lovelace'])
    );
    expect(enriched[0].is_subordinate).toBe(true);
    expect(formatAnomalyUserTypeLabel(enriched[0])).toBe('Subordinate');
  });

  it('demotes deleted subordinates when syncing list membership', () => {
    const enriched = enrichAnomalyPredictionsWithSubordinateNames(
      [
        {
          id: '1',
          created_at: '',
          prediction_type: 'access',
          user_type: 'visitor',
          gender: 'female',
          display_name: 'Ada Lovelace',
          final_score: 1,
          is_anomalous: true,
          severity: 'high',
          anomaly_type: 'x',
          has_tier1_summary: false,
          has_tier2_summary: false,
          is_subordinate: true,
        },
      ],
      new Set(),
      { syncVisitorMembership: true }
    );
    expect(enriched[0].is_subordinate).toBe(false);
    expect(formatAnomalyUserTypeLabel(enriched[0])).toBe('Guest');
  });
});
