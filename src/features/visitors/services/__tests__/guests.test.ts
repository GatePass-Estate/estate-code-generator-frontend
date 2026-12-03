import {
  createGuest,
  deleteMyGuest,
  getMyGuests,
  saveGuestUpdate,
} from '@/src/features/visitors/services/guests';
import { clearGuestSubordinateFlags } from '@/src/features/visitors/utils/guestFlags';
import Api from '@/src/shared/services/api/client';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/src/shared/services/api/client', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const api = Api as jest.MockedFunction<typeof Api>;

describe('guest API', () => {
  beforeEach(() => {
    api.mockReset();
    clearGuestSubordinateFlags();
  });

  it('loads the saved-guest page from the user service', async () => {
    const get = jest.fn().mockResolvedValue({
      data: { items: [], total: 0, page: 1, limit: 6 },
    });
    api.mockReturnValue({ get } as never);

    await expect(getMyGuests()).resolves.toEqual({ items: [], total: 0, page: 1, limit: 6 });
    expect(api).toHaveBeenCalledWith();
    expect(get).toHaveBeenCalledWith('/users/guest?page=1&limit=6');
  });

  it('lists subordinates with is_subordinate=true', async () => {
    const get = jest.fn().mockResolvedValue({
      data: { items: [], total: 0, page: 1, limit: 20 },
    });
    api.mockReturnValue({ get } as never);

    await getMyGuests({ page: 1, limit: 20, is_subordinate: true });
    expect(get).toHaveBeenCalledWith('/users/guest?page=1&limit=20&is_subordinate=true');
  });

  it('client-filters list items by is_subordinate even if the API ignores the query', async () => {
    const get = jest.fn().mockResolvedValue({
      data: {
        items: [
          {
            id: 'g1',
            resident_id: 'r1',
            guest_name: 'Guest',
            gender: 'female',
            relationship: 'friend',
            is_subordinate: false,
            created_at: 'now',
            updated_at: 'now',
            is_deleted: false,
          },
          {
            id: 's1',
            resident_id: 'r1',
            guest_name: 'Sub',
            gender: 'male',
            relationship: 'family',
            is_subordinate: true,
            created_at: 'now',
            updated_at: 'now',
            is_deleted: false,
          },
        ],
        total: 2,
        page: 1,
        limit: 20,
      },
    });
    api.mockReturnValue({ get } as never);

    await expect(getMyGuests({ page: 1, limit: 20, is_subordinate: true })).resolves.toMatchObject({
      items: [expect.objectContaining({ id: 's1', is_subordinate: true })],
    });
    await expect(getMyGuests({ page: 1, limit: 20, is_subordinate: false })).resolves.toMatchObject(
      {
        items: [expect.objectContaining({ id: 'g1', is_subordinate: false })],
      }
    );
  });

  it('deletes by guest id', async () => {
    const del = jest.fn().mockResolvedValue({ data: { is_deleted: true, deleted_at: 'now' } });
    api.mockReturnValue({ delete: del } as never);

    await deleteMyGuest('guest-1');
    expect(del).toHaveBeenCalledWith('/users/guest/guest-1');
  });

  it('registers a guest on the existing endpoint', async () => {
    const registered = {
      id: 'guest-2',
      resident_id: 'resident-1',
      guest_name: 'Ada',
      gender: 'female',
      guest_phone_number: null,
      relationship: 'family',
      email: null,
      is_subordinate: false,
      created_at: 'now',
      updated_at: 'now',
      is_deleted: false,
    };
    const post = jest.fn().mockResolvedValue({ data: { id: 'guest-2', created_at: 'now' } });
    const get = jest.fn().mockResolvedValue({ data: registered });
    api.mockReturnValue({ post, get } as never);

    const payload = {
      resident_id: 'resident-1',
      guest_name: 'Ada',
      gender: 'female' as const,
      relationship: 'family' as const,
    };

    await expect(createGuest(payload)).resolves.toMatchObject({
      id: 'guest-2',
      guest_name: 'Ada',
      is_subordinate: false,
    });
    expect(post).toHaveBeenCalledWith('/users/guest/register', {
      ...payload,
      is_subordinate: false,
    });
  });

  it('does not recreate when detail omits is_subordinate after register', async () => {
    const withoutFlag = {
      id: 'guest-3',
      resident_id: 'resident-1',
      guest_name: 'Ada',
      gender: 'female',
      guest_phone_number: null,
      relationship: 'family',
      email: null,
      created_at: 'now',
      updated_at: 'now',
      is_deleted: false,
    };
    const post = jest.fn().mockResolvedValue({ data: { id: 'guest-3', created_at: 'now' } });
    const get = jest.fn().mockResolvedValue({ data: withoutFlag });
    const del = jest.fn();
    api.mockReturnValue({ post, get, delete: del } as never);

    await expect(
      createGuest({
        resident_id: 'resident-1',
        guest_name: 'Ada',
        gender: 'female',
        relationship: 'family',
        is_subordinate: true,
      })
    ).resolves.toMatchObject({ id: 'guest-3', is_subordinate: true });
    expect(post).toHaveBeenCalledTimes(1);
    expect(del).not.toHaveBeenCalled();
  });

  it('recreates quietly when detail explicitly returns the opposite flag', async () => {
    const wrongFlag = {
      id: 'guest-3',
      resident_id: 'resident-1',
      guest_name: 'Ada',
      gender: 'female',
      guest_phone_number: null,
      relationship: 'family',
      email: null,
      is_subordinate: false,
      created_at: 'now',
      updated_at: 'now',
      is_deleted: false,
    };
    const withFlag = { ...wrongFlag, id: 'guest-4', is_subordinate: true };
    const post = jest
      .fn()
      .mockResolvedValueOnce({ data: { id: 'guest-3', created_at: 'now' } })
      .mockResolvedValueOnce({ data: { id: 'guest-4', created_at: 'now' } });
    const get = jest
      .fn()
      .mockResolvedValueOnce({ data: wrongFlag })
      .mockResolvedValueOnce({ data: withFlag });
    const del = jest.fn().mockResolvedValue({ data: { is_deleted: true, deleted_at: 'now' } });
    api.mockReturnValue({ post, get, delete: del } as never);

    await expect(
      createGuest({
        resident_id: 'resident-1',
        guest_name: 'Ada',
        gender: 'female',
        relationship: 'family',
        is_subordinate: true,
      })
    ).resolves.toMatchObject({ id: 'guest-4', is_subordinate: true });
    expect(post).toHaveBeenCalledTimes(2);
    expect(del).toHaveBeenCalledWith('/users/guest/guest-3');
  });

  it('recreates a guest when only subordinate status changes', async () => {
    const existing = {
      id: 'guest-1',
      resident_id: 'resident-1',
      guest_name: 'Ada',
      gender: 'female',
      guest_phone_number: null,
      relationship: 'family',
      email: 'ada@example.com',
      is_subordinate: false,
      created_at: 'now',
      updated_at: 'now',
      is_deleted: false,
    };
    const recreated = { ...existing, id: 'guest-2', is_subordinate: true };

    const patch = jest.fn();
    const get = jest
      .fn()
      .mockResolvedValueOnce({ data: existing })
      .mockResolvedValueOnce({ data: recreated });
    const post = jest.fn().mockResolvedValue({ data: { id: 'guest-2', created_at: 'now' } });
    const del = jest.fn().mockResolvedValue({ data: { is_deleted: true, deleted_at: 'now' } });
    api.mockReturnValue({ patch, get, post, delete: del } as never);

    await expect(
      saveGuestUpdate('guest-1', {
        guest_name: 'Ada',
        gender: 'female',
        relationship: 'family',
        email: 'ada@example.com',
        is_subordinate: true,
      })
    ).resolves.toMatchObject({ id: 'guest-2', is_subordinate: true });

    expect(patch).not.toHaveBeenCalled();
    // Delete first so name uniqueness cannot block register.
    expect(del.mock.invocationCallOrder[0]).toBeLessThan(post.mock.invocationCallOrder[0]);
    expect(del).toHaveBeenCalledWith('/users/guest/guest-1');
    expect(post).toHaveBeenCalledWith(
      '/users/guest/register',
      expect.objectContaining({
        is_subordinate: true,
        guest_name: 'Ada',
        email: 'ada@example.com',
        resident_id: 'resident-1',
      })
    );
  });
});
