/** A route param as a single string (`undefined` and arrays included). */
export function paramString(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value.join('');
  return value ?? '';
}

/** The access code from route params, joined and without whitespace. */
export function normalizeInviteCode(value: string | string[] | undefined): string {
  return paramString(value).replace(/\s+/g, '');
}

/** Route params arrive as a string, an array (repeated key) or nothing. */
export type InviteParam = string | string[] | undefined;

export type InviteDetails = {
  name?: InviteParam;
  address?: InviteParam;
  date?: InviteParam;
  timeframe?: InviteParam;
  code: InviteParam;
};

/**
 * WhatsApp / native share sheet copy.
 * `timeframe` is the full window (e.g. "1pm to 2pm") used as start_time to end_time.
 */
export function inviteShareMessage({
  name,
  address,
  date,
  timeframe,
  code,
}: InviteDetails): string {
  const guestName = paramString(name);
  const destination = paramString(address);
  const visitDate = paramString(date);
  const timeWindow = paramString(timeframe);
  const accessCode = normalizeInviteCode(code);

  return (
    `*You're invited!* 🔑\n\n` +
    `Hello *${guestName}*, you have been invited to:\n\n` +
    `📍 *Address:* ${destination}\n` +
    `📅 *Date:* ${visitDate}\n` +
    `🕐 *Time:* ${timeWindow}\n\n` +
    `*Your access code*\n` +
    '```' +
    accessCode +
    '```' +
    `\n\nPlease show this code to security at the gate. It is only valid during the time above.\n\n` +
    `Powered by Defvault Ltd.\n` +
    `🌐 https://gatepassng.com`
  );
}

/** Text for web sharing (Web Share API, social links and email); empty details are left out. */
export function inviteShareText({ name, address, date, timeframe, code }: InviteDetails): string {
  return inviteShareMessage({ name, address, date, timeframe, code });
}
