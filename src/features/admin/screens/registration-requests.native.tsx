import { useState } from 'react';
import { Alert, FlatList, RefreshControl, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import Button from '@/src/shared/components/Button';
import ScreenLoading from '@/src/shared/components/feedback/ScreenLoading';
import LoadError from '@/src/shared/components/feedback/LoadError';
import { Toast, type ToastType } from '@/src/shared/components/feedback/Toast';
import { EmptyListMessage } from '@/src/shared/components/lists/ListStates';
import { PAGE_BACK_TO_TITLE_GAP_CLASS } from '@/src/shared/components/layout/ScreenHeader';
import { userFacingError } from '@/src/shared/services/api/errors';
import { sharedStyles } from '@/src/shared/theme/styles';
import { cn } from '@/src/shared/utils/cn';
import { formatDateWithOrdinal, parseLogDate } from '@/src/shared/utils/schedule';
import { useRegistrationRequests } from '@/src/features/admin/hooks/useRegistrationRequests';
import { describeRegistrationRequest } from '@/src/features/admin/utils/registrationRequests';
import type { RegistrationRequest } from '@/src/features/admin/types/registrationRequest';

/** Admin Tools → More → Registration Requests: approve or deny people who used the link. */
export default function RegistrationRequestsScreen() {
  const { query, requests, approve, deny } = useRegistrationRequests();
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const fail = (error: unknown, fallback: string) =>
    setToast({ message: userFacingError(error, fallback), type: 'error' });

  const handleApprove = (request: RegistrationRequest) => {
    setBusyId(request.id);
    approve.mutate(request.id, {
      onSuccess: () =>
        setToast({
          message: `${describeRegistrationRequest(request).name} was approved. They will get an email to set up their account.`,
          type: 'success',
        }),
      onError: (error) => fail(error, 'Could not approve this registration.'),
      onSettled: () => setBusyId(null),
    });
  };

  const handleDeny = (request: RegistrationRequest) => {
    const { name } = describeRegistrationRequest(request);
    Alert.alert('Deny this request?', `${name} will not be added to your estate.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Deny',
        style: 'destructive',
        onPress: () => {
          setBusyId(request.id);
          deny.mutate(request.id, {
            onSuccess: () =>
              setToast({ message: `${name}'s request was denied.`, type: 'success' }),
            onError: (error) => fail(error, 'Could not deny this registration.'),
            onSettled: () => setBusyId(null),
          });
        },
      },
    ]);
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
        Registration Requests
      </Text>
      <Text className="ml-[2px] mt-2 font-inter-light text-[14px] leading-[17px] text-[#878686]">
        People who registered through your link. Approve to add them to your estate.
      </Text>

      <Toast
        message={toast?.message ?? ''}
        type={toast?.type ?? 'success'}
        visible={toast !== null}
        onHide={() => setToast(null)}
      />

      {query.isPending ? (
        <ScreenLoading />
      ) : query.isError ? (
        <View className="flex-1 justify-center">
          <LoadError
            message="Couldn't load registration requests."
            onRetry={() => query.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={requests}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingTop: 24, paddingBottom: 48 }}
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
          renderItem={({ item }) => {
            const info = describeRegistrationRequest(item);
            const busy = busyId === item.id;
            return (
              <View className="rounded-[16px] bg-white p-4">
                <View className="flex-row items-center justify-between">
                  <Text className="font-inter-medium text-[8.96px] text-[#878686]">
                    {info.roleLabel.toUpperCase()}
                  </Text>
                  <Text className="font-inter-medium text-[8.96px] text-[#878686]">
                    {formatDateWithOrdinal(parseLogDate(item.created_at))}
                  </Text>
                </View>
                <Text className="mt-1 font-inter-light text-[14px] text-[#0A1F29]">
                  {info.name}
                </Text>
                <Text className="mt-1 font-inter-regular text-[11.2px] text-[#878686]">
                  {info.contact}
                </Text>
                <Text className="mt-[2px] font-inter-regular text-[11.2px] text-[#878686]">
                  {info.address}
                </Text>
                <View className="mt-4 flex-row gap-3">
                  <View className="flex-1">
                    <Button
                      label="Deny"
                      variant="secondary"
                      className="w-full max-w-none"
                      disabled={busy}
                      onPress={() => handleDeny(item)}
                    />
                  </View>
                  <View className="flex-1">
                    <Button
                      label="Approve"
                      className="w-full max-w-none"
                      loading={busy && approve.isPending}
                      disabled={busy}
                      onPress={() => handleApprove(item)}
                    />
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}
