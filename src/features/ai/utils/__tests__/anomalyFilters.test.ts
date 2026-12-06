import {
  ANOMALY_FILTER_USER_TYPES,
  mapAnomalyFilterParams,
} from '@/src/features/ai/utils/anomalyShapes';

describe('anomaly filter options and API mapping', () => {
  it('exposes Guest, Resident, and Subordinate in anomaly user type filters', () => {
    expect(ANOMALY_FILTER_USER_TYPES).toEqual(['Guest', 'Resident', 'Subordinate']);
  });

  it('maps Subordinate to user_type=subordinate alongside other filters', () => {
    expect(
      mapAnomalyFilterParams({
        severity: ['High', 'Medium'],
        gender: ['Female', 'Prefer not to say'],
        userType: ['Subordinate', 'Guest'],
      })
    ).toEqual({
      severity: ['high', 'medium'],
      gender: ['female', 'prefer_not_to_say'],
      user_type: ['subordinate', 'guest'],
    });
  });

  it('omits empty filter arrays', () => {
    expect(
      mapAnomalyFilterParams({
        severity: [],
        gender: [],
        userType: [],
      })
    ).toEqual({
      severity: undefined,
      gender: undefined,
      user_type: undefined,
    });
  });
});
