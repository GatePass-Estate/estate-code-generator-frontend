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

export type AnomalyFilterSeverity = 'Low' | 'Medium' | 'High';
export type AnomalyFilterGender = 'Female' | 'Male' | 'Prefer not to say';
export type AnomalyFilterUserType = 'Guest' | 'Resident' | 'Subordinate';

export const ANOMALY_FILTER_SEVERITIES: readonly AnomalyFilterSeverity[] = [
  'Low',
  'Medium',
  'High',
];
export const ANOMALY_FILTER_GENDERS: readonly AnomalyFilterGender[] = [
  'Female',
  'Male',
  'Prefer not to say',
];
export const ANOMALY_FILTER_USER_TYPES: readonly AnomalyFilterUserType[] = [
  'Guest',
  'Resident',
  'Subordinate',
];

/** Map anomaly filter UI labels to the backend query enum values. */
export function mapAnomalyFilterParams({
  severity,
  gender,
  userType,
}: {
  severity: readonly AnomalyFilterSeverity[];
  gender: readonly AnomalyFilterGender[];
  userType: readonly AnomalyFilterUserType[];
}): {
  severity?: ('low' | 'medium' | 'high')[];
  gender?: string[];
  user_type?: ('guest' | 'resident' | 'subordinate')[];
} {
  return {
    severity:
      severity.length > 0
        ? severity.map((s) => s.toLowerCase() as 'low' | 'medium' | 'high')
        : undefined,
    gender:
      gender.length > 0
        ? gender.map((g) => (g === 'Prefer not to say' ? 'prefer_not_to_say' : g.toLowerCase()))
        : undefined,
    user_type:
      userType.length > 0
        ? userType.map((u) => u.toLowerCase() as 'guest' | 'resident' | 'subordinate')
        : undefined,
  };
}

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
  visitor_fullname?: string | null;
  guest_name?: string | null;
  full_name?: string | null;
  isSubordinate?: boolean;
  subordinate?: boolean;
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/** Person name for USER OVERVIEW — trusts API `display_name` (and common aliases). */
export function anomalyPredictionDisplayName(
  row: AnomalyPredictionRow | Record<string, unknown> | null | undefined
): string {
  if (!row) return 'Unknown User';
  const record = row as Record<string, unknown>;
  for (const key of [
    'display_name',
    'name',
    'visitor_fullname',
    'guest_name',
    'full_name',
  ] as const) {
    const value = String(record[key] ?? '').trim();
    if (value) return value;
  }
  return 'Unknown User';
}

/**
 * Subordinate only from API `user_type` / `is_subordinate` (and nested equivalents).
 * Do not infer from display_name or guest-list name matching — backend owns the type.
 */
export function readAnomalySubordinateFlag(
  row: Record<string, unknown> | AnomalyPredictionRow | null | undefined
): boolean {
  if (!row) return false;
  const record = row as Record<string, unknown>;
  const userType = String(record.user_type || record.role || '')
    .trim()
    .toLowerCase();
  if (userType === 'subordinate') return true;
  if (coerceSubordinateFlag(record.is_subordinate ?? record.isSubordinate ?? record.subordinate)) {
    return true;
  }
  for (const key of ['guest', 'visitor', 'user', 'demographic', 'data'] as const) {
    const nested = asRecord(record[key]);
    if (!nested) continue;
    const nestedType = String(nested.user_type || nested.role || '')
      .trim()
      .toLowerCase();
    if (nestedType === 'subordinate') return true;
    if (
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

/** Kept for call-site compatibility; predictions follow the API type only (no name enrichment). */
export function enrichAnomalyPredictionsWithSubordinateNames(
  rows: AnomalyPredictionRow[],
  _subordinateNames?: Set<string> | Iterable<string>,
  _options?: { syncVisitorMembership?: boolean }
): AnomalyPredictionRow[] {
  return rows.map(normalizeAnomalyPredictionRow);
}

/** Display label from API user_type / is_subordinate only. */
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
