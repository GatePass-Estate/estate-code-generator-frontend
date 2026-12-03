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

describe('guestFlags subordinate flag (API is source of truth)', () => {
  afterEach(() => {
    clearGuestSubordinateFlags();
  });

  it('reads is_subordinate from the guest payload only', () => {
    rememberGuestSubordinateFlag('g1', true);

    expect(
      normalizeGuest({
        id: 'g1',
        resident_id: 'r1',
        guest_name: 'Ada',
        gender: 'female',
        relationship: 'family',
        is_subordinate: false,
      }).is_subordinate
    ).toBe(false);

    expect(isSubordinateGuest({ id: 'g1', is_subordinate: false })).toBe(false);
    expect(isSubordinateGuest({ id: 'g1', is_subordinate: true })).toBe(true);
  });

  it('coerces common truthy encodings', () => {
    expect(normalizeGuest({ id: 'a', is_subordinate: 'true' }).is_subordinate).toBe(true);
    expect(normalizeGuest({ id: 'b', is_subordinate: 1 }).is_subordinate).toBe(true);
    expect(normalizeGuest({ id: 'c', isSubordinate: true }).is_subordinate).toBe(true);
  });

  it('does not let session memory override an API flag', () => {
    rememberGuestSnapshot(baseGuest({ id: 'g2', is_subordinate: false }));

    expect(
      normalizeGuest({
        id: 'g2',
        resident_id: 'r1',
        guest_name: 'Ben',
        gender: 'male',
        relationship: 'friend',
        is_subordinate: true,
      }).is_subordinate
    ).toBe(true);
  });

  it('forgets snapshots after delete', () => {
    rememberGuestSnapshot(baseGuest({ id: 'g4', is_subordinate: true }));
    forgetGuestSubordinateFlag('g4');
    expect(listRememberedSubordinates()).toHaveLength(0);
  });

  it('merges a just-saved subordinate into an empty API list', () => {
    rememberGuestSnapshot(baseGuest({ id: 'new', is_subordinate: true, guest_name: 'Sam' }));

    expect(mergeGuestSnapshots([])).toEqual([
      expect.objectContaining({ id: 'new', is_subordinate: true, guest_name: 'Sam' }),
    ]);
    expect(listRememberedSubordinates()).toHaveLength(1);
  });

  it('keeps the API is_subordinate when a snapshot also exists', () => {
    rememberGuestSnapshot(baseGuest({ id: 'g1', is_subordinate: true }));

    const merged = mergeGuestSnapshots([baseGuest({ id: 'g1', is_subordinate: false })]);
    expect(merged).toHaveLength(1);
    expect(merged[0].is_subordinate).toBe(false);
  });

  it('only injects snapshots that match the list filter', () => {
    rememberGuestSnapshot(baseGuest({ id: 'sub', is_subordinate: true, guest_name: 'Sam' }));
    rememberGuestSnapshot(baseGuest({ id: 'guest', is_subordinate: false, guest_name: 'Gwen' }));

    expect(mergeGuestSnapshots([], true)).toEqual([
      expect.objectContaining({ id: 'sub', is_subordinate: true }),
    ]);
    expect(mergeGuestSnapshots([], false)).toEqual([
      expect.objectContaining({ id: 'guest', is_subordinate: false }),
    ]);
  });
});
