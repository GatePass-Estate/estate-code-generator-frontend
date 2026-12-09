import type { BroadcastItem } from '@/src/features/notifications/types/broadcast';
import {
  reachesAdmins,
  reachesResidents,
  reachesSecurity,
} from '@/src/features/admin/utils/broadcastList';

function withAudience(audience: BroadcastItem['audience']): BroadcastItem {
  return { id: 'b1', audience } as BroadcastItem;
}

describe('audience icons', () => {
  it('shows all three icons for an all-roles broadcast', () => {
    const item = withAudience(['primary_admin', 'admin', 'resident', 'security']);
    expect(reachesAdmins(item)).toBe(true);
    expect(reachesResidents(item)).toBe(true);
    expect(reachesSecurity(item)).toBe(true);
  });

  it('shows only the padlock for an admin-only broadcast', () => {
    const item = withAudience(['admin']);
    expect(reachesAdmins(item)).toBe(true);
    expect(reachesResidents(item)).toBe(false);
    expect(reachesSecurity(item)).toBe(false);
  });

  it('shows only house and shield for residents and security, with no padlock', () => {
    const item = withAudience(['resident', 'security']);
    expect(reachesAdmins(item)).toBe(false);
    expect(reachesResidents(item)).toBe(true);
    expect(reachesSecurity(item)).toBe(true);
  });

  it('treats a primary admin as an admin', () => {
    expect(reachesAdmins(withAudience(['primary_admin']))).toBe(true);
  });
});
