import { isUsableLink } from '@/src/features/admin/hooks/useRegistrationLinks';
import { buildRegistrationUrl } from '@/src/features/admin/services/registrationLinks';
import type { RegistrationLink } from '@/src/features/admin/types/registrationLink';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const link = (overrides: Partial<RegistrationLink> = {}): RegistrationLink => ({
  id: 'link-1',
  estate_id: 'estate-1',
  created_by: 'user-1',
  token: 'abc',
  is_active: true,
  expires_at: null,
  created_at: '2026-05-27T10:00:00Z',
  ...overrides,
});

describe('isUsableLink', () => {
  const now = Date.parse('2026-06-01T00:00:00Z');

  it('accepts an active link with no expiry', () => {
    expect(isUsableLink(link(), now)).toBe(true);
  });

  it('rejects a revoked link', () => {
    expect(isUsableLink(link({ is_active: false }), now)).toBe(false);
  });

  it('rejects a link past its expiry and accepts one still ahead of it', () => {
    expect(isUsableLink(link({ expires_at: '2026-05-31T00:00:00Z' }), now)).toBe(false);
    expect(isUsableLink(link({ expires_at: '2026-06-02T00:00:00Z' }), now)).toBe(true);
  });
});

describe('buildRegistrationUrl', () => {
  it('points at the public register page with the token', () => {
    expect(buildRegistrationUrl('abc_DEF-123')).toBe(
      'https://app.gatepassng.com/register?token=abc_DEF-123'
    );
  });
});
