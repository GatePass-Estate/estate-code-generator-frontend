import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import PriorityBadge from '@/src/features/notifications/components/PriorityBadge';
import RoleIcon from '@/src/shared/components/RoleIcon';
import { ResidentHouseIcon, SecurityShieldIcon, ViewsEyeIcon } from '@/src/assets/svgs';
import type {
  BroadcastItem,
  BroadcastPriority,
} from '@/src/features/notifications/types/broadcast';
import {
  formatCardDate,
  reachesAdmins,
  reachesResidents,
  reachesSecurity,
} from '@/src/features/admin/utils/broadcastList';

/** Card tint per priority, from the Broadcast List design. */
const CARD_BACKGROUND: Record<BroadcastPriority, string> = {
  LOW: '#FFFFFF',
  MEDIUM: '#FBFBEE',
  HIGH: '#FFF8F5',
};

/**
 * Structure from Figma node 10071:11087 (334 wide):
 * - header row (items start): badge | title + preview column | views
 * - footer row (258, indented 44px): date, then audience icons
 */
export const BroadcastCard = memo(function BroadcastCard({
  item,
  onOpen,
}: {
  item: BroadcastItem;
  onOpen: (id: string) => void;
}) {
  const hasViews = typeof item.read_count === 'number';

  return (
    <Pressable
      onPress={() => onOpen(item.id)}
      accessibilityRole="button"
      className="rounded-[8px] p-4 gap-4"
      style={{ backgroundColor: CARD_BACKGROUND[item.priority] ?? '#FFFFFF' }}
    >
      <View className="flex-row items-start justify-between">
        <View className="mt-px mr-[13px]">
          <PriorityBadge priority={item.priority} />
        </View>

        <View className="flex-1 flex-col justify-between">
          <View className="flex-row items-start justify-between pb-4">
            <View className="flex-1 flex-col gap-0.5">
              <Text className="text-[#0A1F29] font-inter-light text-sm" numberOfLines={1}>
                {item.title}
              </Text>
              <Text className="text-[#878686] font-inter-regular text-[11.2px]" numberOfLines={1}>
                {item.message}
              </Text>
            </View>

            <View className="ml-4 flex-row items-center justify-end gap-1" style={{ width: 30 }}>
              {hasViews && (
                <>
                  <ViewsEyeIcon />
                  <Text className="text-[#878686] font-inter-regular text-[11.2px]">
                    {item.read_count}
                  </Text>
                </>
              )}
            </View>
          </View>
          <View className="flex-row items-center justify-between border-t-[0.5px] border-[#D3D3D3] pt-1">
            <Text className="text-[#878686] font-inter-regular text-[11.2px] leading-[14px]">
              {formatCardDate(item.created_at)}
            </Text>

            <View className="flex-row items-center gap-1">
              {reachesAdmins(item) && (
                <View className="size-[16px] items-center justify-center">
                  <RoleIcon role="admin" width={16} height={16} />
                </View>
              )}
              {reachesResidents(item) && (
                <View className="size-[16px] items-center justify-center">
                  <ResidentHouseIcon />
                </View>
              )}
              {reachesSecurity(item) && (
                <View className="size-[16px] items-center justify-center">
                  <SecurityShieldIcon />
                </View>
              )}
            </View>
          </View>
        </View>
      </View>
    </Pressable>
  );
});
