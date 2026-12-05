import {
  type IncidentApiCategory,
  resolveApiCategory,
} from '@/src/features/ai/components/incidents/categoryIcons';
import { metadataId } from '@/src/features/notifications/utils/notificationDetail';

/** Sent to admins when a resident files an incident report; metadata carries `incident_id`. */
export const INCIDENT_FILED_NOTIFICATION_TYPE = 'INCIDENT_REPORT_FILED';

const MISSING_VALUES = new Set(['', 'none', 'null', 'undefined']);

/**
 * Category slugs from a metadata value. In-app metadata can hold a real array; push data is
 * stringified server-side, so the same list can arrive as `"['theft', 'security']"` (Python repr),
 * `'["theft"]'` (JSON) or a bare `"theft"`.
 */
function categoryList(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.filter((v): v is string => typeof v === 'string' && v.trim() !== '');
  }
  if (typeof raw !== 'string') return [];
  return raw
    .trim()
    .replace(/^\[|\]$/g, '')
    .split(',')
    .map((part) => part.trim().replace(/^['"]|['"]$/g, ''))
    .filter((part) => !MISSING_VALUES.has(part.trim().toLowerCase()));
}

/**
 * The icon category an incident activity's own metadata names, or null when it names none (the
 * backend currently sends only `incident_id`, `title` and `estate_name`, so callers fall back to
 * fetching the report). Mirrors `incidentReportIconCategory`: first category, custom-only → other.
 */
export function incidentCategoryFromMetadata(
  metadata: Record<string, unknown> | null | undefined
): IncidentApiCategory | null {
  const first = categoryList(metadata?.category)[0];
  if (first) return resolveApiCategory(first);
  return metadataId(metadata, 'custom_category') ? 'other' : null;
}
