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
import type { Codes, CodesApiResponse } from '@/src/features/access-codes/types/codes';
import { queryKeys } from '@/src/shared/services/api/queryKeys';

/** Normalize a hashed code for reliable client-side cache lookups. */
function normalizeCodeKey(code?: string | null): string {
  return String(code ?? '')
    .replace(/\s+/g, '')
    .trim()
    .toUpperCase();
}

/** Find a visitor code in a read-only list response by normalized `hashed_code`. */
export function findCodeByHash(
  items: readonly Codes[] | null | undefined,
  code?: string | null
): Codes | undefined {
  const target = normalizeCodeKey(code);
  if (!target || !items?.length) return undefined;
  return items.find((item) => normalizeCodeKey(item.hashed_code) === target);
}

/** Optimistically update `email_share_count` inside cached active/upcoming code lists. */
export function patchCodeEmailShareCount(
  prev: unknown,
  code: string,
  emailShareCount: number
): unknown {
  if (!prev || typeof prev !== 'object') return prev;
  const response = prev as Partial<CodesApiResponse>;
  if (!Array.isArray(response.items)) return prev;
  const target = normalizeCodeKey(code);
  if (!target) return prev;
  let changed = false;
  const nextItems = response.items.map((item) => {
    if (normalizeCodeKey(item.hashed_code) !== target) return item;
    changed = true;
    return { ...item, email_share_count: emailShareCount };
  });
  return changed ? { ...response, items: nextItems } : prev;
}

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

/**
 * Read-only lookup for a visitor code's live metadata (`guest_email`, `email_share_count`)
 * from the resident's active and upcoming code lists.
 *
 * IMPORTANT: Never call `validateCode` (`GET /codeservice/{code}`) here — that endpoint
 * records a gate check-in, emits arrival notifications, and triggers anomaly detection.
 */
export function useVisitorCodeDetails(code?: string | null, userId?: string | null) {
  const normalized = normalizeCodeKey(code);
  const enabled = Boolean(normalized && userId);
  const activeQuery = useActiveCodes(enabled ? userId : null);
  const activeMatch = findCodeByHash(activeQuery.data?.items, normalized);
  const needsUpcoming = enabled && !activeMatch;
  const upcomingQuery = useUpcomingCodes(needsUpcoming ? userId : null);
  const match = activeMatch ?? findCodeByHash(upcomingQuery.data?.items, normalized);

  return {
    data: match,
    isSuccess: Boolean(match),
    isLoading:
      enabled && !match && (activeQuery.isLoading || (needsUpcoming && upcomingQuery.isLoading)),
  };
}

export function useSendCodeToEmail() {
  return useMutation({
    mutationFn: (code: string) => sendCodeToEmail(code),
    onSuccess: (data, code) => {
      if (typeof data?.email_share_count === 'number') {
        queryClient.setQueriesData({ queryKey: queryKeys.codes.all }, (prev: unknown) =>
          patchCodeEmailShareCount(prev, code, data.email_share_count)
        );
      }
      refreshCodes();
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
