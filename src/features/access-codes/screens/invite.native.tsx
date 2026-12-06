import { useGoBack } from '@/src/shared/hooks/useGoBack';
import { View, Text, Share, Alert, Image, Pressable, ScrollView, BackHandler } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Stack, router, useNavigation } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import Back from '@/src/shared/components/navigation/Back';
import { sharedStyles } from '@/src/shared/theme/styles';
import icons from '@/src/shared/constants/icons';
import Button, { BUTTON_MARGIN_BOTTOM } from '@/src/shared/components/Button';
import BrandedQRCode from '@/src/shared/components/BrandedQRCode';
import { CopiedToast } from '@/src/shared/components/feedback/CopiedToast';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInvite } from '@/src/features/access-codes/hooks/useInvite';
import { useSendCodeToEmail, useVisitorCodeDetails } from '@/src/features/access-codes/hooks/codes';
import { useMyGuestsInfinite } from '@/src/features/visitors/hooks/guests';
import {
  listRememberedGuests,
  listRememberedSubordinates,
} from '@/src/features/visitors/utils/guestFlags';
import { normalizePersonName } from '@/src/features/history/utils/visitorLogKind';
import { errorStatus, userFacingError } from '@/src/shared/services/api/errors';
import { useUserStore } from '@/src/store/userStore';

const GUEST_EMAIL_LOOKUP_PAGE = 50;
/** Server hard-cap for POST /codeservice/{code}/share. */
const MAX_EMAIL_SHARES = 3;

function DetailRow({
  label,
  value,
  truncate = false,
}: {
  label: string;
  value: string | null | undefined;
  truncate?: boolean;
}) {
  return (
    <View className="flex-row items-center justify-between rounded-2xl bg-white px-4 py-3">
      <Text className="text-sm font-inter-medium text-[#878686]">{label}</Text>
      <Text
        className={`${truncate ? 'max-w-[65%]' : ''} text-right text-sm font-inter-light text-[#878686]`}
        numberOfLines={truncate ? 1 : 2}
        ellipsizeMode={truncate ? 'tail' : undefined}
      >
        {value ?? ''}
      </Text>
    </View>
  );
}

export default function InvitePage() {
  const goBack = useGoBack();
  const navigation = useNavigation();
  const leavingRef = useRef(false);
  const {
    name,
    code,
    date,
    timeframe,
    address,
    email: emailParam,
    initialEmailShareCount,
    fromScreen,
    returnTo,
    cancelText,
    cancelInvite,
    shareMessage,
  } = useInvite({
    onCancelled: () => leaveInvite(),
    onCancelFailed: () =>
      Alert.alert(
        'Could not cancel invite',
        'The code is still active. Check your connection and try again.'
      ),
  });
  const [showCopiedToast, setShowCopiedToast] = useState(false);
  const [emailShareCount, setEmailShareCount] = useState(initialEmailShareCount);
  const copiedToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();
  const sendCodeToEmail = useSendCodeToEmail();
  /** Opened from Home code card — normal stack back is fine. Create flow must exit the form stack. */
  const isCreateFlow = fromScreen !== 'home';

  const userId = useUserStore((s) => s.user_id);
  // Read-only lookup from active/upcoming code lists — never call validateCode here.
  const codeDetails = useVisitorCodeDetails(code, userId);
  const codeGuestEmail = codeDetails.data?.guest_email?.trim() || '';
  const codeShareCount =
    typeof codeDetails.data?.email_share_count === 'number'
      ? codeDetails.data.email_share_count
      : null;

  useEffect(() => {
    if (codeShareCount != null) {
      setEmailShareCount(codeShareCount);
      return;
    }
    setEmailShareCount(initialEmailShareCount);
  }, [codeShareCount, initialEmailShareCount]);

  // Re-share from Home often omits email in the route (list payloads skip it). Fall back to guest book.
  const needsEmailLookup = !emailParam && !codeGuestEmail && Boolean(name);
  const guestsLookup = useMyGuestsInfinite(GUEST_EMAIL_LOOKUP_PAGE, {
    enabled: needsEmailLookup,
  });
  const {
    data: guestsLookupData,
    hasNextPage: guestsLookupHasNextPage,
    isFetchingNextPage: guestsLookupFetchingNextPage,
    isError: guestsLookupError,
    fetchNextPage: fetchNextGuestsLookupPage,
  } = guestsLookup;

  useEffect(() => {
    if (!needsEmailLookup) return;
    if (guestsLookupHasNextPage && !guestsLookupFetchingNextPage && !guestsLookupError) {
      void fetchNextGuestsLookupPage();
    }
  }, [
    needsEmailLookup,
    guestsLookupHasNextPage,
    guestsLookupFetchingNextPage,
    guestsLookupError,
    guestsLookupData,
    fetchNextGuestsLookupPage,
  ]);

  const email = useMemo(() => {
    // Prefer the email stored on the code — POST /share emails that address only.
    if (codeGuestEmail) return codeGuestEmail;
    if (emailParam) return emailParam;
    const needle = normalizePersonName(Array.isArray(name) ? name[0] : name);
    if (!needle) return '';

    const fromApi = guestsLookupData?.pages.flatMap((page) => page.items) ?? [];
    const remembered = [...listRememberedSubordinates(), ...listRememberedGuests()];
    for (const guest of [...fromApi, ...remembered]) {
      if (!guest?.id || guest.is_deleted) continue;
      if (normalizePersonName(guest.guest_name) !== needle) continue;
      const found = guest.email?.trim();
      if (found) return found;
    }
    return '';
  }, [codeGuestEmail, emailParam, guestsLookupData, name]);

  // Only hide the mail icon when the server explicitly returned an empty/null guest_email on the code row.
  const serverConfirmedNoEmail = Boolean(
    codeDetails.data && 'guest_email' in codeDetails.data && !codeGuestEmail
  );
  const canEmailCode =
    emailShareCount < MAX_EMAIL_SHARES &&
    !serverConfirmedNoEmail &&
    Boolean(codeGuestEmail || emailParam);

  useEffect(() => {
    return () => {
      if (copiedToastTimer.current) clearTimeout(copiedToastTimer.current);
    };
  }, []);

  /**
   * After generating a code, leave the Add Guest / Duration stack entirely.
   * Back / swipe / Android hardware back must not reopen those screens.
   */
  const leaveInvite = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;

    if (!isCreateFlow) {
      if (router.canGoBack()) {
        goBack();
        return;
      }
      router.replace('/user');
      return;
    }

    if (returnTo === 'upcoming') {
      router.replace({
        pathname: '/user/history',
        params: { tab: 'upcoming' },
      });
      return;
    }

    router.replace('/user');
  }, [goBack, isCreateFlow, returnTo]);

  // iOS swipe-back and Android system back would otherwise pop to Set Duration / Add Guest.
  useEffect(() => {
    if (!isCreateFlow) return;

    const unsub = navigation.addListener(
      'beforeRemove' as never,
      (e: { preventDefault: () => void }) => {
        if (leavingRef.current) return;
        e.preventDefault();
        leaveInvite();
      }
    );

    const hardware = BackHandler.addEventListener('hardwareBackPress', () => {
      leaveInvite();
      return true;
    });

    return () => {
      unsub();
      hardware.remove();
    };
  }, [isCreateFlow, leaveInvite, navigation]);

  const copyToClipboard = useCallback(async () => {
    if (!code) return;
    await Clipboard.setStringAsync(code);
    setShowCopiedToast(true);
    if (copiedToastTimer.current) clearTimeout(copiedToastTimer.current);
    copiedToastTimer.current = setTimeout(() => setShowCopiedToast(false), 1600);
  }, [code]);

  const handleShare = async () => {
    try {
      await Share.share({ message: shareMessage() });
    } catch {
      Alert.alert('Failed to share');
    }
  };

  const handleEmailCode = async () => {
    if (!code || emailShareCount >= MAX_EMAIL_SHARES || serverConfirmedNoEmail) return;
    if (!(codeGuestEmail || emailParam)) return;
    try {
      const result = await sendCodeToEmail.mutateAsync(code);
      if (result?.shared === false) {
        Alert.alert('Could not email code', 'The email could not be queued. Please try again.');
        return;
      }
      const nextCount =
        typeof result?.email_share_count === 'number'
          ? result.email_share_count
          : emailShareCount + 1;
      setEmailShareCount(nextCount);
      Alert.alert('Sent', 'The access code was emailed to the guest.');
    } catch (error) {
      const status = errorStatus(error);
      // 400 = share limit reached — hide the icon so they can't keep retrying.
      if (status === 400) {
        setEmailShareCount(MAX_EMAIL_SHARES);
        Alert.alert(
          'Could not email code',
          'This code has already been emailed the maximum of 3 times.'
        );
        return;
      }
      if (status === 404) {
        Alert.alert(
          'Could not email code',
          'This access code could not be found. It may have expired or been cancelled.'
        );
        return;
      }
      if (status === 422) {
        Alert.alert(
          'Could not email code',
          'This access code has no guest email on file. Create a new code with an email to enable sharing.'
        );
        return;
      }
      Alert.alert('Could not email code', userFacingError(error, 'Please try again later.'));
    }
  };

  return (
    <SafeAreaView
      style={[sharedStyles.container, sharedStyles.modalContainer, { backgroundColor: '#F6F7F7' }]}
      edges={['top']}
    >
      <Stack.Screen
        options={{
          headerShown: false,
          headerShadowVisible: false,
          // Create flow: no swipe back into Duration / Add Guest.
          gestureEnabled: !isCreateFlow,
        }}
      />

      <CopiedToast visible={showCopiedToast} />

      <View className="flex-row items-center justify-between pr-4">
        <Back type="short-arrow" onPress={leaveInvite} />
        {canEmailCode ? (
          <Pressable
            onPress={() => void handleEmailCode()}
            disabled={sendCodeToEmail.isPending}
            accessibilityRole="button"
            accessibilityLabel="Send code to guest email"
            className="h-10 w-10 items-center justify-center"
          >
            <Feather name="mail" size={22} color="#113E55" />
          </Pressable>
        ) : (
          <View className="h-10 w-10" />
        )}
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: BUTTON_MARGIN_BOTTOM + insets.bottom }}
      >
        <View className="items-center mt-8 gap-4">
          <BrandedQRCode
            value={code}
            size={220}
            backgroundColor="#F6F7F7"
            accessibilityLabel="Guest invite QR code"
          />

          <Pressable
            onPress={copyToClipboard}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Copy access code"
            className="flex-row items-center gap-1"
          >
            <Text className="text-[23.04px] font-ubuntu-extrabold text-primary tracking-[10px] ">
              {code.toUpperCase()}
            </Text>
            <Image source={icons.copyIcon} style={{ width: 16, height: 16 }} />
          </Pressable>
        </View>

        <View className="mt-10 mx-[17px] h-px bg-orange opacity-40" />

        <View className="mt-[17.5px] gap-1.5">
          <DetailRow label="Name" value={name as string} />
          <DetailRow label="Destination" value={address as string} truncate />
          <DetailRow label="Date" value={date as string} />
          <DetailRow label="Duration" value={timeframe as string} />
          {email ? <DetailRow label="Email" value={email} /> : null}
          <DetailRow label="Access Code" value={code.toUpperCase()} />
        </View>

        <View className="mt-11 items-center gap-2">
          <Button label="Share Invite" size="lg" onPress={handleShare} />
          <Button
            label={cancelText}
            variant="secondary"
            size="lg"
            onPress={() => cancelInvite(code)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
