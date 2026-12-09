import { canDeleteBroadcast } from '@/src/features/admin/utils/broadcastList';

const item = { id: 'real-1', sender_id: 'sender-1' };

describe('canDeleteBroadcast', () => {
  it('allows the sender', () => {
    expect(canDeleteBroadcast(item, 'sender-1', 'admin')).toBe(true);
  });

  it('allows the primary admin who did not send it', () => {
    expect(canDeleteBroadcast(item, 'someone-else', 'primary_admin')).toBe(true);
  });

  it('blocks another admin who did not send it', () => {
    expect(canDeleteBroadcast(item, 'someone-else', 'admin')).toBe(false);
  });

  it('allows a root user who did not send it, since root is the primary admin', () => {
    expect(canDeleteBroadcast(item, 'someone-else', 'root')).toBe(true);
  });

  it('blocks when the user id is unknown', () => {
    expect(canDeleteBroadcast(item, '', 'primary_admin')).toBe(false);
    expect(canDeleteBroadcast(item, null, 'primary_admin')).toBe(false);
  });

  it('never allows deleting a dummy broadcast', () => {
    expect(
      canDeleteBroadcast({ id: 'dummy-1', sender_id: 'sender-1' }, 'sender-1', 'primary_admin')
    ).toBe(false);
  });
});
