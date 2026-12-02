import { useMemo, useState } from 'react';
import { View, Text, FlatList, Pressable, RefreshControl } from 'react-native';
import { Stack, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import ScreenHeader from '@/src/shared/components/layout/ScreenHeader';
import AppTextInput from '@/src/shared/components/form/AppTextInput';
import { sharedStyles } from '@/src/shared/theme/styles';
import { useEstateAdminsInfinite } from '@/src/features/admin/hooks/useEstateAdmins';
import type { EstateAdmin } from '@/src/features/admin/services/estateAdmins';
import {
  LIST_EMPTY_TOP,
  ListFooter,
  ListPlaceholder,
} from '@/src/shared/components/lists/ListStates';
import { GuestSearchIcon } from '@/src/features/visitors/components/guestIcons';

type AdminFilter = 'all' | 'primary' | 'secondary';

function roleLabel(role: string) {
  return role === 'primary_admin' ? 'Primary' : 'Secondary';
}

function AdminRow({ admin }: { admin: EstateAdmin }) {
  const fullName = `${admin.first_name} ${admin.last_name}`.trim();

  return (
    <Pressable
      onPress={() =>
        router.push({
          pathname: '/community-admins/[adminId]',
          params: {
            adminId: admin.id,
            firstName: admin.first_name,
            lastName: admin.last_name,
            email: admin.email,
            phone: admin.phone_number ?? '',
            role: admin.role,
          },
        })
      }
      className="flex-row items-center rounded-[12px] bg-white px-4 py-3"
    >
      {/* Figma list cards use a lock icon only; photo belongs on Admin details. */}
      <View className="mr-3 h-10 w-10 items-center justify-center rounded-full bg-[#EFF1F1]">
        <MaterialCommunityIcons name="lock-outline" size={20} color="#113E55" />
      </View>
      <View className="min-w-0 flex-1">
        <Text className="text-sm font-inter-light text-[#0A1F29]">{fullName || 'Admin'}</Text>
        <Text className="mt-0.5 text-caption font-inter-regular text-[#878686]">
          {roleLabel(admin.role)}
        </Text>
      </View>
      <Feather name="chevron-right" size={20} color="#9B9797" />
    </Pressable>
  );
}

export default function CommunityAdminsScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<AdminFilter>('all');
  const [refreshing, setRefreshing] = useState(false);
  const query = useEstateAdminsInfinite(40);
  const admins = useMemo(() => query.data?.pages.flatMap((p) => p.items) ?? [], [query.data]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return admins.filter((admin) => {
      if (filter === 'primary' && admin.role !== 'primary_admin') return false;
      if (filter === 'secondary' && admin.role === 'primary_admin') return false;
      if (!q) return true;
      const hay = `${admin.first_name} ${admin.last_name} ${admin.email}`.toLowerCase();
      return hay.includes(q);
    });
  }, [admins, filter, searchQuery]);

  const pills: { key: AdminFilter; label: string }[] = [
    { key: 'all', label: 'All Admin' },
    { key: 'primary', label: 'Primary Admin' },
    { key: 'secondary', label: 'Secondary Admin' },
  ];

  return (
    <SafeAreaView
      style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]}
      edges={['top', 'left', 'right']}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <ScreenHeader
        title=""
        onBack={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/settings');
        }}
      />

      <View className="mt-2 flex-row items-center">
        <View className="h-11 min-w-0 flex-1 flex-row items-center rounded-[16px] border-[0.5px] border-[#113E55] bg-[#EFF1F1] px-4">
          <GuestSearchIcon />
          <AppTextInput
            placeholder="Search Admin List"
            placeholderTextColor="#113E55"
            className="ml-1 flex-1"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
        </View>
      </View>

      <View className="mt-4 flex-row flex-wrap gap-2">
        {pills.map((pill) => {
          const active = filter === pill.key;
          return (
            <Pressable
              key={pill.key}
              onPress={() => setFilter(pill.key)}
              className={`rounded-full px-3 py-2 ${active ? 'bg-[#D7E8F0]' : 'bg-white'}`}
            >
              <Text
                className={`text-caption font-inter-medium ${
                  active ? 'text-[#113E55]' : 'text-[#878686]'
                }`}
              >
                {pill.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        className="mt-4"
        data={filtered}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={() => <View style={{ height: 8 }} />}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void query.refetch().finally(() => setRefreshing(false));
            }}
            tintColor="#113E55"
          />
        }
        contentContainerStyle={{ paddingTop: LIST_EMPTY_TOP, paddingBottom: 40, flexGrow: 1 }}
        ListFooterComponent={
          <ListFooter
            isFetchingNextPage={query.isFetchingNextPage}
            hasNextPage={query.hasNextPage}
            error={query.isFetchNextPageError ? query.error : undefined}
            onRetry={() => void query.fetchNextPage()}
          />
        }
        ListEmptyComponent={
          <ListPlaceholder
            isLoading={query.isLoading}
            isError={query.isError}
            error={query.error}
            onRetry={() => void query.refetch()}
            errorFallback="Could not load community admins."
            empty={
              <Text className="px-6 text-center text-sm text-[#9B9797]">No admins found.</Text>
            }
          />
        }
        renderItem={({ item }) => <AdminRow admin={item} />}
      />
    </SafeAreaView>
  );
}
