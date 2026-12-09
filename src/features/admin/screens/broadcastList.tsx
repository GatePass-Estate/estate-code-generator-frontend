import { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { EmptyListMessage, LIST_EMPTY_TOP } from '@/src/shared/components/lists/ListStates';
import { sharedStyles } from '@/src/shared/theme/styles';
import images from '@/src/shared/constants/images';
import { DropdownCaretIcon, FilterTagIcon } from '@/src/assets/svgs/FilterIcons';
import { AddBroadcastFab } from '@/src/assets/svgs/AddBroadcastFab';
import { SearchIcon } from '@/src/assets/svgs/SearchIcon';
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
  const { items, loading, loadingMore, refreshing, errorMessage, refresh, loadMore } =
    useBroadcastList();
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
    <SafeAreaView
      style={[sharedStyles.container, sharedStyles.modalContainer, { backgroundColor: '#F6F7F7' }]}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <Back type="short-arrow" showText={false} showBorder />

      <Text className="font-ubuntu-semibold text-primary mt-[21px]" style={{ fontSize: 22 }}>
        Broadcast List
      </Text>

      <View
        className="flex-row items-center gap-2 bg-[#EFF1F1] h-9 px-4 mt-4"
        style={{ borderRadius: 16, overflow: 'hidden' }}
      >
        <SearchIcon />
        <TextInput
          value={filters.query}
          onChangeText={(query) => setFilters((current) => ({ ...current, query }))}
          placeholder="Search List"
          placeholderTextColor="#9B9797"
          accessibilityLabel="Search broadcasts"
          className="flex-1 font-inter-light text-sm text-primary p-0"
        />
      </View>

      <View className="flex-row items-center gap-[5px] mt-[7px]">
        <Pressable
          onPress={() => setFilterOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Open filters"
          className="flex-row items-center h-[26px] px-3"
        >
          <FilterTagIcon />
          <DropdownCaretIcon />
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-[5px]">
            {PRIORITY_CHIPS.map((chip) => {
              const active = filters.priorities.includes(chip.value);
              return (
                <Pressable
                  key={chip.value}
                  onPress={() => togglePriority(chip.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  className={`rounded-[16px] px-3 h-[35px] items-center justify-center ${active ? 'bg-[#CEE5ED]' : 'bg-[#EFF1F1]'}`}
                >
                  <Text
                    className={`font-inter-medium text-[8.96px] ${
                      active ? 'text-[#113E55]' : 'text-[#878686]'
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
        <Text className="text-danger font-inter-regular text-xs mt-4">{errorMessage}</Text>
      )}

      {loading ? (
        <View className="items-center py-14">
          <CircleLoader size={32} />
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={(item) => item.id}
          className="pt-6"
          contentContainerStyle={{ gap: 16, paddingBottom: 160 }}
          showsVerticalScrollIndicator={false}
          onEndReached={() => void loadMore()}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loadingMore ? (
              <View className="items-center py-4">
                <CircleLoader size={24} />
              </View>
            ) : null
          }
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor="#113E55" />
          }
          ListEmptyComponent={
            errorMessage ? null : (
              <View className="items-center" style={{ paddingTop: LIST_EMPTY_TOP }}>
                <Image
                  source={images.ghostImg}
                  style={{ width: 201, height: 221, opacity: 0.5, resizeMode: 'contain' }}
                />
                <EmptyListMessage className="mt-4 text-[#878686]">
                  No broadcast match
                </EmptyListMessage>
              </View>
            )
          }
          renderItem={({ item }) => (
            <BroadcastCard
              item={item}
              onOpen={(id) => router.push(`/admin/broadcast-list/${id}`)}
            />
          )}
        />
      )}

      <Pressable
        onPress={() => router.push('/admin/broadcast')}
        accessibilityRole="button"
        accessibilityLabel="New broadcast"
        style={{ position: 'absolute', right: 17, bottom: 68 }}
      >
        <AddBroadcastFab />
      </Pressable>

      <TagFilterSheet
        visible={filterOpen}
        onClose={() => setFilterOpen(false)}
        sections={filterSections}
      />
    </SafeAreaView>
  );
}
