import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import { IncidentSortIcon } from '@/src/assets/svgs';
import { sharedStyles } from '@/src/shared/theme/styles';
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
  const { viewers } = useBroadcastViewers(broadcastId);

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

      <View className="flex-row items-center justify-between mt-3 mb-6">
        <Text className="font-ubuntu-semibold text-primary" style={{ fontSize: 22 }}>
          Viewers
        </Text>
        <Pressable
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Sort and filter viewers"
        >
          <IncidentSortIcon size={30} />
        </Pressable>
      </View>

      {visible.length === 0 ? (
        <Text className="text-[#878686] font-inter-light text-sm text-center mt-10">
          No one has viewed this broadcast yet.
        </Text>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false}>
          <View className="flex-row flex-wrap gap-3">
            {visible.map((viewer) => (
              <ViewerCard key={viewer.id} viewer={viewer} />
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

function ViewerCard({ viewer }: { viewer: BroadcastViewer }) {
  return (
    <View className="flex-row items-center justify-between bg-white rounded-[8px] p-2 h-10 w-[160px]">
      <View className="flex-1">
        <Text className="text-[#113E55] font-inter-regular text-[11.2px]" numberOfLines={1}>
          {viewer.name}
        </Text>
        <Text className="text-[#113E55] font-inter-medium text-[9px]">
          {VIEWER_ROLE_LABEL[viewer.role]}
        </Text>
      </View>

      {viewer.is_creator ? (
        <View className="bg-[#FFF8F5] h-[22px] px-1 rounded-[8px] items-center justify-center">
          <Text className="text-[#F46036] font-inter-medium text-[9px]">Creator</Text>
        </View>
      ) : (
        <Ionicons name="chevron-forward" size={14} color="#113E55" />
      )}
    </View>
  );
}
