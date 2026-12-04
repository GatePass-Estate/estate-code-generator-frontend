import { useState } from 'react';
import { Alert, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import ResidentProfileFallback from '@/src/assets/icons/user-profile-placeholder.svg';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { Toast, type ToastType } from '@/src/shared/components/feedback/Toast';
import { userFacingError } from '@/src/shared/services/api/errors';
import { sharedStyles } from '@/src/shared/theme/styles';
import { useRegistrationRequests } from '@/src/features/admin/hooks/useRegistrationRequests';
import { describeRegistrationRequest } from '@/src/features/admin/utils/registrationRequests';
import type { RegistrationRequest } from '@/src/features/admin/types/registrationRequest';

/**
 * A self-registration request, laid out like the user profile of someone who has not verified yet:
 * the same details and the same two buttons at the bottom. Approve or deny it from there.
 */
export default function RegistrationRequestDetailScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string | string[] }>();
  const requestId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  const { requests, approve, deny } = useRegistrationRequests();
  const request = requests.find((item) => item.id === requestId);
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
  const router = useRouter();

  const processing = approve.isPending || deny.isPending;

  const fail = (error: unknown, fallback: string) =>
    setToast({ message: userFacingError(error, fallback), type: 'error' });

  const handleApprove = (item: RegistrationRequest) => {
    approve.mutate(item.id, {
      onSuccess: () => router.back(),
      onError: (error) => fail(error, 'Could not approve this registration.'),
    });
  };

  const handleDeny = (item: RegistrationRequest) => {
    const { name } = describeRegistrationRequest(item);
    Alert.alert('Deny this request?', `${name} will not be added to your estate.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Deny',
        style: 'destructive',
        onPress: () =>
          deny.mutate(item.id, {
            onSuccess: () => router.back(),
            onError: (error) => fail(error, 'Could not deny this registration.'),
          }),
      },
    ]);
  };

  const info = request ? describeRegistrationRequest(request) : null;
  const rows = request
    ? [
        { label: 'Name', value: info?.name ?? '', max: 'max-w-[65%]' },
        { label: 'Phone Number', value: request.phone_number || '', max: 'max-w-[55%]' },
        { label: 'Email Address', value: request.email, max: 'max-w-[55%]' },
        { label: 'House Hold', value: 'No household assigned', max: 'max-w-[55%]' },
        { label: 'Address', value: request.home_address, max: 'max-w-[65%]' },
      ]
    : [];

  return (
    <SafeAreaView
      style={[
        sharedStyles.container,
        {
          backgroundColor: '#F6F7F7',
          paddingTop: 19,
          paddingBottom: Math.max(0, 110 - insets.bottom),
        },
      ]}
    >
      <Stack.Screen
        options={{
          headerShown: false,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: '#F6F7F7' },
        }}
      />

      <View className="h-[30px] w-full flex-row items-center justify-between">
        <Back
          type="short-arrow"
          showText={false}
          showBorder
          borderSize={30}
          leftOffset={-3}
          iconStyle={{ width: 8.56, height: 12, top: 0 }}
        />
      </View>

      <Toast
        message={toast?.message ?? ''}
        type={toast?.type ?? 'error'}
        visible={toast !== null}
        onHide={() => setToast(null)}
      />

      {!request ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center font-inter-light text-[14px] text-grey">
            {requests.length === 0 && approve.isSuccess
              ? 'This request was approved.'
              : 'This request is no longer pending.'}
          </Text>
        </View>
      ) : (
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
          {/* Requests have no photo yet, so show the same placeholder a user without one gets. */}
          <View className="mt-[19px] items-center">
            <View className="h-[87px] w-[87px] items-center justify-center overflow-hidden rounded-full bg-[#F6F7F7]">
              <ResidentProfileFallback width={87} height={87} />
            </View>
          </View>

          <View className="mt-8 flex-1">
            {rows.map((row, index) => (
              <View
                key={row.label}
                className={`${index === 0 ? '' : 'mt-2'} h-[41px] w-full flex-row items-center justify-between rounded-2xl bg-white px-4`}
              >
                <Text
                  className="font-inter-medium text-[#878686]"
                  style={{ fontSize: 14, lineHeight: 18 }}
                >
                  {row.label}
                </Text>
                <Text
                  className={`${row.max} font-inter-light text-[#878686]`}
                  numberOfLines={1}
                  style={{ fontSize: 14, lineHeight: 18 }}
                >
                  {row.value}
                </Text>
              </View>
            ))}
          </View>

          <View className="mt-auto flex-row gap-[10px]">
            <TouchableOpacity
              onPress={() => handleDeny(request)}
              disabled={processing}
              accessibilityRole="button"
              className={`h-12 items-center justify-center rounded-3xl bg-[#E5F6FF] ${
                processing ? 'opacity-70' : ''
              }`}
              style={{ flex: 168 }}
            >
              {deny.isPending ? (
                <CircleLoader size={32} />
              ) : (
                <Text
                  className="font-ubuntu-semibold text-primary"
                  style={{ fontSize: 14, lineHeight: 18, letterSpacing: -0.24 }}
                >
                  Deny
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleApprove(request)}
              disabled={processing}
              accessibilityRole="button"
              className={`h-12 items-center justify-center rounded-3xl border border-primary bg-primary ${
                processing ? 'opacity-70' : ''
              }`}
              style={{ flex: 159 }}
            >
              {approve.isPending ? (
                <CircleLoader size={22} tone="light" />
              ) : (
                <Text
                  className="font-ubuntu-semibold text-white"
                  style={{ fontSize: 14, lineHeight: 18, letterSpacing: -0.24 }}
                >
                  Approve
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
