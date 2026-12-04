import { AxiosError } from 'axios';
import { getPendingRegistrations } from '@/src/features/admin/services/registrationRequests';
import { getRegistrationLinks } from '@/src/features/admin/services/registrationLinks';

const mockGet = jest.fn();

jest.mock('@/src/shared/services/api/client', () => ({
  __esModule: true,
  default: () => ({ get: mockGet }),
}));

const failure = (status: number) =>
  new AxiosError('failed', String(status), undefined, undefined, {
    status,
    data: { detail: 'nope' },
    statusText: '',
    headers: {},
    config: {} as never,
  });

describe('registration lists', () => {
  beforeEach(() => mockGet.mockReset());

  it('treats a 404 as an empty list instead of an error', async () => {
    mockGet.mockRejectedValue(failure(404));
    await expect(getPendingRegistrations()).resolves.toMatchObject({ items: [], total: 0 });
    await expect(getRegistrationLinks()).resolves.toMatchObject({ items: [], total: 0 });
  });

  it('still reports other failures', async () => {
    mockGet.mockRejectedValue(failure(500));
    await expect(getPendingRegistrations()).rejects.toBeTruthy();
    await expect(getRegistrationLinks()).rejects.toBeTruthy();
  });

  it('passes a real list through', async () => {
    mockGet.mockResolvedValue({ data: { items: [{ id: 'r1' }], total: 1, page: 1, limit: 50 } });
    await expect(getPendingRegistrations()).resolves.toMatchObject({ total: 1 });
  });
});
