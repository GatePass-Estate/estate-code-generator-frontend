import { View, Text, Image, ActivityIndicator } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenHeader from '@/src/shared/components/layout/ScreenHeader';
import { sharedStyles } from '@/src/shared/theme/styles';
import { useEstateAdminPhoto } from '@/src/features/admin/hooks/useEstateAdmins';

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between px-4 py-4">
      <Text className="text-sm font-inter-medium text-[#878686]">{label}</Text>
      <Text className="max-w-[60%] text-right text-sm font-inter-light text-[#0A1F29]">
        {value || '—'}
      </Text>
    </View>
  );
}

export default function CommunityAdminDetailScreen() {
  const params = useLocalSearchParams<{
    adminId?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    role?: string;
  }>();

  const adminId = Array.isArray(params.adminId) ? params.adminId[0] : (params.adminId ?? '');
  const firstName = Array.isArray(params.firstName)
    ? params.firstName[0]
    : (params.firstName ?? '');
  const lastName = Array.isArray(params.lastName) ? params.lastName[0] : (params.lastName ?? '');
  const email = Array.isArray(params.email) ? params.email[0] : (params.email ?? '');
  const phone = Array.isArray(params.phone) ? params.phone[0] : (params.phone ?? '');
  const role = Array.isArray(params.role) ? params.role[0] : (params.role ?? 'admin');
  const photo = useEstateAdminPhoto(adminId);
  const fullName = `${firstName} ${lastName}`.trim() || 'Admin';
  const badge = role === 'primary_admin' ? 'Primary' : 'Secondary';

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
          else router.replace('/community-admins');
        }}
      />

      <View className="mt-6 items-center">
        <View className="h-[96px] w-[96px] items-center justify-center overflow-hidden rounded-full bg-[#EFF1F1]">
          {photo.isLoading ? (
            <ActivityIndicator color="#113E55" />
          ) : photo.data ? (
            <Image source={{ uri: photo.data }} className="h-[96px] w-[96px]" />
          ) : (
            <Text className="text-heading-sm font-ubuntu-medium text-[#113E55]">
              {fullName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase()}
            </Text>
          )}
        </View>
        <Text className="mt-4 text-heading-sm font-ubuntu-medium text-[#113E55]">{badge}</Text>
      </View>

      <View className="mx-1 mt-8 overflow-hidden rounded-[16px] bg-white">
        <DetailRow label="Name" value={fullName} />
        <View className="h-[0.5px] bg-[#EFF1F1]" />
        <DetailRow label="Phone Number" value={phone} />
        <View className="h-[0.5px] bg-[#EFF1F1]" />
        <DetailRow label="Email Address" value={email} />
      </View>
    </SafeAreaView>
  );
}
