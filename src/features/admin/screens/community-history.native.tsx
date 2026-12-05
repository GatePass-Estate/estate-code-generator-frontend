import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, SectionList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useRouter } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import ScreenLoading from '@/src/shared/components/feedback/ScreenLoading';
import {
  EmptyListMessage,
  ListFooter,
  ListPlaceholder,
} from '@/src/shared/components/lists/ListStates';
import { PAGE_BACK_TO_TITLE_GAP_CLASS } from '@/src/shared/components/layout/ScreenHeader';
import { sharedStyles } from '@/src/shared/theme/styles';
import { cn } from '@/src/shared/utils/cn';
import { compareLogDatesDesc } from '@/src/shared/utils/helpers';
import { formatDateWithOrdinal, parseLogDate } from '@/src/shared/utils/schedule';
import { CircleChevronRightIcon } from '@/src/features/admin/components/adminToolsIcons';
import {
  useEstateResidentLogsInfinite,
  useEstateVisitorLogsInfinite,
} from '@/src/features/history/hooks/accessLogs';
import {
  mapResidentLogToCommunityEntry,
  mapVisitorLogToCommunityEntry,
} from '@/src/features/history/utils/accessLogMappers';
import { groupLogsByDay } from '@/src/features/history/utils/groupByDay';
import { excludeGuestIdentitiesFromVisitorLogs } from '@/src/features/history/utils/visitorLogKind';
import type { CommunityHistoryEntry } from '@/src/features/history/types/accessLogs';

type HistoryTab = 'guest' | 'resident' | 'subordinate';

const TABS: { value: HistoryTab; label: string }[] = [
  { value: 'guest', label: 'Guest History' },
  { value: 'resident', label: 'Resident History' },
  { value: 'subordinate', label: 'Subordinate History' },
];

const EMPTY_MESSAGE: Record<HistoryTab, string> = {
  guest: 'No guest history yet.',
  resident: 'No resident history yet.',
  subordinate: 'No subordinate history yet.',
};

const PAGE_SIZE = 20;

const capitalizeWords = (value: string) =>
  value
    .split(' ')
    .map((word) => (word ? word.charAt(0).toUpperCase() + word.slice(1) : ''))
    .join(' ');

function HistoryRow({ entry, onPress }: { entry: CommunityHistoryEntry; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="flex-row items-center justify-between rounded-[8px] bg-white p-4"
    >
      <View className="flex-1 gap-[2px] pr-3">
        <Text
          numberOfLines={1}
          className="font-inter-regular text-[11.2px] leading-[14px] text-[#878686]"
        >
          {formatDateWithOrdinal(parseLogDate(entry.timestamp))}
        </Text>
        <Text
          numberOfLines={1}
          className="font-inter-light text-[14px] leading-[17px] text-[#0A1F29]"
        >
          {capitalizeWords(entry.name)}
        </Text>
        <Text
          numberOfLines={1}
          className="font-inter-regular text-[11.2px] leading-[14px] text-[#878686]"
        >
          {entry.subtitle}
        </Text>
      </View>
      <CircleChevronRightIcon />
    </Pressable>
  );
}

/** Admin Tools → More → Community History: estate-wide guest, resident and subordinate logs. */
export default function CommunityHistoryScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<HistoryTab>('guest');
  const [refreshing, setRefreshing] = useState(false);

  // Always load guest + subordinate lists on this screen so Subordinate History can
  // subtract Guest History identities (API often returns false flags for everyone).
  const guests = useEstateVisitorLogsInfinite(PAGE_SIZE, true, false);
  const subordinates = useEstateVisitorLogsInfinite(PAGE_SIZE, true, true);
  const residents = useEstateResidentLogsInfinite(PAGE_SIZE, tab === 'resident');
  const active = tab === 'guest' ? guests : tab === 'subordinate' ? subordinates : residents;

  const {
    data: guestsData,
    hasNextPage: guestsHasNextPage,
    isFetchingNextPage: guestsFetchingNextPage,
    isError: guestsError,
    isFetched: guestsFetched,
    fetchNextPage: fetchNextGuestsPage,
  } = guests;

  const {
    data: subordinatesData,
    hasNextPage: subordinatesHasNextPage,
    isFetchingNextPage: subordinatesFetchingNextPage,
    isError: subordinatesError,
    fetchNextPage: fetchNextSubordinatesPage,
  } = subordinates;

  useEffect(() => {
    if (guestsHasNextPage && !guestsFetchingNextPage && !guestsError) {
      void fetchNextGuestsPage();
    }
  }, [guestsHasNextPage, guestsFetchingNextPage, guestsError, guestsData, fetchNextGuestsPage]);

  useEffect(() => {
    if (subordinatesHasNextPage && !subordinatesFetchingNextPage && !subordinatesError) {
      void fetchNextSubordinatesPage();
    }
  }, [
    subordinatesHasNextPage,
    subordinatesFetchingNextPage,
    subordinatesError,
    subordinatesData,
    fetchNextSubordinatesPage,
  ]);

  const guestRows = useMemo(
    () => guestsData?.pages.flatMap((page) => page.items) ?? [],
    [guestsData]
  );
  const subordinateSourceRows = useMemo(
    () => subordinatesData?.pages.flatMap((page) => page.items) ?? [],
    [subordinatesData]
  );

  useEffect(() => {
    if (tab !== 'guest' && tab !== 'subordinate') return;
    const afterExclusion = excludeGuestIdentitiesFromVisitorLogs(subordinateSourceRows, guestRows);
    console.log('[Community History] screen data', {
      tab,
      guestRowCount: guestRows.length,
      subordinateSourceCount: subordinateSourceRows.length,
      afterGuestExclusionCount: afterExclusion.length,
      guests: guestRows.map((row) => ({
        id: row.id,
        name: row.visitor_fullname,
        is_subordinate: row.is_subordinate,
      })),
      subordinatesSource: subordinateSourceRows.map((row) => ({
        id: row.id,
        name: row.visitor_fullname,
        is_subordinate: row.is_subordinate,
      })),
      afterExclusion: afterExclusion.map((row) => ({
        id: row.id,
        name: row.visitor_fullname,
        is_subordinate: row.is_subordinate,
      })),
    });
  }, [tab, guestRows, subordinateSourceRows]);

  // Wait for the guest-filtered list before painting Subordinate History so we do not
  // show guests while guestRows is still empty.
  const waitingForGuestExclusion = tab === 'subordinate' && !guestsFetched && !guestsError;

  const entries = useMemo<CommunityHistoryEntry[]>(() => {
    if (active.isError || !active.data) return [];
    if (tab === 'resident') {
      const items =
        residents.data?.pages.flatMap((page) => page.items.map(mapResidentLogToCommunityEntry)) ??
        [];
      return [...items].sort((a, b) => compareLogDatesDesc(a.timestamp, b.timestamp));
    }

    if (tab === 'guest') {
      const items = guestRows.map(mapVisitorLogToCommunityEntry);
      return [...items].sort((a, b) => compareLogDatesDesc(a.timestamp, b.timestamp));
    }

    if (waitingForGuestExclusion) return [];

    // Keep server-filtered subordinate rows, then remove anyone who also appears on
    // Guest History. Prefer empty over showing known guests (e.g. John Klause).
    const subordinateRows = excludeGuestIdentitiesFromVisitorLogs(subordinateSourceRows, guestRows);
    const items = subordinateRows.map((entry) =>
      mapVisitorLogToCommunityEntry({ ...entry, is_subordinate: true })
    );
    return [...items].sort((a, b) => compareLogDatesDesc(a.timestamp, b.timestamp));
  }, [
    active.data,
    active.isError,
    guestRows,
    residents.data,
    subordinateSourceRows,
    tab,
    waitingForGuestExclusion,
  ]);

  const sections = useMemo(
    () =>
      groupLogsByDay(entries, (entry) => entry.timestamp).map((group, index) => ({
        key: `${group.label}-${index}`,
        title: group.label,
        data: group.items,
      })),
    [entries]
  );

  const { hasNextPage, isFetchingNextPage, fetchNextPage, refetch } = active;
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);

  const openTimeline = (entry: CommunityHistoryEntry) => {
    router.push({
      pathname: '/admin/community-history/detail',
      params: {
        name: entry.name,
        category: entry.category,
        hashed_code: entry.hashed_code,
        timestamp: entry.timestamp,
        receiver: entry.receiver,
        user_id: entry.user_id ?? '',
      },
    });
  };

  return (
    <SafeAreaView
      style={[
        sharedStyles.container,
        sharedStyles.modalContainer,
        { backgroundColor: '#F6F7F7', flex: 1 },
      ]}
      edges={['top', 'left', 'right']}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <Back type="short-arrow" showText={false} showBorder />

      <Text
        numberOfLines={1}
        className={cn('ml-[2px] font-ubuntu-medium text-[#113E55]', PAGE_BACK_TO_TITLE_GAP_CLASS)}
        style={{ fontSize: 27.34, lineHeight: 33 }}
      >
        Community History
      </Text>

      <View className="mt-4">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 4, paddingRight: 20 }}
        >
          {TABS.map((item) => {
            const selected = item.value === tab;
            return (
              <Pressable
                key={item.value}
                onPress={() => setTab(item.value)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                className={cn(
                  'items-center justify-center rounded-[20px] p-[10px]',
                  selected ? 'bg-[#CEE5ED]' : 'bg-[#EFF1F1]'
                )}
              >
                <Text
                  className={cn(
                    'font-inter-regular text-[11.2px]',
                    selected ? 'text-[#113E55]' : 'text-[#878686]'
                  )}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {active.isLoading || waitingForGuestExclusion ? (
        <ScreenLoading />
      ) : (
        <SectionList
          key={tab}
          style={{ flex: 1 }}
          sections={sections}
          keyExtractor={(entry) => entry.id}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 0, paddingTop: 24, paddingBottom: 48 }}
          onEndReached={loadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void refetch().finally(() => setRefreshing(false));
              }}
              tintColor="#113E55"
            />
          }
          renderSectionHeader={({ section }) => (
            <Text className="mb-4 ml-4 font-ubuntu-normal text-[12px] leading-[14px] text-[#878686]">
              {section.title}
            </Text>
          )}
          renderItem={({ item }) => <HistoryRow entry={item} onPress={() => openTimeline(item)} />}
          ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
          SectionSeparatorComponent={({ leadingItem, trailingSection }) =>
            leadingItem == null || trailingSection == null ? null : <View style={{ height: 24 }} />
          }
          ListEmptyComponent={
            <ListPlaceholder
              isLoading={false}
              isError={active.isError}
              error={active.error}
              onRetry={() => void refetch()}
              errorFallback="Could not load community history."
              empty={
                <EmptyListMessage className="px-6 text-grey">{EMPTY_MESSAGE[tab]}</EmptyListMessage>
              }
            />
          }
          ListFooterComponent={
            <ListFooter
              isFetchingNextPage={isFetchingNextPage}
              hasNextPage={hasNextPage}
              error={active.isFetchNextPageError ? active.error : undefined}
              onRetry={() => void fetchNextPage()}
            />
          }
        />
      )}
    </SafeAreaView>
  );
}
