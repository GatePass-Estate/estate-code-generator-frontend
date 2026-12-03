import {
  inviteShareMessage,
  inviteShareText,
  normalizeInviteCode,
  paramString,
} from '@/src/features/access-codes/utils/invite';

describe('invite helpers', () => {
  it('normalizes the code param', () => {
    expect(normalizeInviteCode(' ab c ')).toBe('abc');
    expect(normalizeInviteCode(['ab', ' cd'])).toBe('abcd');
    expect(normalizeInviteCode(undefined)).toBe('');
    expect(paramString(['a', 'b'])).toBe('ab');
  });

  it('builds the WhatsApp share message', () => {
    expect(
      inviteShareMessage({
        name: 'Ada',
        address: '1 Road',
        date: '01/01/2030',
        timeframe: '1pm to 2pm',
        code: 'abc',
      })
    ).toBe(
      `*You're invited!* 🔑\n\n` +
        `Hello *Ada*, you have been invited to:\n\n` +
        `📍 *Address:* 1 Road\n` +
        `📅 *Date:* 01/01/2030\n` +
        `🕐 *Time:* 1pm to 2pm\n\n` +
        `*Your access code*\n` +
        '```abc```' +
        `\n\nPlease show this code to security at the gate. It is only valid during the time above.\n\n` +
        `Powered by Defvault Ltd.\n` +
        `🌐 https://gatepassng.com`
    );
  });

  it('uses the same WhatsApp template for web share text', () => {
    expect(
      inviteShareText({
        name: 'Ada',
        address: '1 Road',
        date: '01/01/2030',
        timeframe: '1pm to 2pm',
        code: 'ab c',
      })
    ).toContain('```abc```');
  });
});
