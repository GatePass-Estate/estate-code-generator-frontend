import { canDeleteBroadcast } from '@/src/features/admin/utils/broadcastList';

const item = { id: 'real-1', sender_id: 'sender-1' };

describe('canDeleteBroadcast', () => {
  it('allows the sender', () => {
    expect(canDeleteBroadcast(item, 'sender-1', 'admin')).toBe(true);
  });

  it('allows a root user who did not send it', () => {
    expect(canDeleteBroadcast(item, 'someone-else', 'root')).toBe(true);
  });

  it('blocks another admin who did not send it', () => {
    expect(canDeleteBroadcast(item, 'someone-else', 'primary_admin')).toBe(false);
    expect(canDeleteBroadcast(item, 'someone-else', 'admin')).toBe(false);
  });

  it('blocks when the user id is unknown', () => {
    expect(canDeleteBroadcast(item, '', 'root')).toBe(false);
    expect(canDeleteBroadcast(item, null, 'root')).toBe(false);
  });

  it('never allows deleting a dummy broadcast', () => {
    expect(canDeleteBroadcast({ id: 'dummy-1', sender_id: 'sender-1' }, 'sender-1', 'root')).toBe(
      false
    );
  });
});
