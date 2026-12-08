import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import Button, { BUTTON_MARGIN_BOTTOM } from '@/src/shared/components/Button';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { ShareBarHomeIcon, ShareBarSecurityIcon } from '@/src/assets/svgs';
import { sharedStyles } from '@/src/shared/theme/styles';
import { useBroadcastDetail } from '@/src/features/notifications/hooks/useBroadcastDetail';
import { formatSentDate } from '@/src/features/notifications/utils/broadcastStyle';
import { reachesResidents, reachesSecurity } from '@/src/features/admin/utils/broadcastList';

export default function BroadcastDetailScreen() {
  const { broadcastId } = useLocalSearchParams<{ broadcastId?: string }>();
  const { broadcast, loading, errorMessage, reload } = useBroadcastDetail(broadcastId);

  const hasViews = typeof broadcast?.views_count === 'number';

  return (
    <SafeAreaView
      style={[sharedStyles.container, sharedStyles.modalContainer, { backgroundColor: '#F6F7F7' }]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <Back type="short-arrow" showText={false} showBorder />

      {loading ? (
        <View className="items-center py-14">
          <CircleLoader size={32} />
        </View>
      ) : errorMessage ? (
        <View className="items-center py-14">
          <Text className="text-danger font-inter-regular text-sm text-center mb-4">
            {errorMessage}
          </Text>
          <Pressable onPress={reload} className="px-5 py-3 rounded-full bg-primary">
            <Text className="text-white font-ubuntu-semibold text-sm">Try again</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text className="mt-3 font-ubuntu-semibold text-primary" style={{ fontSize: 22 }}>
            {broadcast?.title}
          </Text>
          <Text className="text-primary font-inter-light text-sm mt-1">
            Sent: {formatSentDate(broadcast?.created_at)}
          </Text>

          <View className="bg-white rounded-[8px] h-10 px-2 mt-4 flex-row items-center justify-between">
            {hasViews ? (
              <View className="flex-row items-center gap-1">
                <Ionicons name="eye-outline" size={12} color="#113E55" />
                <Text className="text-primary font-inter-medium text-sm">
                  {broadcast?.views_count}
                </Text>
                <Text className="text-primary font-inter-medium text-[9px]">views</Text>
              </View>
            ) : (
              <View />
            )}

            <View className="flex-row items-center gap-2">
              {!!broadcast && reachesSecurity(broadcast) && (
                <ShareBarSecurityIcon width={16} height={16} />
              )}
              {!!broadcast && reachesResidents(broadcast) && (
                <ShareBarHomeIcon width={16} height={16} color="#878686" />
              )}
              {hasViews && (
                <Pressable
                  onPress={() => router.push(`/admin/broadcast-list/viewers/${broadcastId}`)}
                  accessibilityRole="button"
                  accessibilityLabel="See who viewed this broadcast"
                  hitSlop={8}
                >
                  <Ionicons name="chevron-forward" size={14} color="#113E55" />
                </Pressable>
              )}
            </View>
          </View>

          <ScrollView
            className="mt-4"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="bg-white rounded-[8px] px-4 py-4">
              <Text className="text-[#0A1F29] font-inter-light text-sm leading-6">
                {broadcast?.message}
              </Text>
            </View>
          </ScrollView>

          {/*
            Deleting a broadcast for everyone has no API yet: the only existing
            call (dismiss) removes it from one user's own list. Disabled until
            the backend adds an admin delete endpoint.
          */}
          <View className="items-center" style={{ marginBottom: BUTTON_MARGIN_BOTTOM }}>
            <Button
              label="Delete Broadcast"
              size="lg"
              disabled
              accessibilityHint="Deleting broadcasts is not available yet"
            />
          </View>
        </>
      )}
    </SafeAreaView>
  );
}
