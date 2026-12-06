import React, { act } from 'react';
import TestRenderer from 'react-test-renderer';
import { useAccessCodeValidation } from '@/src/features/scanner/hooks/useAccessCodeValidation';
import type { Codes } from '@/src/features/access-codes/types/codes';

const mockMutateAsync = jest.fn();

jest.mock('@/src/features/access-codes/hooks/codes', () => ({
  useValidateCode: () => ({
    mutateAsync: mockMutateAsync,
  }),
}));

const validCodeResponse: Codes = {
  user_id: 'user-1',
  estate_id: 'estate-1',
  visitor_fullname: 'Ada Obi',
  relationship_with_resident: 'friend',
  hashed_code: 'ABC123',
  gender: 'female',
  valid_until: '2026-12-06T23:59:59Z',
  is_expired: false,
  is_valid: true,
  receiver: 'visitor',
};

describe('useAccessCodeValidation', () => {
  beforeEach(() => {
    mockMutateAsync.mockReset();
  });

  it('ignores a concurrent second validate call while one request is already in flight', async () => {
    let resolveValidation!: (value: Codes) => void;
    mockMutateAsync.mockImplementation(
      () =>
        new Promise<Codes>((resolve) => {
          resolveValidation = resolve;
        })
    );

    let hook!: ReturnType<typeof useAccessCodeValidation>;
    function Harness() {
      hook = useAccessCodeValidation();
      return null;
    }

    let renderer: TestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      renderer = TestRenderer.create(<Harness />);
    });

    let firstPromise!: ReturnType<typeof hook.validate>;
    let secondResult!: Awaited<ReturnType<typeof hook.validate>>;

    await act(async () => {
      // Simulate two rapid taps before React commits isValidating=true.
      firstPromise = hook.validate('ABC123', { errorFallback: 'Invalid' });
      secondResult = await hook.validate('ABC123', { errorFallback: 'Invalid' });
    });

    expect(secondResult).toEqual({ status: 'blocked' });
    expect(mockMutateAsync).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveValidation(validCodeResponse);
      const firstResult = await firstPromise;
      expect(firstResult.status).toBe('valid');
    });

    await act(async () => {
      renderer?.unmount();
    });
  });
});
