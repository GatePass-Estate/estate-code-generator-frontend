import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, Share, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack } from 'expo-router';
import * as Clipboard from 'expo-clipboard';
import Back from '@/src/shared/components/navigation/Back';
import Button, { BUTTON_MARGIN_BOTTOM } from '@/src/shared/components/Button';
import LoadError from '@/src/shared/components/feedback/LoadError';
import { CopiedToast } from '@/src/shared/components/feedback/CopiedToast';
import { Toast, type ToastType } from '@/src/shared/components/feedback/Toast';
import { PAGE_BACK_TO_TITLE_GAP_CLASS } from '@/src/shared/components/layout/ScreenHeader';
import images from '@/src/shared/constants/images';
import { sharedStyles } from '@/src/shared/theme/styles';
import { cn } from '@/src/shared/utils/cn';
import { formatDateWithOrdinal, parseLogDate } from '@/src/shared/utils/schedule';
import { userFacingError } from '@/src/shared/services/api/errors';
import { useAndroidBottomInset } from '@/src/shared/hooks/useAndroidBottomInset';
import { useRegistrationLink } from '@/src/features/admin/hooks/useRegistrationLinks';
import { buildRegistrationUrl } from '@/src/features/admin/services/registrationLinks';
import { LinkCopyIcon, LinkTrashIcon } from '@/src/features/admin/components/selfRegistrationIcons';

const DESCRIPTION_LEAD = 'Generate a registration link to share with new community members.';
const DESCRIPTION_BODY =
  'Anyone with the link can submit a registration request, which an admin must review and approve before the user is added to the community.';

/** Admin → Register User → Self-Registration Link: one shareable link per estate. */
export default function SelfRegistrationScreen() {
  const { systemBottom } = useAndroidBottomInset();
  const { link, isLoading, isError, refetch, generate, revoke } = useRegistrationLink();
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    []
  );

  const url = link ? buildRegistrationUrl(link.token) : '';
  const createdOn = link ? formatDateWithOrdinal(parseLogDate(link.created_at)) : '';

  const showError = (error: unknown, fallback: string) =>
    setToast({ message: userFacingError(error, fallback), type: 'error' });

  const handleGenerate = () => {
    generate.mutate(undefined, {
      onError: (error) => showError(error, 'Could not generate the registration link.'),
    });
  };

  const handleCopy = async () => {
    if (!url) return;
    await Clipboard.setStringAsync(url);
    setCopied(true);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopied(false), 1600);
  };

  const handleShare = async () => {
    if (!url) return;
    try {
      await Share.share({ message: url });
    } catch {
      // The share sheet failing to open is not worth interrupting the admin for.
    }
  };

  const handleRevoke = () => {
    if (!link) return;
    Alert.alert(
      'Delete registration link?',
      'People who have this link will no longer be able to submit a registration request.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            revoke.mutate(link.id, {
              onError: (error) => showError(error, 'Could not delete the registration link.'),
            }),
        },
      ]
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
        className={cn('ml-[2px] font-ubuntu-semibold text-[#113E55]', PAGE_BACK_TO_TITLE_GAP_CLASS)}
        style={{ fontSize: 21.88, lineHeight: 26 }}
      >
        Self-Registration
      </Text>

      <Text
        className="mt-4 font-inter-light text-[14px] text-[#0A1F29]"
        style={{ textAlign: 'justify' }}
      >
        {DESCRIPTION_LEAD}
      </Text>
      <Text
        className="mt-2 font-inter-light text-[14px] text-[#0A1F29]"
        style={{ textAlign: 'justify' }}
      >
        {DESCRIPTION_BODY}
      </Text>

      <CopiedToast visible={copied} />
      <Toast
        message={toast?.message ?? ''}
        type={toast?.type ?? 'error'}
        visible={toast !== null}
        onHide={() => setToast(null)}
      />

      <View className="flex-1">
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator color="#113E55" />
          </View>
        ) : isError ? (
          <View className="flex-1 justify-center">
            <LoadError message="Couldn't load the registration link." onRetry={() => refetch()} />
          </View>
        ) : link ? (
          <View className="mt-5 flex-row items-center justify-between gap-[50px] rounded-[16px] bg-white px-[18px] py-4">
            <View className="flex-1 gap-1">
              <Text numberOfLines={1} className="font-inter-medium text-[8.96px] text-[#878686]">
                {createdOn}
              </Text>
              <Pressable
                onPress={handleCopy}
                accessibilityRole="button"
                accessibilityLabel="Copy registration link"
                className="flex-row items-center gap-1"
              >
                <Text
                  numberOfLines={1}
                  ellipsizeMode="tail"
                  className="shrink font-inter-light text-[14px] text-[#167A6F]"
                >
                  {url}
                </Text>
                <LinkCopyIcon />
              </Pressable>
            </View>
            <Pressable
              onPress={handleRevoke}
              disabled={revoke.isPending}
              accessibilityRole="button"
              accessibilityLabel="Delete registration link"
              hitSlop={12}
              style={{ opacity: revoke.isPending ? 0.4 : 1 }}
            >
              <LinkTrashIcon />
            </Pressable>
          </View>
        ) : (
          <View className="flex-1 items-center justify-center" pointerEvents="none">
            <Image
              source={images.ghostImg}
              style={{ width: 201, height: 221, opacity: 0.5, resizeMode: 'contain' }}
            />
          </View>
        )}
      </View>

      {!isLoading && !isError ? (
        <View
          className="items-center"
          style={{ paddingBottom: BUTTON_MARGIN_BOTTOM + systemBottom }}
        >
          {link ? (
            <Button label="Share Link" onPress={handleShare} />
          ) : (
            <Button label="Generate Link" onPress={handleGenerate} loading={generate.isPending} />
          )}
        </View>
      ) : null}
    </SafeAreaView>
  );
}
