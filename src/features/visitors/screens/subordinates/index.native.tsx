import { View, Text, FlatList, Alert, RefreshControl } from 'react-native';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { logger } from '@/src/shared/utils/logger';
import ScreenHeader from '@/src/shared/components/layout/ScreenHeader';
import AppTextInput from '@/src/shared/components/form/AppTextInput';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { SavedGuestCard } from '@/src/features/visitors/components/SavedGuestCard';
import {
  filterGuests,
  filterGuestsBySubordinateFlag,
} from '@/src/features/visitors/utils/filterGuests';
import { useDeleteGuest, useMyGuestsInfinite } from '@/src/features/visitors/hooks/guests';
import { guestEditParams } from '@/src/features/visitors/utils/guestEditParams';
import { sharedStyles } from '@/src/shared/theme/styles';
import { GuestSearchIcon } from '@/src/features/visitors/components/guestIcons';
import { getErrorMessage } from '@/src/shared/utils/helpers';
import {
  LIST_EMPTY_TOP,
  ListFooter,
  ListPlaceholder,
} from '@/src/shared/components/lists/ListStates';

const PAGE_SIZE = 20;

export default function SubordinatesListScreen() {
  const { returnTo } = useLocalSearchParams<{ returnTo?: string | string[] }>();
  const returnToPath = Array.isArray(returnTo) ? returnTo[0] : returnTo;
  const [searchQuery, setSearchQuery] = useState('');
  const [pullRefreshing, setPullRefreshing] = useState(false);
  // is_subordinate=true only — enforced in the request and again when rendering.
  const guestsQuery = useMyGuestsInfinite(PAGE_SIZE, {
    filters: { is_subordinate: true },
  });
  const deleteGuestMutation = useDeleteGuest();
  const { refetch, data, isFetching, isError, hasNextPage, isFetchingNextPage, fetchNextPage } =
    guestsQuery;
  const guests = useMemo(
    () => filterGuestsBySubordinateFlag(data?.pages.flatMap((page) => page.items) ?? [], true),
    [data]
  );
  const loading = isFetching && !isFetchingNextPage;
  const filteredGuests = filterGuests(guests, searchQuery);

  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage && !isError) void fetchNextPage();
  }, [fetchNextPage, hasNextPage, isError, isFetchingNextPage]);

  useEffect(() => {
    if (searchQuery.trim()) loadMore();
  }, [searchQuery, loadMore]);

  const openDuration = (guest: (typeof guests)[number]) => {
    router.push({
      pathname: '/duration',
      params: {
        visitorName: guest.guest_name,
        relationship: guest.relationship ?? 'other',
        gender: guest.gender ?? 'prefer_not_to_say',
        saveGuest: 'false',
        email: guest.email ?? '',
        guestId: guest.id,
        isSubordinate: 'true',
      },
    });
  };

  const deleteGuest = async (id: string, name: string) => {
    Alert.alert('Delete subordinate', `Are you sure you want to delete ${name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteGuestMutation.mutateAsync(id).catch((error) => {
            logger.error('Could not delete subordinate', error);
            Alert.alert(
              'Could not delete',
              getErrorMessage(error)?.trim() || 'Please try again later.'
            );
          });
        },
      },
    ]);
  };

  return (
    <SafeAreaView
      style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]}
      edges={['top', 'left', 'right']}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title="Subordinate List"
        onBack={() => {
          // After Save subordinate from Add Guest, go home — not Settings/More.
          if (returnToPath === '/user' || returnToPath === '/user/') {
            router.replace('/user');
            return;
          }
          if (router.canGoBack()) router.back();
          else router.replace('/settings');
        }}
        titleClassName="font-ubuntu-medium text-[27.34px] leading-[33px] text-[#113E55]"
      />

      <View className="mt-5 flex-row items-center">
        <View className="h-11 min-w-0 flex-1 flex-row items-center rounded-[16px] border-[0.5px] border-[#113E55] bg-[#EFF1F1] px-4">
          <GuestSearchIcon />
          <AppTextInput
            placeholder="Search Subordinate List"
            placeholderTextColor="#113E55"
            className="ml-1 flex-1"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      <FlatList
        className="mt-6"
        data={filteredGuests}
        keyExtractor={(item) => item.id}
        onEndReached={loadMore}
        onEndReachedThreshold={0.5}
        refreshControl={
          <RefreshControl
            refreshing={pullRefreshing}
            onRefresh={() => {
              setPullRefreshing(true);
              void refetch().finally(() => setPullRefreshing(false));
            }}
            tintColor="#113E55"
          />
        }
        ListFooterComponent={
          <ListFooter
            isFetchingNextPage={isFetchingNextPage}
            hasNextPage={hasNextPage}
            error={guestsQuery.isFetchNextPageError ? guestsQuery.error : undefined}
            onRetry={() => void fetchNextPage()}
          />
        }
        contentContainerStyle={{
          paddingBottom: 40,
          gap: 8,
          paddingTop: LIST_EMPTY_TOP,
          flexGrow: 1,
        }}
        ListEmptyComponent={
          <ListPlaceholder
            isLoading={loading && !pullRefreshing}
            isError={isError}
            error={guestsQuery.error}
            onRetry={() => void refetch()}
            errorFallback="Could not load subordinates."
            empty={
              <Text className="px-6 text-center text-sm font-inter-regular text-[#9B9797]">
                No subordinates yet.
              </Text>
            }
          />
        }
        ListHeaderComponent={
          pullRefreshing ? (
            <View className="items-center pb-4">
              <CircleLoader size={32} />
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <SavedGuestCard
            guest={item}
            onEditPress={() =>
              router.push({ pathname: '/guests/edit/[id]', params: guestEditParams(item) })
            }
            onDeletePress={() => void deleteGuest(item.id, item.guest_name)}
            onGenerateCode={() => openDuration(item)}
          />
        )}
      />
    </SafeAreaView>
  );
}
