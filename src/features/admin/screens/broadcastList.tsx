import { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { EmptyListMessage, LIST_EMPTY_TOP } from '@/src/shared/components/lists/ListStates';
import { sharedStyles } from '@/src/shared/theme/styles';
import { BroadcastCard } from '@/src/features/admin/components/BroadcastCard';
import TagFilterSheet, { type TagSection } from '@/src/features/admin/components/TagFilterSheet';
import { useBroadcastList } from '@/src/features/admin/hooks/useBroadcastList';
import {
  DEFAULT_BROADCAST_FILTERS,
  PRIORITY_FILTER_OPTIONS,
  ROLE_FILTER_OPTIONS,
  filterBroadcasts,
  sortBroadcastsByDate,
  type BroadcastListFilters,
  type RoleFilter,
} from '@/src/features/admin/utils/broadcastList';
import type { BroadcastPriority } from '@/src/features/notifications/types/broadcast';

/** Quick-filter chips shown under the search box. */
const PRIORITY_CHIPS: { label: string; value: BroadcastPriority }[] = [
  { label: 'High Priority', value: 'HIGH' },
  { label: 'Medium Priority', value: 'MEDIUM' },
  { label: 'Low Priority', value: 'LOW' },
];

export default function BroadcastListScreen() {
  const { items, loading, refreshing, errorMessage, refresh } = useBroadcastList();
  const [filters, setFilters] = useState<BroadcastListFilters>(DEFAULT_BROADCAST_FILTERS);
  const [filterOpen, setFilterOpen] = useState(false);

  const visible = useMemo(
    () => sortBroadcastsByDate(filterBroadcasts(items, filters), 'desc'),
    [items, filters]
  );

  const togglePriority = (value: BroadcastPriority) => {
    setFilters((current) => ({
      ...current,
      priorities: current.priorities.includes(value)
        ? current.priorities.filter((priority) => priority !== value)
        : [...current.priorities, value],
    }));
  };

  const filterSections: TagSection[] = [
    {
      title: 'Priority Level',
      options: PRIORITY_FILTER_OPTIONS,
      selected: filters.priorities,
      onSelect: (value) => togglePriority(value as BroadcastPriority),
    },
    {
      title: 'User Role',
      options: ROLE_FILTER_OPTIONS,
      selected: [filters.role],
      onSelect: (value) => setFilters((current) => ({ ...current, role: value as RoleFilter })),
    },
  ];

  return (
    <SafeAreaView style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]}>
      <Stack.Screen options={{ headerShown: false }} />

      <Back type="short-arrow" showText={false} showBorder />

      <View className="flex-row items-center justify-between px-[21px] mt-3">
        <Text className="font-ubuntu-semibold text-primary" style={{ fontSize: 22 }}>
          Broadcast List
        </Text>
        <Pressable
          onPress={() => router.push('/admin/broadcast')}
          accessibilityRole="button"
          accessibilityLabel="New broadcast"
          className="bg-[#EFF1F1] rounded-full size-[30px] items-center justify-center"
        >
          <Ionicons name="add" size={20} color="#113E55" />
        </Pressable>
      </View>

      <View className="flex-row items-center gap-2 bg-[#EFF1F1] rounded-[16px] h-9 px-4 mx-[21px] mt-4">
        <Ionicons name="search-outline" size={16} color="#9B9797" />
        <TextInput
          value={filters.query}
          onChangeText={(query) => setFilters((current) => ({ ...current, query }))}
          placeholder="Search Inbox"
          placeholderTextColor="#9B9797"
          accessibilityLabel="Search broadcasts"
          className="flex-1 font-inter-light text-sm text-primary p-0"
        />
      </View>

      <View className="flex-row items-center gap-3 mt-4 pl-[21px]">
        <Pressable
          onPress={() => setFilterOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open filters"
          className="flex-row items-center gap-1 h-[26px] px-3 rounded-[8px]"
        >
          <Ionicons name="options-outline" size={16} color="#113E55" />
          <Ionicons name="caret-down" size={10} color="#113E55" />
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2 pr-[21px]">
            {PRIORITY_CHIPS.map((chip) => {
              const active = filters.priorities.includes(chip.value);
              return (
                <Pressable
                  key={chip.value}
                  onPress={() => togglePriority(chip.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  className={`rounded-[16px] px-3 py-2 ${active ? 'bg-[#CEE5ED]' : 'bg-[#EFF1F1]'}`}
                >
                  <Text
                    className={`font-inter-medium text-[9px] ${
                      active ? 'text-black' : 'text-[#878686]'
                    }`}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>

      {!!errorMessage && (
        <Text className="text-danger font-inter-regular text-xs mx-[21px] mt-4">
          {errorMessage}
        </Text>
      )}

      {loading ? (
        <View className="items-center py-14">
          <CircleLoader size={32} />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          className="mt-5"
          contentContainerStyle={{ paddingHorizontal: 21, gap: 12, paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#113E55" />
          }
          ListEmptyComponent={
            <View style={{ paddingTop: LIST_EMPTY_TOP }}>
              <EmptyListMessage className="text-[#878686]">
                No broadcasts match these filters.
              </EmptyListMessage>
            </View>
          }
          renderItem={({ item }) => (
            <BroadcastCard
              item={item}
              onOpen={(id) => router.push(`/admin/broadcast-list/${id}`)}
            />
          )}
        />
      )}

      <TagFilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        sections={filterSections}
      />
    </SafeAreaView>
  );
}
