import { isAxiosError } from 'axios';
import { raiseApiError } from '@/src/shared/services/api/errors';
import Api from '@/src/shared/services/api/client';
import {
  AccessLogHistoryParams,
  ResidentCodeHistoryResponse,
  ResidentLogListResponse,
  VisitorLogListResponse,
} from '@/src/features/history/types/accessLogs';
import { unwrapVisitorLogListPayload } from '@/src/features/history/utils/visitorLogKind';

function buildQuery(params?: AccessLogHistoryParams) {
  const search = new URLSearchParams();

  if (params?.page) search.set('page', String(params.page));
  if (params?.limit) search.set('limit', String(params.limit));
  if (params?.from_date) search.set('from_date', params.from_date);
  if (params?.to_date) search.set('to_date', params.to_date);
  if (params?.is_subordinate !== undefined) {
    search.set('is_subordinate', String(params.is_subordinate));
  }

  const query = search.toString();
  return query ? `?${query}` : '';
}

function normalizeVisitorLogResponse(
  data: unknown,
  params?: AccessLogHistoryParams
): VisitorLogListResponse {
  return unwrapVisitorLogListPayload(data, params);
}

export async function getMyResidentAccessLogs(
  params?: AccessLogHistoryParams
): Promise<ResidentLogListResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(`/codeservice/residentlog/me${buildQuery(params)}`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch access history', true);
  }
}

export async function getMyVisitorAccessLogs(
  params?: AccessLogHistoryParams
): Promise<VisitorLogListResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(`/codeservice/visitorlog/me${buildQuery(params)}`);
    return normalizeVisitorLogResponse(axiosRes.data, params);
  } catch (error: unknown) {
    // No visitor history yet
    if (isAxiosError(error) && error.response?.status === 404) {
      return { total: 0, page: params?.page ?? 1, limit: params?.limit ?? 20, items: [] };
    }
    raiseApiError(error, 'Could not fetch guest history', true);
  }
}

export async function getMyResidentAccessLogByCode(
  code: string,
  params?: AccessLogHistoryParams
): Promise<ResidentCodeHistoryResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(
      `/codeservice/residentlog/me/${encodeURIComponent(code)}${buildQuery(params)}`
    );
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch code history', true);
  }
}

export async function getMyVisitorAccessLogByCode(
  code: string,
  params?: AccessLogHistoryParams
): Promise<VisitorLogListResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(
      `/codeservice/visitorlog/me/${encodeURIComponent(code)}${buildQuery(params)}`
    );
    return normalizeVisitorLogResponse(axiosRes.data, params);
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch guest code history', true);
  }
}

export async function getEstateVisitorLogs(
  params?: AccessLogHistoryParams
): Promise<VisitorLogListResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(`/codeservice/visitorlog/user${buildQuery(params)}`);
    // Temporary debug for Community History guest/subordinate tabs.
    const rawItems = (() => {
      const root = axiosRes.data;
      const nested =
        root && typeof root === 'object' && root.data && typeof root.data === 'object'
          ? root.data
          : root;
      const items = nested?.items ?? nested?.results ?? nested?.data;
      return Array.isArray(items) ? items : [];
    })();
    console.log('[Community History] GET /codeservice/visitorlog/user', {
      params,
      query: buildQuery(params),
      rawFlags: rawItems.map(
        (item: { id?: string; visitor_fullname?: string; is_subordinate?: unknown }) => ({
          id: item?.id,
          name: item?.visitor_fullname,
          is_subordinate: item?.is_subordinate,
        })
      ),
      raw: axiosRes.data,
    });
    const normalized = normalizeVisitorLogResponse(axiosRes.data, params);
    console.log('[Community History] normalized visitorlog/user', {
      params,
      total: normalized.total,
      page: normalized.page,
      items: normalized.items.map((item) => ({
        id: item.id,
        visitor_fullname: item.visitor_fullname,
        is_subordinate: item.is_subordinate,
        hashed_code: item.hashed_code,
        relationship_with_resident: item.relationship_with_resident,
        resident_fullname: item.resident_fullname,
        visit_time: item.visit_time,
      })),
    });
    return normalized;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch guest history', true);
  }
}

export async function getEstateResidentLogs(
  params?: AccessLogHistoryParams
): Promise<ResidentLogListResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(`/codeservice/residentlog/user${buildQuery(params)}`);
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch resident history', true);
  }
}

export async function getEstateVisitorLogByCode(
  code: string,
  params?: AccessLogHistoryParams
): Promise<VisitorLogListResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(
      `/codeservice/visitorlog/user/${encodeURIComponent(code)}${buildQuery(params)}`
    );
    return normalizeVisitorLogResponse(axiosRes.data, params);
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch guest code history', true);
  }
}

export async function getEstateResidentLogByCode(
  code: string,
  params?: AccessLogHistoryParams
): Promise<ResidentCodeHistoryResponse> {
  try {
    const api = Api('code');
    const axiosRes = await api.get(
      `/codeservice/residentlog/user/${encodeURIComponent(code)}${buildQuery(params)}`
    );
    return axiosRes.data;
  } catch (error: unknown) {
    raiseApiError(error, 'Could not fetch resident code history', true);
  }
}
