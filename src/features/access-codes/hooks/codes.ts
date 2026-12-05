import { useMutation, useQuery } from '@tanstack/react-query';
import { queryClient } from '@/src/shared/services/api/queryClient';
import {
  deleteCode,
  extendCode,
  freezeCode,
  generateCode,
  getAllCodes,
  getMyCode,
  getUpcomingCodes,
  sendCodeToEmail,
  validateCode,
} from '@/src/features/access-codes/services/codes';
import { queryKeys } from '@/src/shared/services/api/queryKeys';

/** A code change also changes the access logs that list it (e.g. a deleted code is no longer active). */
function refreshCodes() {
  void queryClient.invalidateQueries({ queryKey: queryKeys.codes.all });
  void queryClient.invalidateQueries({ queryKey: queryKeys.accessLogs.all });
}

/** `refetchInterval` lets a focused screen poll (pass `false` while it is not focused). */
export type PollOptions = { refetchInterval?: number | false };

export function useActiveCodes(userId?: string | null, options: PollOptions = {}) {
  return useQuery({
    queryKey: queryKeys.codes.active(userId ?? ''),
    queryFn: () => getAllCodes(userId as string),
    enabled: Boolean(userId),
    refetchInterval: options.refetchInterval,
  });
}

export function useUpcomingCodes(userId?: string | null) {
  return useQuery({
    queryKey: queryKeys.codes.upcoming(userId ?? ''),
    queryFn: () => getUpcomingCodes(userId as string),
    enabled: Boolean(userId),
  });
}

export function useMyResidentCode(userId?: string | null) {
  return useQuery({
    queryKey: queryKeys.codes.resident(userId ?? ''),
    queryFn: () => getMyCode(userId as string),
    enabled: Boolean(userId),
    retry: false,
  });
}

export function useDeleteCode() {
  return useMutation({
    mutationFn: (code: string) => deleteCode(code),
    onSuccess: refreshCodes,
  });
}

export function useFreezeCode() {
  return useMutation({
    mutationFn: ({ code, frozen }: { code: string; frozen: boolean }) => freezeCode(code, frozen),
    onSuccess: refreshCodes,
  });
}

export function useExtendCode() {
  return useMutation({
    mutationFn: (code: string) => extendCode(code),
    onSuccess: refreshCodes,
  });
}

export function useGenerateCode() {
  return useMutation({
    mutationFn: (
      input: Parameters<typeof generateCode>[0] & { receiver?: 'visitor' | 'resident' }
    ) => generateCode(input, input.receiver ?? 'visitor'),
    onSuccess: refreshCodes,
  });
}

/** Live code row (guest_email + email_share_count) for the invite / share screen. */
export function useVisitorCodeDetails(code?: string | null) {
  const normalized = String(code ?? '')
    .replace(/\s+/g, '')
    .trim();
  return useQuery({
    queryKey: queryKeys.codes.detail(normalized),
    queryFn: () => validateCode(normalized),
    enabled: normalized.length > 0,
    staleTime: 15_000,
  });
}

export function useSendCodeToEmail() {
  return useMutation({
    mutationFn: (code: string) => sendCodeToEmail(code),
    onSuccess: (data, code) => {
      refreshCodes();
      const normalized = String(code ?? '')
        .replace(/\s+/g, '')
        .trim();
      if (!normalized) return;
      if (typeof data?.email_share_count === 'number') {
        queryClient.setQueryData(queryKeys.codes.detail(normalized), (prev: unknown) => {
          if (!prev || typeof prev !== 'object') return prev;
          return { ...prev, email_share_count: data.email_share_count };
        });
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.codes.detail(normalized) });
    },
  });
}

/** A gate check is a command. It is not cached, and a valid scan refreshes anomaly data. */
export function useValidateCode() {
  return useMutation({
    mutationFn: (code: string) => validateCode(code),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.anomaly.all });
      void queryClient.invalidateQueries({ queryKey: queryKeys.accessLogs.all });
    },
  });
}
