import type { Guest } from '@/src/features/visitors/types/guests';

/** Route params used to open the edit-guest screen with a list-row snapshot. */
export type GuestEditParams = {
  id: string;
  guestName?: string;
  email?: string;
  gender?: string;
  relationship?: string;
  isSubordinate?: string;
};

export function guestEditParams(guest: Guest): GuestEditParams {
  return {
    id: guest.id,
    guestName: guest.guest_name ?? '',
    email: guest.email ?? '',
    gender: guest.gender ?? '',
    relationship: guest.relationship ?? '',
    isSubordinate: guest.is_subordinate ? 'true' : 'false',
  };
}
