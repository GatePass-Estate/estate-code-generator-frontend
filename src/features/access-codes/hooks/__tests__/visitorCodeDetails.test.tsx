import React, { act } from 'react';
import TestRenderer from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  findCodeByHash,
  patchCodeEmailShareCount,
  useVisitorCodeDetails,
} from '@/src/features/access-codes/hooks/codes';
import * as codeService from '@/src/features/access-codes/services/codes';
import type { Codes, CodesApiResponse } from '@/src/features/access-codes/types/codes';

jest.mock('@/src/features/access-codes/services/codes', () => ({
  getAllCodes: jest.fn(),
  getUpcomingCodes: jest.fn(),
  getMyCode: jest.fn(),
  validateCode: jest.fn(),
  deleteCode: jest.fn(),
  freezeCode: jest.fn(),
  extendCode: jest.fn(),
  generateCode: jest.fn(),
  sendCodeToEmail: jest.fn(),
}));

const sampleCode = (overrides: Partial<Codes> = {}): Codes => ({
  user_id: 'user-1',
  estate_id: 'estate-1',
  visitor_fullname: 'Ada Obi',
  relationship_with_resident: 'friend',
  hashed_code: 'ABC123',
  gender: 'female',
  valid_until: '2026-12-06T23:59:59Z',
  is_expired: false,
  receiver: 'visitor',
  guest_email: 'ada@example.com',
  email_share_count: 1,
  ...overrides,
});

describe('visitor code detail helpers', () => {
  it('finds a code case-insensitively and ignoring spaces', () => {
    const match = findCodeByHash([sampleCode({ hashed_code: 'XYZ789' })], ' xyz 789 ');
    expect(match?.hashed_code).toBe('XYZ789');
  });

  it('patches email_share_count on the matching list item only', () => {
    const existing: CodesApiResponse = {
      items: [
        sampleCode({ hashed_code: 'AAA111', email_share_count: 0 }),
        sampleCode({ hashed_code: 'BBB222', email_share_count: 1 }),
      ],
    };

    const updated = patchCodeEmailShareCount(existing, 'bbb 222', 2) as CodesApiResponse;

    expect(updated.items[0].email_share_count).toBe(0);
    expect(updated.items[1].email_share_count).toBe(2);
  });

  it('leaves non-list cache values untouched', () => {
    const residentCode = sampleCode({ receiver: 'resident' });
    expect(patchCodeEmailShareCount(residentCode, 'ABC123', 2)).toBe(residentCode);
  });
});

async function flushQueries() {
  for (let i = 0; i < 5; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe('useVisitorCodeDetails', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('reads guest_email and email_share_count from read-only lists without calling validateCode', async () => {
    const activeItem = sampleCode({
      hashed_code: 'ABC123',
      guest_email: 'ada@example.com',
      email_share_count: 2,
    });
    (codeService.getAllCodes as jest.Mock).mockResolvedValue({ items: [activeItem] });
    (codeService.getUpcomingCodes as jest.Mock).mockResolvedValue({ items: [] });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });

    let latest: ReturnType<typeof useVisitorCodeDetails> | undefined;
    function Harness() {
      latest = useVisitorCodeDetails('abc 123', 'user-1');
      return null;
    }

    let renderer: TestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      renderer = TestRenderer.create(
        <QueryClientProvider client={client}>
          <Harness />
        </QueryClientProvider>
      );
    });
    await act(async () => {
      await flushQueries();
    });

    expect(codeService.validateCode).not.toHaveBeenCalled();
    expect(codeService.getAllCodes).toHaveBeenCalledWith('user-1');
    expect(latest?.data?.guest_email).toBe('ada@example.com');
    expect(latest?.data?.email_share_count).toBe(2);

    await act(async () => {
      renderer?.unmount();
    });
    client.clear();
  });

  it('falls back to upcoming codes when the code is not in active codes and never calls validateCode', async () => {
    const upcomingItem = sampleCode({
      hashed_code: 'FUT999',
      guest_email: 'future@example.com',
      email_share_count: 1,
    });
    (codeService.getAllCodes as jest.Mock).mockResolvedValue({ items: [] });
    (codeService.getUpcomingCodes as jest.Mock).mockResolvedValue({ items: [upcomingItem] });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });

    let latest: ReturnType<typeof useVisitorCodeDetails> | undefined;
    function Harness() {
      latest = useVisitorCodeDetails('FUT999', 'user-1');
      return null;
    }

    let renderer: TestRenderer.ReactTestRenderer | undefined;
    await act(async () => {
      renderer = TestRenderer.create(
        <QueryClientProvider client={client}>
          <Harness />
        </QueryClientProvider>
      );
    });
    await act(async () => {
      await flushQueries();
    });

    expect(codeService.validateCode).not.toHaveBeenCalled();
    expect(codeService.getUpcomingCodes).toHaveBeenCalledWith('user-1');
    expect(latest?.data?.guest_email).toBe('future@example.com');
    expect(latest?.data?.email_share_count).toBe(1);

    await act(async () => {
      renderer?.unmount();
    });
    client.clear();
  });
});
