import { useState } from 'react';
import { FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import ScreenLoading from '@/src/shared/components/feedback/ScreenLoading';
import LoadError from '@/src/shared/components/feedback/LoadError';
import { EmptyListMessage } from '@/src/shared/components/lists/ListStates';
import RoleIcon from '@/src/shared/components/RoleIcon';
import { useRegistrationRequests } from '@/src/features/admin/hooks/useRegistrationRequests';
import type { EstateUserRoleFilter } from '@/src/features/users/hooks/estateUsers';
import { describeRegistrationRequest } from '@/src/features/admin/utils/registrationRequests';
import type { RegistrationRequest } from '@/src/features/admin/types/registrationRequest';

/**
 * Pending self-registration requests, laid out like the users list. Tapping one opens its details,
 * where the admin approves or denies it. Shown as the Self-Registrants filter on the Users screen.
 */
export default function RegistrationRequestsList({
  roles = [],
}: {
  /** Role chips from the Users filter. Empty = every pending request. */
  roles?: EstateUserRoleFilter[];
}) {
  const { query, requests: allRequests } = useRegistrationRequests();
  const requests = roles.length
    ? allRequests.filter((request) => roles.includes(request.role))
    : allRequests;
  const [refreshing, setRefreshing] = useState(false);

  if (query.isPending) return <ScreenLoading />;

  if (query.isError) {
    return (
      <View className="flex-1 justify-center">
        <LoadError message="Couldn't load registration requests." onRetry={() => query.refetch()} />
      </View>
    );
  }

  return (
    <FlatList
      data={requests}
      keyExtractor={(item) => item.id}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{
        flexGrow: 1,
        gap: 8,
        paddingTop: 16,
        paddingHorizontal: 20,
        paddingBottom: 32,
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
      ListEmptyComponent={
        <EmptyListMessage className="px-6 text-grey">
          No pending registration requests.
        </EmptyListMessage>
      }
      renderItem={({ item }) => <RequestRow request={item} />}
    />
  );
}

function RequestRow({ request }: { request: RegistrationRequest }) {
  const info = describeRegistrationRequest(request);
  return (
    <TouchableOpacity
      onPress={() =>
        router.push({ pathname: '/admin/registration-request', params: { id: request.id } })
      }
      activeOpacity={0.75}
      accessibilityRole="button"
      className="h-[52px] flex-row items-center rounded-2xl bg-white p-2"
    >
      <RoleIcon role={request.role} width={24} height={24} />
      <View className="ml-4 flex-1">
        <Text
          numberOfLines={1}
          className="text-[14px] leading-[18px] text-primary font-inter-light"
        >
          {info.name}
        </Text>
        <Text
          numberOfLines={1}
          className="mt-1.5 text-caption leading-[14px] text-primary font-inter-regular"
        >
          {info.address || 'No address provided'}
        </Text>
      </View>
      <View className="h-6 w-6 items-center justify-center">
        <Feather name="chevron-right" size={16} color="#113E55" />
      </View>
    </TouchableOpacity>
  );
}
