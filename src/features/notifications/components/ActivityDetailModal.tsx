import { useMemo, useRef } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import ActivityIcon from '@/src/features/notifications/components/ActivityIcon';
import { activityTarget } from '@/src/features/notifications/utils/activityTarget';
import {
  displayActivityTitle,
  GUEST_HISTORY_CTA,
  isSubordinateCodeUsedActivity,
  PENDING_HISTORY_CTA,
  SUBORDINATE_HISTORY_CTA,
  visitorMetadataLabel,
} from '@/src/features/notifications/utils/activityDisplay';
import {
  cachedActivityGuestKind,
  seedActivityGuestKinds,
} from '@/src/features/notifications/utils/activityGuestKindCache';
import {
  formatFullTimestamp,
  metadataId,
  metadataRows,
} from '@/src/features/notifications/utils/notificationDetail';
import { useMyGuests } from '@/src/features/visitors/hooks/guests';
import {
  isSubordinateGuest,
  listRememberedGuests,
  listRememberedSubordinates,
} from '@/src/features/visitors/utils/guestFlags';
import { normalizePersonName } from '@/src/features/history/utils/visitorLogKind';
import type { NotificationItem } from '@/src/features/notifications/types/notification';
import { useUserStore } from '@/src/store/userStore';

/**
 * Detail view for a single activity item.
 *
 * The list row only shows a title, so this surfaces the full body, the exact
 * timestamp, and whatever metadata the backend attached (device and IP for a
 * login alert, for example). Types that carry no metadata simply show the body.
 */
export default function ActivityDetailModal({
  activity,
  onClose,
}: {
  activity: NotificationItem | null;
  onClose: () => void;
}) {
  const role = useUserStore((state) => state.role);
  const isGuestCodeUsed = activity?.type === 'GUEST_CODE_USED';
  const visitorName = isGuestCodeUsed ? (metadataId(activity?.metadata, 'visitor_name') ?? '') : '';
  const lookupEnabled = Boolean(isGuestCodeUsed && visitorName);

  // Targeted guest-book lookup by name (avoids paging the whole book for one person).
  const lookup = useMyGuests(1, 10, {
    enabled: lookupEnabled,
    refetchInterval: false,
    filters: lookupEnabled ? { guest_name: visitorName } : undefined,
  });
  const lookupPending = lookupEnabled && (lookup.isLoading || lookup.isFetching);
  const lookupItems = useMemo(() => lookup.data?.items ?? [], [lookup.data?.items]);

  // Seed during render so title / CTA match before paint (no guest→subordinate flicker).
  const seededLookup = useRef<string>('');
  if (lookupItems.length) {
    const key = lookupItems.map((guest) => guest.id).join(',');
    if (key !== seededLookup.current) {
      seededLookup.current = key;
      seedActivityGuestKinds(lookupItems);
    }
  }

  const bookKind = useMemo<'guest' | 'subordinate' | null>(() => {
    if (!visitorName) return null;

    const needle = normalizePersonName(visitorName);
    if (!needle) return null;

    // Prefer the live lookup / remembered book over a possibly stale cache entry.
    const remembered = [...listRememberedSubordinates(), ...listRememberedGuests()];
    for (const guest of [...lookupItems, ...remembered]) {
      if (!guest?.id || guest.is_deleted) continue;
      if (normalizePersonName(guest.guest_name) !== needle) continue;
      return isSubordinateGuest(guest) ? 'subordinate' : 'guest';
    }

    const cached = cachedActivityGuestKind(visitorName);
    if (cached) return cached;

    return null;
  }, [lookupItems, visitorName]);

  if (!activity) return null;

  const knownFromActivity = bookKind !== 'guest' && isSubordinateCodeUsedActivity(activity);
  const isSubordinate = bookKind === 'subordinate' || knownFromActivity;
  const kindPending = isGuestCodeUsed && bookKind === null && lookupPending && !isSubordinate;

  const rows = metadataRows(activity.metadata, {
    visitorLabel: isGuestCodeUsed ? visitorMetadataLabel(isSubordinate) : undefined,
  });
  const target = activityTarget(activity.type, activity.metadata, role, {
    title: activity.title,
    body: activity.body,
  });

  // Never flash "View guest history" while the guest book is still resolving a subordinate.
  const targetLabel = isSubordinate
    ? SUBORDINATE_HISTORY_CTA
    : bookKind === 'guest'
      ? GUEST_HISTORY_CTA
      : kindPending
        ? PENDING_HISTORY_CTA
        : (target?.label ?? PENDING_HISTORY_CTA);

  const openTarget = () => {
    if (!target) return;
    onClose();
    router.push(target.href);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable className="flex-1 bg-black/50 items-center justify-center px-5" onPress={onClose}>
        {/* Swallow taps inside the card so only the backdrop closes it. */}
        <Pressable className="w-full rounded-[24px] bg-white px-5 py-6" onPress={() => {}}>
          <View className="flex-row items-center gap-3">
            <ActivityIcon type={activity.type} size={22} metadata={activity.metadata} />
            <Text className="flex-1 text-[#0A1F29] font-ubuntu-semibold text-lg">
              {displayActivityTitle(activity, { isSubordinate })}
            </Text>
          </View>

          <Text className="text-[#878686] font-inter-regular text-[11px] mt-2">
            {formatFullTimestamp(activity.created_at)}
          </Text>

          <ScrollView style={{ maxHeight: 260 }} showsVerticalScrollIndicator={false}>
            <Text className="text-[#0A1F29] font-inter-light text-sm leading-6 mt-4">
              {activity.body}
            </Text>

            {rows.length > 0 && (
              <View className="mt-5 rounded-[8px] bg-[#F6F7F7] px-4 py-3">
                {rows.map((row) => (
                  <View key={row.label} className="flex-row justify-between py-1.5">
                    <Text className="text-[#878686] font-inter-regular text-[11px]">
                      {row.label}
                    </Text>
                    <Text
                      className="text-[#0A1F29] font-inter-regular text-[11px] flex-1 text-right ml-4"
                      numberOfLines={2}
                    >
                      {row.value}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>

          {target ? (
            <>
              <Pressable
                onPress={openTarget}
                className="bg-primary rounded-full h-11 items-center justify-center mt-6"
              >
                <Text className="text-[#F6F7F7] font-ubuntu-semibold text-sm">{targetLabel}</Text>
              </Pressable>
              <Pressable
                onPress={onClose}
                className="rounded-full h-11 items-center justify-center mt-2"
              >
                <Text className="text-primary font-ubuntu-semibold text-sm">Close</Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={onClose}
              className="bg-primary rounded-full h-11 items-center justify-center mt-6"
            >
              <Text className="text-[#F6F7F7] font-ubuntu-semibold text-sm">Close</Text>
            </Pressable>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
