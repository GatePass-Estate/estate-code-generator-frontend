import { describe, expect, it } from '@jest/globals';
import {
  displayActivityTitle,
  isSubordinateCodeUsedActivity,
  visitorMetadataLabel,
} from '@/src/features/notifications/utils/activityDisplay';

describe('isSubordinateCodeUsedActivity', () => {
  it('detects subordinate from metadata flags', () => {
    expect(
      isSubordinateCodeUsedActivity({
        type: 'GUEST_CODE_USED',
        title: 'Visitor arrived',
        body: 'Ada has arrived at your estate.',
        metadata: { visitor_name: 'Ada', is_subordinate: true },
      })
    ).toBe(true);
  });

  it('ignores guest arrivals', () => {
    expect(
      isSubordinateCodeUsedActivity({
        type: 'GUEST_CODE_USED',
        title: 'Visitor arrived',
        body: 'Ada has arrived at your estate.',
        metadata: { visitor_name: 'Ada' },
      })
    ).toBe(false);
  });
});

describe('displayActivityTitle', () => {
  it('rewrites Visitor arrived for subordinates', () => {
    expect(
      displayActivityTitle({
        type: 'GUEST_CODE_USED',
        title: 'Visitor arrived',
        body: 'Ada has arrived.',
        metadata: { is_subordinate: 'true' },
      })
    ).toBe('Subordinate arrived');
  });

  it('keeps guest titles unchanged', () => {
    expect(
      displayActivityTitle({
        type: 'GUEST_CODE_USED',
        title: 'Visitor arrived',
        body: 'Ada has arrived.',
        metadata: { visitor_name: 'Ada' },
      })
    ).toBe('Visitor arrived');
  });

  it('honours an explicit isSubordinate override from guest-book match', () => {
    expect(
      displayActivityTitle(
        {
          type: 'GUEST_CODE_USED',
          title: 'Visitor arrived',
          body: 'Ada has arrived.',
          metadata: { visitor_name: 'Ada' },
        },
        { isSubordinate: true }
      )
    ).toBe('Subordinate arrived');
  });
});

describe('visitorMetadataLabel', () => {
  it('labels the person row for guest vs subordinate', () => {
    expect(visitorMetadataLabel(false)).toBe('Visitor');
    expect(visitorMetadataLabel(true)).toBe('Subordinate');
  });
});
