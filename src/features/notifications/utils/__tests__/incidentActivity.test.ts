import { describe, expect, it } from '@jest/globals';
import { incidentCategoryFromMetadata } from '@/src/features/notifications/utils/incidentActivity';

describe('incidentCategoryFromMetadata', () => {
  it('uses the first category of an array', () => {
    expect(incidentCategoryFromMetadata({ category: ['theft', 'security'] })).toBe('theft');
  });

  it('reads a bare string', () => {
    expect(incidentCategoryFromMetadata({ category: 'fire_safety' })).toBe('fire_safety');
  });

  it('parses stringified push data (Python repr and JSON lists)', () => {
    expect(incidentCategoryFromMetadata({ category: "['theft', 'security']" })).toBe('theft');
    expect(incidentCategoryFromMetadata({ category: '["medical_emergency"]' })).toBe(
      'medical_emergency'
    );
  });

  it('shows `other` for a custom-only report', () => {
    expect(incidentCategoryFromMetadata({ category: [], custom_category: 'Broken lift' })).toBe(
      'other'
    );
    expect(incidentCategoryFromMetadata({ category: '[]', custom_category: 'Broken lift' })).toBe(
      'other'
    );
  });

  it('maps an unknown category to `other`, like the report lists', () => {
    expect(incidentCategoryFromMetadata({ category: ['flooding'] })).toBe('other');
  });

  it('returns null when the metadata names no category', () => {
    expect(incidentCategoryFromMetadata(null)).toBeNull();
    expect(incidentCategoryFromMetadata(undefined)).toBeNull();
    // What the backend sends today.
    expect(
      incidentCategoryFromMetadata({ incident_id: 'abc', title: 'Theft', estate_name: 'Oak' })
    ).toBeNull();
    expect(incidentCategoryFromMetadata({ category: [], custom_category: null })).toBeNull();
    expect(incidentCategoryFromMetadata({ category: '[]', custom_category: 'None' })).toBeNull();
    expect(incidentCategoryFromMetadata({ category: 'None' })).toBeNull();
    expect(incidentCategoryFromMetadata({ category: 42 })).toBeNull();
  });
});
