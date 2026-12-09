import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { sharedStyles } from '@/src/shared/theme/styles';
import { ViewersSortIcon } from '@/src/assets/svgs/ViewersSortIcon';
import { ViewerCaretIcon } from '@/src/assets/svgs/ViewerCaretIcon';
import TagFilterSheet, { type TagSection } from '@/src/features/admin/components/TagFilterSheet';
import { useBroadcastViewers } from '@/src/features/admin/hooks/useBroadcastViewers';
import {
  ROLE_FILTER_OPTIONS,
  VIEWER_ROLE_LABEL,
  arrangeViewers,
  type BroadcastViewer,
  type RoleFilter,
  type SortOrder,
} from '@/src/features/admin/utils/broadcastList';

const SORT_OPTIONS = [
  { label: 'Ascending Order', value: 'asc' },
  { label: 'Descending Order', value: 'desc' },
];

export default function BroadcastViewersScreen() {
  const { broadcastId } = useLocalSearchParams<{ broadcastId?: string }>();
  const { viewers, loading, errorMessage } = useBroadcastViewers(broadcastId);

  const [order, setOrder] = useState<SortOrder>('desc');
  const [role, setRole] = useState<RoleFilter>('all');
  const [sheetOpen, setSheetOpen] = useState(false);

  const visible = useMemo(() => arrangeViewers(viewers, role, order), [viewers, role, order]);

  const sheetSections: TagSection[] = [
    {
      title: 'Sort by',
      options: SORT_OPTIONS,
      selected: [order],
      onSelect: (value) => setOrder(value as SortOrder),
    },
    {
      title: 'User Role',
      options: ROLE_FILTER_OPTIONS,
      selected: [role],
      onSelect: (value) => setRole(value as RoleFilter),
    },
  ];

  return (
    <SafeAreaView
      style={[sharedStyles.container, sharedStyles.modalContainer, { backgroundColor: '#F6F7F7' }]}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <Back type="short-arrow" showText={false} showBorder />

      <View className="flex-row items-center justify-between mt-[19px]">
        <Text className="font-ubuntu-semibold text-primary" style={{ fontSize: 22 }}>
          Viewers
        </Text>
        <Pressable
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Sort and filter viewers"
          className="bg-[#EFF1F1] rounded-full size-[30px] items-center justify-center"
        >
          <ViewersSortIcon />
        </Pressable>
      </View>

      {loading ? (
        <View className="items-center py-14">
          <CircleLoader size={32} />
        </View>
      ) : errorMessage ? (
        <Text className="text-danger font-inter-regular text-sm text-center mt-10">
          {errorMessage}
        </Text>
      ) : visible.length === 0 ? (
        <Text className="text-[#878686] font-inter-light text-sm text-center mt-10">
          No one has viewed this broadcast yet.
        </Text>
      ) : (
        <ScrollView className="mt-[18px]" showsVerticalScrollIndicator={false}>
          <View className="gap-2">
            {pairViewers(visible).map((pair) => (
              <View key={pair[0].id} className="flex-row gap-[13px]">
                {pair.map((viewer) => (
                  <ViewerCard key={viewer.id} viewer={viewer} />
                ))}
                {pair.length === 1 && <View className="flex-1" />}
              </View>
            ))}
          </View>
        </ScrollView>
      )}

      <TagFilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        sections={sheetSections}
      />
    </SafeAreaView>
  );
}

/** Splits viewers into rows of two, so each row shows two cards side by side. */
function pairViewers(viewers: BroadcastViewer[]): BroadcastViewer[][] {
  const rows: BroadcastViewer[][] = [];
  for (let i = 0; i < viewers.length; i += 2) {
    rows.push(viewers.slice(i, i + 2));
  }
  return rows;
}

function ViewerCard({ viewer }: { viewer: BroadcastViewer }) {
  return (
    <View className="flex-1 flex-row items-center justify-between bg-white rounded-[8px] p-2 h-11">
      <View className="flex-1">
        <Text
          className="text-[#113E55] font-inter-regular text-[11.2px] leading-[14px]"
          numberOfLines={1}
        >
          {viewer.name}
        </Text>
        <Text className="text-[#113E55] font-inter-medium text-[8.96px] leading-[11px]">
          {VIEWER_ROLE_LABEL[viewer.role]}
        </Text>
      </View>

      {viewer.is_creator ? (
        <View className="bg-[#FFF8F5] px-[11px] py-1.5 rounded-[8px] items-center justify-center">
          <Text className="text-[#F46036] font-inter-medium text-[8.96px]">Creator</Text>
        </View>
      ) : (
        <ViewerCaretIcon />
      )}
    </View>
  );
}
