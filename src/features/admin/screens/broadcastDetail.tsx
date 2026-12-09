import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import { sharedStyles } from '@/src/shared/theme/styles';
import Button from '@/src/shared/components/Button';
import RoleIcon from '@/src/shared/components/RoleIcon';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { ResidentHouseIcon, SecurityShieldIcon, ViewsEyeIcon } from '@/src/assets/svgs';
import { useBroadcastDetail } from '@/src/features/notifications/hooks/useBroadcastDetail';
import { getAdminBroadcast } from '@/src/features/notifications/services/broadcast';
import { formatSentDate } from '@/src/features/notifications/utils/broadcastStyle';
import ActionConfirmModal from '@/src/shared/components/feedback/ActionConfirmModal';
import { findDummyBroadcast } from '@/src/features/admin/data/dummyBroadcasts';
import { useBroadcastViewers } from '@/src/features/admin/hooks/useBroadcastViewers';
import { useDeleteBroadcast } from '@/src/features/admin/hooks/useDeleteBroadcast';
import {
  canDeleteBroadcast,
  reachesAdmins,
  reachesResidents,
  reachesSecurity,
} from '@/src/features/admin/utils/broadcastList';
import { useUserStore } from '@/src/store/userStore';

export default function BroadcastDetailScreen() {
  const { broadcastId } = useLocalSearchParams<{ broadcastId?: string }>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const userId = useUserStore((state) => state.user_id);
  const role = useUserStore((state) => state.role);
  const del = useDeleteBroadcast(broadcastId);

  // Dummy items never reach the API: skip the request for them.
  const dummy = findDummyBroadcast(broadcastId);
  // Admins read through the admin endpoint, which is not limited to the admin's own role.
  const api = useBroadcastDetail(dummy ? undefined : broadcastId, getAdminBroadcast);

  const broadcast = dummy ?? api.broadcast;
  const loading = dummy ? false : api.loading;
  const errorMessage = dummy ? '' : api.errorMessage;
  // The count comes from the viewers list so it matches the people shown there.
  // The detail endpoint's read_count can under-report, so it is only a fallback.
  const viewersState = useBroadcastViewers(dummy ? undefined : broadcastId);
  const useViewersCount = !dummy && !viewersState.loading && !viewersState.errorMessage;
  const viewCount = useViewersCount ? viewersState.viewers.length : broadcast?.read_count;
  const hasViews = typeof viewCount === 'number';
  const canDelete = !!broadcast && canDeleteBroadcast(broadcast, userId, role);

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
          <Pressable onPress={api.reload} className="px-5 py-3 rounded-full bg-primary">
            <Text className="text-white font-ubuntu-semibold text-sm">Try again</Text>
          </Pressable>
        </View>
      ) : (
        <View className="flex-1">
          <Text className="mt-3.5 font-ubuntu-semibold text-primary" style={{ fontSize: 22 }}>
            {broadcast?.title}
          </Text>
          <Text className="text-primary font-inter-light text-sm mt-1">
            Sent: {formatSentDate(broadcast?.created_at)}
          </Text>

          <Pressable
            onPress={() => router.push(`/admin/broadcast-list/viewers/${broadcastId}`)}
            disabled={!hasViews}
            accessibilityRole="button"
            accessibilityLabel="See who viewed this broadcast"
            className="bg-white rounded-[8px] h-[41px] px-2 mt-7 flex-row items-center justify-between"
          >
            {hasViews ? (
              <View className="flex-row items-center gap-1">
                <ViewsEyeIcon color="#113E55" />
                <Text className="text-primary font-inter-medium text-sm">{viewCount}</Text>
                <Text className="text-primary font-inter-medium text-[9px]">views</Text>
              </View>
            ) : (
              <View />
            )}

            <View className="flex-row items-center gap-2">
              {!!broadcast && reachesAdmins(broadcast) && (
                <RoleIcon role="admin" width={16} height={16} />
              )}
              {!!broadcast && reachesResidents(broadcast) && <ResidentHouseIcon />}
              {!!broadcast && reachesSecurity(broadcast) && <SecurityShieldIcon />}
              {hasViews && <Ionicons name="chevron-forward" size={14} color="#113E55" />}
            </View>
          </Pressable>

          <ScrollView
            className="mt-2 flex-1"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="bg-white rounded-[8px] p-4">
              <Text className="text-[#0A1F29] font-inter-light text-sm" style={{ lineHeight: 20 }}>
                {broadcast?.message}
              </Text>
            </View>
          </ScrollView>

          <View className="items-center mt-6 mb-8">
            <Button
              label="Delete Broadcast"
              size="lg"
              disabled={!canDelete || del.deleting}
              onPress={() => setConfirmOpen(true)}
              accessibilityHint={
                canDelete
                  ? 'Deletes this broadcast for everyone'
                  : 'Only the sender or a root user can delete this broadcast'
              }
            />
          </View>

          <ActionConfirmModal
            visible={confirmOpen}
            title="Delete this broadcast?"
            message="It will be removed for everyone. This cannot be undone."
            confirmLabel="Delete"
            busy={del.deleting}
            onCancel={() => {
              setConfirmOpen(false);
              del.reset();
            }}
            onConfirm={async () => {
              try {
                await del.deleteBroadcast();
                setConfirmOpen(false);
                router.back();
              } catch {
                // The error is shown in the modal via del.deleteError.
              }
            }}
          >
            {del.deleteError ? (
              <Text className="text-center font-inter-regular text-sm text-danger">
                {del.deleteError}
              </Text>
            ) : null}
          </ActionConfirmModal>
        </View>
      )}
    </SafeAreaView>
  );
}
