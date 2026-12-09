import type { BroadcastViewerItem } from '@/src/features/notifications/types/broadcast';
import { toBroadcastViewer } from '@/src/features/admin/utils/broadcastList';

function viewer(overrides: Partial<BroadcastViewerItem>): BroadcastViewerItem {
  return {
    user_id: 'user-1',
    first_name: 'Ada',
    last_name: 'Obi',
    role: 'resident',
    read_at: '2026-12-09T10:00:00Z',
    is_sender: false,
    ...overrides,
  };
}

describe('toBroadcastViewer', () => {
  it('maps resident and security rows to their own roles', () => {
    expect(toBroadcastViewer(viewer({ role: 'resident' })).role).toBe('resident');
    expect(toBroadcastViewer(viewer({ role: 'security' })).role).toBe('security');
  });

  it('maps every admin-level role to admin', () => {
    for (const role of ['admin', 'primary_admin', 'root']) {
      expect(toBroadcastViewer(viewer({ role })).role).toBe('admin');
    }
  });

  it('shows an unknown role as resident', () => {
    expect(toBroadcastViewer(viewer({ role: 'guest' })).role).toBe('resident');
  });

  it('joins first and last name and uses user_id as the id', () => {
    expect(toBroadcastViewer(viewer({ user_id: 'abc' }))).toEqual({
      id: 'abc',
      name: 'Ada Obi',
      role: 'resident',
      is_creator: false,
    });
  });

  it('marks the sender from is_sender', () => {
    expect(toBroadcastViewer(viewer({ is_sender: true })).is_creator).toBe(true);
    expect(toBroadcastViewer(viewer({ is_sender: undefined })).is_creator).toBe(false);
  });

  it('falls back to Unknown when both names are blank', () => {
    expect(toBroadcastViewer(viewer({ first_name: ' ', last_name: '' })).name).toBe('Unknown');
  });
});
