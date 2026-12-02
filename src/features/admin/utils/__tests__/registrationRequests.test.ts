import { describeRegistrationRequest } from '@/src/features/admin/utils/registrationRequests';
import type { RegistrationRequest } from '@/src/features/admin/types/registrationRequest';

const request = (overrides: Partial<RegistrationRequest> = {}): RegistrationRequest => ({
  id: 'r1',
  estate_id: 'e1',
  registration_link_id: 'l1',
  first_name: 'ada',
  last_name: 'obi',
  email: 'ada@example.com',
  phone_number: '08012345678',
  home_address: '12, Palm Court, Ikeja, Lagos',
  gender: 'female',
  role: 'resident',
  status: 'pending',
  created_at: '2026-05-27T10:00:00Z',
  ...overrides,
});

describe('describeRegistrationRequest', () => {
  it('names the person and what they asked to be', () => {
    const info = describeRegistrationRequest(request());
    expect(info.name).toBe('Ada Obi');
    expect(info.roleLabel).toBe('Resident');
    expect(info.contact).toBe('ada@example.com  •  08012345678');
    expect(info.address).toBe('12, Palm Court, Ikeja, Lagos');
  });

  it('labels security applicants and copes with a missing phone number', () => {
    const info = describeRegistrationRequest(request({ role: 'security', phone_number: null }));
    expect(info.roleLabel).toBe('Security Personnel');
    expect(info.contact).toBe('ada@example.com');
  });
});
