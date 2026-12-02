import {
  clearGuestSubordinateFlags,
  forgetGuestSubordinateFlag,
  isSubordinateGuest,
  listRememberedSubordinates,
  mergeGuestSnapshots,
  normalizeGuest,
  rememberGuestSnapshot,
  rememberGuestSubordinateFlag,
} from '@/src/features/visitors/utils/guestFlags';
import type { Guest } from '@/src/features/visitors/types/guests';

const baseGuest = (overrides: Partial<Guest> = {}): Guest => ({
  id: 'g1',
  resident_id: 'r1',
  guest_name: 'Ada',
  gender: 'female',
  guest_phone_number: null,
  relationship: 'family',
  email: null,
  is_subordinate: false,
  created_at: 'now',
  updated_at: 'now',
  is_deleted: false,
  ...overrides,
});

describe('guestFlags subordinate overrides', () => {
  afterEach(() => {
    clearGuestSubordinateFlags();
  });

  it('keeps subordinate true after list/GET omit the flag', () => {
    rememberGuestSubordinateFlag('g1', true);

    expect(
      normalizeGuest({
        id: 'g1',
        resident_id: 'r1',
        guest_name: 'Ada',
        gender: 'female',
        relationship: 'family',
      }).is_subordinate
    ).toBe(true);

    expect(isSubordinateGuest({ id: 'g1', is_subordinate: false })).toBe(true);
  });

  it('keeps guest-list entries off the subordinate list', () => {
    rememberGuestSubordinateFlag('g2', false);

    expect(
      normalizeGuest({
        id: 'g2',
        resident_id: 'r1',
        guest_name: 'Ben',
        gender: 'male',
        relationship: 'friend',
        is_subordinate: true,
      }).is_subordinate
    ).toBe(false);
  });

  it('can read API truth without the session override', () => {
    rememberGuestSubordinateFlag('g3', true);
    expect(
      normalizeGuest(
        { id: 'g3', guest_name: 'Cy', is_subordinate: false },
        { applyOverride: false }
      ).is_subordinate
    ).toBe(false);
  });

  it('forgets overrides after delete', () => {
    rememberGuestSubordinateFlag('g4', true);
    forgetGuestSubordinateFlag('g4');
    expect(isSubordinateGuest({ id: 'g4', is_subordinate: false })).toBe(false);
  });

  it('merges a just-saved subordinate into an empty API list', () => {
    rememberGuestSnapshot(baseGuest({ id: 'new', is_subordinate: true, guest_name: 'Sam' }));

    expect(mergeGuestSnapshots([])).toEqual([
      expect.objectContaining({ id: 'new', is_subordinate: true, guest_name: 'Sam' }),
    ]);
    expect(listRememberedSubordinates()).toHaveLength(1);
  });

  it('forces is_subordinate on an API row that omitted the flag', () => {
    rememberGuestSnapshot(baseGuest({ id: 'g1', is_subordinate: true }));

    const merged = mergeGuestSnapshots([baseGuest({ id: 'g1', is_subordinate: false })]);
    expect(merged).toHaveLength(1);
    expect(merged[0].is_subordinate).toBe(true);
  });
});
