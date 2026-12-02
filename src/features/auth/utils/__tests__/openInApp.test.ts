import { isMobileBrowser, registrationAppLink } from '@/src/features/auth/utils/openInApp';

describe('isMobileBrowser', () => {
  it('recognises phone and tablet browsers', () => {
    expect(isMobileBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')).toBe(true);
    expect(isMobileBrowser('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/126')).toBe(true);
  });

  it('leaves computers on the web form', () => {
    expect(isMobileBrowser('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605')).toBe(
      false
    );
  });
});

describe('registrationAppLink', () => {
  it('points the app at its registration screen with the token', () => {
    expect(registrationAppLink('abc_DEF-1')).toBe('gatepass://register?token=abc_DEF-1');
  });
});
