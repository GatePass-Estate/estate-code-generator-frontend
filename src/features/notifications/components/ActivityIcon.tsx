import { ActivityAlertIcon, ActivityInfoIcon } from '@/src/assets/svgs';
import { IncidentCategoryIcon } from '@/src/features/ai/components/incidents/categoryIcons';
import { useManagedIncidentReport } from '@/src/features/ai/hooks/operations';
import { incidentReportIconCategory } from '@/src/features/ai/utils/incidentReportLabel';
import { ADMIN_ROLES } from '@/src/features/auth/utils/roleRoutes';
import { isAlertNotification } from '@/src/features/notifications/utils/broadcastStyle';
import {
  INCIDENT_FILED_NOTIFICATION_TYPE,
  incidentCategoryFromMetadata,
} from '@/src/features/notifications/utils/incidentActivity';
import { metadataId } from '@/src/features/notifications/utils/notificationDetail';
import { useUserStore } from '@/src/store/userStore';

type Metadata = Record<string, unknown> | null | undefined;

const ALERT_RED = '#E30404';
const DEFAULT_SIZE = 16;

/**
 * A filed incident report shows its category's icon. The notification metadata doesn't carry the
 * category, so admins fetch the report (same query as the report detail screen, so it is cached and
 * shared); until that resolves, or when it can't (no id, not an admin, 403/404), the red triangle.
 */
function IncidentActivityIcon({
  metadata,
  size = DEFAULT_SIZE,
}: {
  metadata: Metadata;
  size?: number;
}) {
  const role = useUserStore((state) => state.role);
  const fromMetadata = incidentCategoryFromMetadata(metadata);
  const incidentId = metadataId(metadata, 'incident_id');
  const isAdmin = !!role && (ADMIN_ROLES as readonly string[]).includes(role);
  const reportQuery = useManagedIncidentReport(incidentId, 'all', !fromMetadata && isAdmin);

  const category =
    fromMetadata ?? (reportQuery.data ? incidentReportIconCategory(reportQuery.data) : null);

  if (!category) return <ActivityAlertIcon size={size} />;
  return <IncidentCategoryIcon category={category} color={ALERT_RED} size={size} />;
}

/**
 * Leading icon for an activity item: a red warning triangle for alert types,
 * a navy exclamation circle for everything else (per the Activities design).
 * `INCIDENT_REPORT_FILED` swaps the triangle for the report's category icon (needs `metadata`).
 */
export default function ActivityIcon({
  type,
  size,
  metadata,
}: {
  type?: string | null;
  size?: number;
  metadata?: Metadata;
}) {
  if (type === INCIDENT_FILED_NOTIFICATION_TYPE) {
    return <IncidentActivityIcon metadata={metadata} size={size} />;
  }
  return isAlertNotification(type) ? (
    <ActivityAlertIcon size={size} />
  ) : (
    <ActivityInfoIcon size={size} />
  );
}
