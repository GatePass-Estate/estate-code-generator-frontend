import { GaugeData } from '@/src/features/ai/components/anomaly/modals/GaugeDetailModal';
import {
  AnomalyCaseDemographicResponse,
  AnomalyCaseHistoryRecord,
  AnomalyCaseResultsResponse,
  AnomalyCaseSummaryResponse,
  AnomalyOverviewResponse,
  AnomalyPrediction,
} from '@/src/features/ai/services/anomaly';
import { coerceSubordinateFlag } from '@/src/features/visitors/utils/guestFlags';
import { normalizePersonName } from '@/src/features/history/utils/visitorLogKind';

/** Plot and factor rows include the aliases the charts already read. */
export interface AnomalyPlotPoint {
  feature_name?: string;
  name?: string;
  label?: string;
  description?: string;
  weight?: number | null;
  normal_value?: number;
  scale?: number;
  percentage?: number;
  instance_percentage?: number;
  instance_value?: number;
}

export interface AnomalyFactor {
  name?: string;
  feature_name?: string;
  label?: string;
  description?: string;
  weight?: number | null;
  percentage?: number;
  sub_factors?: AnomalyFactor[];
}

export type AnomalyOverviewView = Partial<AnomalyOverviewResponse> & {
  data?: AnomalyOverviewView;
  anomaly_overview?: {
    spider_plot?: AnomalyPlotPoint[];
    top_contributing_factors?: AnomalyFactor[];
    contributing_factors?: AnomalyFactor[];
  };
};

export type AnomalyDemographicView = Partial<AnomalyCaseDemographicResponse> & {
  data?: AnomalyDemographicView;
  role?: string;
  gender?: string;
  name?: string;
  avatar_url?: string;
};

export type AnomalyHistoryView = {
  data?: AnomalyCaseHistoryRecord[] | AnomalyHistoryView;
  items?: AnomalyCaseHistoryRecord[];
  total?: number;
};

export type AnomalyResultsView = Partial<AnomalyCaseResultsResponse> & {
  data?: AnomalyResultsView;
  anomaly_overview?: {
    spider_plot?: AnomalyPlotPoint[];
    contributing_factors?: AnomalyFactor[];
  };
};

export type AnomalySummaryTier = {
  executive_summary?: string;
  detailed_insight?: string;
  risk_drivers?: string[];
  recommended_actions?: string[];
  data_limitations?: string;
};

export type AnomalySummaryView = Partial<AnomalyCaseSummaryResponse> & {
  data?: AnomalySummaryView;
  tier1?: AnomalySummaryTier;
  tier2?: AnomalySummaryTier;
};

export type AnomalyPredictionRow = AnomalyPrediction & {
  prediction_id?: string;
  user_id?: string;
  role?: string;
  name?: string;
  isSubordinate?: boolean;
  subordinate?: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Read subordinate flag from flat or nested anomaly prediction / demographic payloads. */
export function readAnomalySubordinateFlag(
  row: Record<string, unknown> | AnomalyPredictionRow | null | undefined
): boolean {
  if (!row) return false;
  const record = row as Record<string, unknown>;
  if (coerceSubordinateFlag(record.is_subordinate ?? record.isSubordinate ?? record.subordinate)) {
    return true;
  }
  for (const key of ['guest', 'visitor', 'user', 'demographic', 'data'] as const) {
    const nested = asRecord(record[key]);
    if (
      nested &&
      coerceSubordinateFlag(nested.is_subordinate ?? nested.isSubordinate ?? nested.subordinate)
    ) {
      return true;
    }
  }
  return false;
}

export function normalizeAnomalyPredictionRow(raw: unknown): AnomalyPredictionRow {
  const row = (raw ?? {}) as AnomalyPredictionRow & Record<string, unknown>;
  return {
    ...row,
    is_subordinate: readAnomalySubordinateFlag(row),
  };
}

function isVisitorLikeAnomalyUser(row: AnomalyPredictionRow): boolean {
  const raw = String(row.user_type || row.role || '')
    .trim()
    .toLowerCase();
  return !raw || raw === 'visitor' || raw === 'guest' || raw === 'subordinate';
}

/**
 * Predictions often keep user_type=visitor/guest and omit is_subordinate.
 * Mark rows whose display name is on the *current* Subordinates list.
 * When `syncVisitorMembership` is on, visitor/guest rows follow that list only
 * (deleted subordinates demote back to Guest).
 */
export function enrichAnomalyPredictionsWithSubordinateNames(
  rows: AnomalyPredictionRow[],
  subordinateNames: Set<string> | Iterable<string>,
  options?: { syncVisitorMembership?: boolean }
): AnomalyPredictionRow[] {
  const names = subordinateNames instanceof Set ? subordinateNames : new Set(subordinateNames);
  const syncMembership = Boolean(options?.syncVisitorMembership);

  return rows.map((row) => {
    const displayName = normalizePersonName(row.display_name || row.name);
    const onSubordinateList = Boolean(displayName && names.has(displayName));

    if (syncMembership && isVisitorLikeAnomalyUser(row)) {
      return { ...row, is_subordinate: onSubordinateList };
    }

    if (readAnomalySubordinateFlag(row) || onSubordinateList) {
      return { ...row, is_subordinate: true };
    }
    return { ...row, is_subordinate: false };
  });
}

/** Display label for anomaly result rows: Resident / Subordinate / Guest / Security. */
export function formatAnomalyUserTypeLabel(row: {
  user_type?: string | null;
  role?: string | null;
  is_subordinate?: boolean | null;
  isSubordinate?: boolean | null;
  subordinate?: boolean | null;
}): string {
  if (readAnomalySubordinateFlag(row as Record<string, unknown>)) return 'Subordinate';

  const raw = String(row.user_type || row.role || '')
    .trim()
    .toLowerCase();
  if (raw === 'subordinate') return 'Subordinate';
  if (raw === 'visitor' || raw === 'guest') return 'Guest';
  if (raw === 'resident') return 'Resident';
  if (raw === 'security' || raw === 'guard') return 'Security';
  if (!raw) return 'Guest';
  return String(row.user_type || row.role);
}

export function unwrapAnomalyPayload<T>(
  value: (T & { data?: T | null }) | null | undefined
): T | undefined {
  if (value == null) return undefined;
  if (typeof value === 'object' && 'data' in value && value.data) return value.data;
  return value;
}

export function anomalyHistoryRecords(history: unknown): AnomalyCaseHistoryRecord[] {
  if (Array.isArray(history)) return history as AnomalyCaseHistoryRecord[];
  if (!history || typeof history !== 'object') return [];
  const body = history as AnomalyHistoryView;
  if (Array.isArray(body.data)) return body.data;
  if (body.data && typeof body.data === 'object' && !Array.isArray(body.data)) {
    const nested = anomalyHistoryRecords(body.data);
    if (nested.length > 0 || Array.isArray((body.data as AnomalyHistoryView).items)) return nested;
  }
  return body.items ?? [];
}

export function anomalyHistoryTotal(history: unknown, recordsLength: number): number {
  if (!history || typeof history !== 'object' || Array.isArray(history)) return recordsLength;
  const total = (history as AnomalyHistoryView).total;
  return typeof total === 'number' ? total : recordsLength;
}

export function anomalyPlotLabel(point: AnomalyPlotPoint): string {
  if (point.label) return point.label;
  const raw = point.name || point.feature_name || 'Unknown';
  return raw
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

const GAUGE_COLORS = ['#F46036', '#1B998B', '#113E55', '#D97706'];

function formatFactorTitle(factor: AnomalyFactor, fallback: string): string {
  const raw = factor.name || factor.feature_name || fallback;
  return factor.label || anomalyPlotLabel({ feature_name: raw });
}

/** Case gauges. Weight falls back to percentage and always prints zero decimal places. */
export function buildCaseGauges(
  factors: AnomalyFactor[] | undefined,
  records: number,
  days: number
): GaugeData[] {
  if (!factors?.length) return [];
  return factors.map((factor, index) => {
    const percentage = factor.percentage || 0;
    const themeColor = GAUGE_COLORS[index % GAUGE_COLORS.length];
    const weight = factor.weight !== undefined ? factor.weight : factor.percentage;
    const formattedWeight =
      weight != null ? `${Number(weight).toFixed(weight === 0 ? 0 : 0)}%` : '-';
    return {
      title: formatFactorTitle(factor, 'Unknown Factor'),
      description: factor.description || '',
      percentage,
      weightLabel: formattedWeight,
      color: themeColor,
      arcColor: themeColor,
      records,
      days,
      items: (factor.sub_factors || []).map((sf) => ({
        title: formatFactorTitle(sf, 'Sub-factor'),
        description: sf.description || '',
        percentage: sf.percentage || 0,
        value:
          sf.weight != null
            ? sf.weight
            : sf.percentage != null
              ? `${Math.round(sf.percentage)}%`
              : '-',
      })),
    };
  });
}

/** Estate overview gauges. Weight is printed with two decimal places and has no percentage fallback. */
export function buildOverviewGauges(
  overview: AnomalyOverviewView | undefined,
  records: number,
  days: number
): GaugeData[] {
  const factors =
    overview?.anomaly_overview?.contributing_factors ||
    overview?.anomaly_overview?.top_contributing_factors;
  if (!factors?.length) return [];
  return factors.map((factor, index) => {
    const percentage = factor.percentage || 0;
    const themeColor = GAUGE_COLORS[index % GAUGE_COLORS.length];
    const weight = factor.weight;
    const formattedWeight =
      weight != null ? `${Number(weight).toFixed(weight === 0 ? 0 : 2)}%` : '-';
    return {
      title: formatFactorTitle(factor, 'Unknown Factor'),
      description: factor.description || '',
      percentage,
      weightLabel: formattedWeight,
      color: themeColor,
      arcColor: themeColor,
      records,
      days,
      items: (factor.sub_factors || []).map((sf) => ({
        title: formatFactorTitle(sf, 'Sub-factor'),
        description: sf.description || '',
        percentage: sf.percentage || 0,
        value: sf.weight != null ? sf.weight : '-',
      })),
    };
  });
}

export function normalizeAnomalyPredictions(data: unknown): {
  predictionsArray: AnomalyPredictionRow[];
  totalPredictionsCount: number;
} {
  const record = data && typeof data === 'object' ? (data as { data?: unknown }) : undefined;
  const actual = record?.data || data;
  const rawItems = Array.isArray(actual)
    ? actual
    : (((actual as { items?: unknown; predictions?: unknown; results?: unknown } | null)?.items ||
        (actual as { predictions?: unknown }).predictions ||
        (actual as { results?: unknown }).results ||
        []) as unknown[]);
  const items = (Array.isArray(rawItems) ? rawItems : []).map(normalizeAnomalyPredictionRow);
  const body =
    actual && typeof actual === 'object' && !Array.isArray(actual)
      ? (actual as { total?: unknown; count?: unknown })
      : undefined;
  const total =
    typeof body?.total === 'number'
      ? body.total
      : typeof body?.count === 'number'
        ? body.count
        : items.length;
  return { predictionsArray: items, totalPredictionsCount: total };
}
