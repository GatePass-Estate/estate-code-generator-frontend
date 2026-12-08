import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import PriorityBadge from '@/src/features/notifications/components/PriorityBadge';
import { ShareBarHomeIcon, ShareBarSecurityIcon } from '@/src/assets/svgs';
import type {
  BroadcastItem,
  BroadcastPriority,
} from '@/src/features/notifications/types/broadcast';
import {
  formatCardDate,
  reachesResidents,
  reachesSecurity,
} from '@/src/features/admin/utils/broadcastList';

/** Card tint per priority, from the Broadcast List design. */
const CARD_BACKGROUND: Record<BroadcastPriority, string> = {
  LOW: '#FFFFFF',
  MEDIUM: '#FBFBEE',
  HIGH: '#FFF8F5',
};

export const BroadcastCard = memo(function BroadcastCard({
  item,
  onOpen,
}: {
  item: BroadcastItem;
  onOpen: (id: string) => void;
}) {
  const hasViews = typeof item.views_count === 'number';

  return (
    <Pressable
      onPress={() => onOpen(item.id)}
      accessibilityRole="button"
      className="rounded-[8px] p-4 gap-4"
      style={{ backgroundColor: CARD_BACKGROUND[item.priority] ?? '#FFFFFF' }}
    >
      <View className="flex-row items-start justify-between">
        <View className="flex-row items-center gap-[13px] flex-1 pr-2">
          <PriorityBadge priority={item.priority} />
          <View className="flex-1 gap-0.5">
            <Text className="text-[#0A1F29] font-inter-light text-sm" numberOfLines={1}>
              {item.title}
            </Text>
            <Text className="text-[#878686] font-inter-regular text-[11.2px]" numberOfLines={1}>
              {item.message}
            </Text>
          </View>
        </View>

        {hasViews && (
          <View className="flex-row items-center gap-1">
            <Ionicons name="eye-outline" size={12} color="#878686" />
            <Text className="text-[#878686] font-inter-regular text-[11.2px]">
              {item.views_count}
            </Text>
          </View>
        )}
      </View>

      <View className="flex-row items-center justify-between border-t-[0.5px] border-[#D3D3D3] pt-1">
        <Text className="text-[#878686] font-inter-regular text-[11.2px]">
          {formatCardDate(item.created_at)}
        </Text>

        <View className="flex-row items-center gap-1">
          {reachesSecurity(item) && <ShareBarSecurityIcon width={16} height={16} />}
          {reachesResidents(item) && <ShareBarHomeIcon width={16} height={16} color="#878686" />}
        </View>
      </View>
    </Pressable>
  );
});
