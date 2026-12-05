import { memo, useSyncExternalStore } from 'react';
import { Pressable, Text, View } from 'react-native';
import SwipeableRow from '@/src/features/notifications/components/SwipeableRow';
import ActivityIcon from '@/src/features/notifications/components/ActivityIcon';
import PriorityBadge from '@/src/features/notifications/components/PriorityBadge';
import {
  isAlertNotification,
  priorityStyle,
  relativeTime,
} from '@/src/features/notifications/utils/broadcastStyle';
import { displayActivityTitle } from '@/src/features/notifications/utils/activityDisplay';
import {
  getActivityGuestKindCacheVersion,
  subscribeActivityGuestKindCache,
} from '@/src/features/notifications/utils/activityGuestKindCache';
import type { BroadcastItem } from '@/src/features/notifications/types/broadcast';
import type { NotificationItem } from '@/src/features/notifications/types/notification';

export const BroadcastRow = memo(function BroadcastRow({
  item,
  onOpen,
  onRemove,
}: {
  item: BroadcastItem;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  const style = priorityStyle(item.priority);

  return (
    <SwipeableRow
      onSwipeLeft={() => onRemove(item.id)}
      onSwipeRight={() => onOpen(item.id)}
      leftActionLabel="Open"
      rightActionLabel="Delete"
    >
      <Pressable
        onPress={() => onOpen(item.id)}
        className="flex-row items-center rounded-[8px] border-[0.5px] px-4 py-3"
        style={{ backgroundColor: style.background, borderColor: style.border }}
      >
        <PriorityBadge priority={item.priority} />

        <View className="flex-1 px-3">
          <Text
            className="text-[#0A1F29] text-sm"
            style={{ fontFamily: item.is_read ? 'Inter_18pt-Light' : 'Inter_18pt-SemiBold' }}
            numberOfLines={1}
          >
            {item.title}
          </Text>
          <Text className="text-[#878686] font-inter-regular text-[11px] mt-0.5" numberOfLines={1}>
            {item.message}
          </Text>
        </View>

        <Text className="text-[#878686] font-inter-regular text-[11px]">
          {relativeTime(item.created_at)}
        </Text>
      </Pressable>
    </SwipeableRow>
  );
});

export const ActivityRow = memo(function ActivityRow({
  item,
  onOpen,
  onRemove,
}: {
  item: NotificationItem;
  onOpen: (item: NotificationItem) => void;
  onRemove: (id: string) => void;
}) {
  const alert = isAlertNotification(item.type);
  // Re-render when the guest-book cache learns this visitor is a subordinate.
  useSyncExternalStore(subscribeActivityGuestKindCache, getActivityGuestKindCacheVersion);

  return (
    <SwipeableRow
      onSwipeLeft={() => onRemove(item.id)}
      onSwipeRight={() => onOpen(item)}
      leftActionLabel="Open"
      rightActionLabel="Delete"
    >
      <Pressable
        onPress={() => onOpen(item)}
        className="flex-row items-center rounded-[8px] px-4 py-4"
        style={{
          backgroundColor: alert ? '#FFF8F5' : '#FFFFFF',
          borderWidth: alert ? 1 : 0,
          borderColor: '#E30404',
        }}
      >
        <ActivityIcon type={item.type} metadata={item.metadata} />

        <View className="flex-1 px-3">
          <Text
            className="text-[#0A1F29] text-sm"
            style={{ fontFamily: item.is_read ? 'Inter_18pt-Light' : 'Inter_18pt-SemiBold' }}
            numberOfLines={1}
          >
            {displayActivityTitle(item)}
          </Text>
        </View>

        <Text className="text-[#878686] font-inter-regular text-[11px]">
          {relativeTime(item.created_at)}
        </Text>
      </Pressable>
    </SwipeableRow>
  );
});
