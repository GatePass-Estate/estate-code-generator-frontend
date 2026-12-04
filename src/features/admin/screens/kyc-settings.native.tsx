import { useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import Back from '@/src/shared/components/navigation/Back';
import Button, { BUTTON_MARGIN_BOTTOM } from '@/src/shared/components/Button';
import LoadError from '@/src/shared/components/feedback/LoadError';
import { Toast, type ToastType } from '@/src/shared/components/feedback/Toast';
import { PAGE_BACK_TO_TITLE_GAP_CLASS } from '@/src/shared/components/layout/ScreenHeader';
import { sharedStyles } from '@/src/shared/theme/styles';
import { cn } from '@/src/shared/utils/cn';
import { userFacingError } from '@/src/shared/services/api/errors';
import { useAndroidBottomInset } from '@/src/shared/hooks/useAndroidBottomInset';
import ToggleSwitch from '@/src/features/access-codes/components/ToggleSwitch';
import {
  useEstateSettings,
  useUpdateEstateSettings,
} from '@/src/features/admin/hooks/useEstateSettings';

/** Admin Tools → More → KYC Settings: require government ID verification for the estate. */
export default function KycSettingsScreen() {
  const { systemBottom } = useAndroidBottomInset();
  const settings = useEstateSettings();
  const update = useUpdateEstateSettings();
  // Only set once the admin touches the switch; until then the saved value is shown.
  const [draft, setDraft] = useState<boolean | null>(null);
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);

  const saved = settings.data?.require_kyc;
  const enabled = draft ?? saved ?? true;
  const dirty = saved !== undefined && enabled !== saved;

  const handleSave = () => {
    update.mutate(
      { require_kyc: enabled },
      {
        onSuccess: () => {
          setDraft(null);
          setToast({ message: 'Identity verification setting saved.', type: 'success' });
        },
        onError: (error) =>
          setToast({
            message: userFacingError(error, 'Could not save the setting.'),
            type: 'error',
          }),
      }
    );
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
        Identity Verification
      </Text>

      <Toast
        message={toast?.message ?? ''}
        type={toast?.type ?? 'success'}
        visible={toast !== null}
        onHide={() => setToast(null)}
      />

      <Text
        className="mt-4 font-inter-light text-[14px] text-[#0A1F29]"
        style={{ textAlign: 'justify' }}
      >
        When enabled, all community users must upload and have their government-issued ID verified
        before they can access the app.
      </Text>
      <Text
        className="mt-2 font-inter-light text-[14px] text-[#0A1F29]"
        style={{ textAlign: 'justify' }}
      >
        Turning this off allows users to use the app without completing identity verification.
      </Text>

      <View className="flex-1">
        {settings.isPending ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#113E55" />
          </View>
        ) : settings.isError ? (
          <View className="flex-1 justify-center">
            <LoadError message="Couldn't load the setting." onRetry={() => settings.refetch()} />
          </View>
        ) : (
          <View className="mt-14 h-14 flex-row items-center justify-between rounded-[8px] bg-[#EFF1F1] px-4">
            <Text className="font-inter-light text-[14px] text-[#0A1F29]">
              {enabled ? 'Enabled' : 'Disabled'}
            </Text>
            <ToggleSwitch value={enabled} onValueChange={setDraft} />
          </View>
        )}
      </View>

      <View className="items-center" style={{ paddingBottom: BUTTON_MARGIN_BOTTOM + systemBottom }}>
        <Button
          label="Save"
          onPress={handleSave}
          loading={update.isPending}
          disabled={!dirty || settings.isPending}
        />
      </View>
    </SafeAreaView>
  );
}
