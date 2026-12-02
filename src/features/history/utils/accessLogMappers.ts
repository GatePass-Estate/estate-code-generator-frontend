import { AccessLogEvent, ResidentAccessLog } from '@/src/features/history/types/accessLog';
import {
  CommunityHistoryEntry,
  ResidentCodeHistoryResponse,
  ResidentLogEntry,
  SecurityHistoryEntry,
  VisitorLogEntry,
} from '@/src/features/history/types/accessLogs';
import { compareLogDatesDesc } from '@/src/shared/utils/helpers';

export function mapResidentLogToAccessLog(entry: ResidentLogEntry): ResidentAccessLog {
  return {
    id: entry.id,
    code: entry.hashed_code,
    // On /residentlog/me list items, created_at is the code generation time.
    generatedAt: entry.created_at,
    isActive: !(entry.code_deleted ?? false),
    usageCount: entry.usage_count ?? 0,
    events: [],
  };
}

export function mapResidentCodeHistoryToEvents(
  history: ResidentCodeHistoryResponse
): AccessLogEvent[] {
  const events: { type: AccessLogEvent['type']; timestamp: string }[] = [];

  if (history.code_created_at) {
    events.push({ type: 'generated', timestamp: history.code_created_at });
  }

  history.items.forEach((item) => {
    events.push({ type: 'validated', timestamp: item.access_time });
  });

  if (history.code_deleted && history.code_deleted_at) {
    events.push({ type: 'expired', timestamp: history.code_deleted_at });
  }

  return events
    .sort((a, b) => compareLogDatesDesc(a.timestamp, b.timestamp))
    .map((event, index) => ({
      id: `${event.type}-${index}`,
      type: event.type,
      timestamp: event.timestamp,
    }));
}

export function mapVisitorLogToSecurityEntry(entry: VisitorLogEntry): SecurityHistoryEntry {
  return {
    id: entry.id,
    name: entry.visitor_fullname,
    category: entry.relationship_with_resident ?? 'other',
    hashed_code: entry.hashed_code,
    timestamp: entry.visit_time,
    receiver: 'visitor',
    user_id: entry.user_id,
  };
}

export function mapResidentLogToSecurityEntry(entry: ResidentLogEntry): SecurityHistoryEntry {
  return {
    id: entry.id,
    name: entry.full_name?.trim() || 'Resident',
    category: 'Resident',
    hashed_code: entry.hashed_code,
    timestamp: entry.access_time,
    receiver: 'resident',
    user_id: entry.user_id,
  };
}

const capitalize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : '');

/** Guest row: "<resident visited> • <relationship>". */
export function mapVisitorLogToCommunityEntry(entry: VisitorLogEntry): CommunityHistoryEntry {
  const base = mapVisitorLogToSecurityEntry(entry);
  const host = entry.resident_fullname?.trim();
  return {
    ...base,
    subtitle: [host, capitalize(base.category)].filter(Boolean).join('  •  '),
  };
}

/** Resident row: "Resident • <n> access(es)". */
export function mapResidentLogToCommunityEntry(entry: ResidentLogEntry): CommunityHistoryEntry {
  const base = mapResidentLogToSecurityEntry(entry);
  const uses = entry.usage_count ?? 0;
  return {
    ...base,
    subtitle: `Resident  •  ${uses} ${uses === 1 ? 'access' : 'accesses'}`,
  };
}
