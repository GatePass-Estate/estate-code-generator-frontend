import { isKycEnforced } from '@/src/features/auth/utils/kycRequirement';

describe('isKycEnforced', () => {
  it('requires ID verification for residents, security and admins by default', () => {
    for (const role of ['resident', 'security', 'admin']) {
      expect(isKycEnforced(role, true)).toBe(true);
      expect(isKycEnforced(role, undefined)).toBe(true);
    }
  });

  it('is switched off for everyone when the estate disables KYC', () => {
    for (const role of ['resident', 'security', 'admin']) {
      expect(isKycEnforced(role, false)).toBe(false);
    }
  });

  it('never applies to the primary admin or to nobody signed in', () => {
    expect(isKycEnforced('primary_admin', true)).toBe(false);
    expect(isKycEnforced(null, true)).toBe(false);
    expect(isKycEnforced(undefined, undefined)).toBe(false);
  });
});
