import type { BroadcastViewer } from '@/src/features/admin/utils/broadcastList';
import type {
  BroadcastAudienceRole,
  BroadcastItem,
  BroadcastPriority,
} from '@/src/features/notifications/types/broadcast';

/**
 * While true, the admin broadcast detail and viewers screens show the dummy
 * items and viewers below instead of calling the API. The broadcast list always
 * uses the API. Set to false to stop using dummy data on those screens.
 */
export const USE_DUMMY_BROADCASTS = true;

/** How many dummy broadcasts exist in total; the list pages through them. */
const DUMMY_COUNT = 24;

const BASE = {
  sender_id: 'dummy-sender',
  sender_name: 'Estate Admin',
  estate_id: null,
  category: 'BROADCAST',
  status: true,
  is_read: true,
  read_count: 90,
  updated_at: '2026-10-20T09:00:00Z',
} as const;

const MESSAGE =
  'There will be a reduction in blackouts in the estate this week while maintenance crews work on the main transformer. Power will be restored each evening by 8pm.';

/**
 * The first four mirror the cards in the Broadcast List design (Figma 10071:11083).
 * The rest repeat those four patterns on earlier days, so scrolling has more to load.
 */
const TEMPLATES: { audience: BroadcastAudienceRole[]; priority: BroadcastPriority }[] = [
  { audience: ['resident', 'security'], priority: 'LOW' },
  { audience: ['resident'], priority: 'MEDIUM' },
  { audience: ['security'], priority: 'HIGH' },
  { audience: ['resident', 'security'], priority: 'LOW' },
];

export const DUMMY_BROADCASTS: BroadcastItem[] = Array.from({ length: DUMMY_COUNT }, (_, index) => {
  const template = TEMPLATES[index % TEMPLATES.length];
  // Newest first: index 0 is 20 Oct 2026, each later item is one day earlier.
  const sentOn = new Date(Date.UTC(2026, 9, 20 - index, 9, 0, 0)).toISOString();
  return {
    ...BASE,
    id: `dummy-${index + 1}`,
    title: 'Vandalism on the wall',
    message: MESSAGE,
    audience: [...template.audience],
    priority: template.priority,
    created_at: sentOn,
  };
});

/** Mirrors the viewers in the Viewers design (Figma 10071:11040). */
export const DUMMY_VIEWERS: BroadcastViewer[] = [
  { id: 'viewer-1', name: 'Sarah Hans', role: 'admin', is_creator: true },
  { id: 'viewer-2', name: 'Sarah Hans', role: 'security', is_creator: false },
  { id: 'viewer-3', name: 'Sarah Hans', role: 'security', is_creator: false },
  { id: 'viewer-4', name: 'Sarah Hans', role: 'security', is_creator: false },
];

export function findDummyBroadcast(id: string | undefined): BroadcastItem | undefined {
  if (!USE_DUMMY_BROADCASTS || !id) return undefined;
  return DUMMY_BROADCASTS.find((item) => item.id === id);
}
