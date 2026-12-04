import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BackHandler,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircleFilledIcon } from '@/src/assets/svgs';
import ActionConfirmModal from '@/src/shared/components/feedback/ActionConfirmModal';
import PromptModal from '@/src/shared/components/feedback/PromptModal';
import ScreenHeader from '@/src/shared/components/layout/ScreenHeader';
import { useAndroidBottomInset } from '@/src/shared/hooks/useAndroidBottomInset';
import { sharedStyles, TAB_BAR_FAB_OVERHANG } from '@/src/shared/theme/styles';
import { useFeatureGate } from '@/src/features/billing/hooks/usePlan';
import { useCreateIncidentReport } from '@/src/features/ai/hooks/operations';
import {
  leaveIncidentReport,
  parseIncidentReportReturnTo,
} from '@/src/features/ai/utils/incidentReportNavigation';
import { useUserStore } from '@/src/store/userStore';
import SecurityTabBar from '@/src/features/scanner/components/SecurityTabBar';
import {
  clearIncidentReportDraft,
  loadIncidentReportDraft,
  saveIncidentReportDraft,
} from '@/src/features/ai/utils/incidentReportDraft';

/** iOS can't present the success modal while the confirm modal is still fading out. */
const CONFIRM_DISMISS_MS = Platform.OS === 'ios' ? 400 : 0;

function parseCategories(value: string | string[] | undefined): string[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
      : [];
  } catch {
    return [];
  }
}

export default function IncidentReportCreateScreen() {
  const router = useRouter();
  const {
    categories: categoryParam,
    customCategory: customCategoryParam,
    returnTo: returnToParam,
  } = useLocalSearchParams<{
    categories?: string;
    customCategory?: string;
    returnTo?: string;
  }>();
  const returnTo = parseIncidentReportReturnTo(returnToParam);
  const categories = useMemo(() => parseCategories(categoryParam), [categoryParam]);
  const customCategory = typeof customCategoryParam === 'string' ? customCategoryParam.trim() : '';
  const role = useUserStore((state) => state.role);
  const userId = useUserStore((state) => state.user_id);
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { tabContentPadding } = useAndroidBottomInset();
  const { requestAccessWhenReady } = useFeatureGate('incident_report', { notice: 'floating' });
  const createReport = useCreateIncidentReport();
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [title, setTitle] = useState('');
  const [narrative, setNarrative] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [successVisible, setSuccessVisible] = useState(false);
  const leftReport = useRef(false);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [error, setError] = useState('');
  const clearedDraft = useRef(false);
  const latestDraft = useRef({ categories, customCategory, title, narrative });
  latestDraft.current = { categories, customCategory, title, narrative };
  const draftReady = useRef(false);
  draftReady.current = draftLoaded;
  const hasDraft = Boolean(title.trim() || narrative.trim());
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    void loadIncidentReportDraft(userId)
      .then((draft) => {
        if (!active || !draft) return;
        setTitle(draft.title);
        setNarrative(draft.narrative);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setDraftLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const saveDraft = useCallback(
    () =>
      saveIncidentReportDraft(userId, {
        categories,
        customCategory,
        title,
        narrative,
      }),
    [categories, customCategory, narrative, title, userId]
  );

  useEffect(() => {
    if (!draftLoaded || clearedDraft.current || !userId) return;
    const timer = setTimeout(() => {
      void saveDraft().catch(() => setError('Unable to save your draft. Please try again.'));
    }, 300);
    return () => clearTimeout(timer);
  }, [draftLoaded, saveDraft, userId]);

  useFocusEffect(
    useCallback(() => {
      return () => {
        if (draftReady.current && !clearedDraft.current && userId) {
          void saveIncidentReportDraft(userId, latestDraft.current).catch(() => undefined);
        }
      };
    }, [userId])
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (
        role !== 'resident' &&
        role !== 'security' &&
        role !== 'admin' &&
        role !== 'primary_admin'
      ) {
        router.replace('/user/report');
        return () => {
          active = false;
        };
      }
      void (async () => {
        const allowed = await requestAccessWhenReady(() => active);
        if (!active) return;
        if (allowed) setCheckingAccess(false);
        else leaveIncidentReport(returnTo, router);
      })();
      return () => {
        active = false;
      };
    }, [requestAccessWhenReady, returnTo, role, router])
  );

  const finishReport = useCallback(() => {
    if (leftReport.current) return;
    leftReport.current = true;
    setSuccessVisible(false);
    leaveIncidentReport(returnTo, router);
  }, [returnTo, router]);

  const requestExit = useCallback(async () => {
    // Report already sent: back acts like "Done" instead of saving a draft.
    if (reportSent) {
      finishReport();
      return;
    }
    if (submitting || !draftLoaded) return;
    if (!userId) {
      setError('Unable to save your draft. Please sign in again.');
      return;
    }
    try {
      await saveDraft();
      router.replace({ pathname: '/user/report/category', params: { returnTo } });
    } catch {
      setError('Unable to save your draft. Please try again.');
    }
  }, [draftLoaded, finishReport, reportSent, returnTo, router, saveDraft, submitting, userId]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        // Back closes an open keyboard first, the way Android does everywhere else.
        if (keyboardOpen) {
          Keyboard.dismiss();
          return true;
        }
        void requestExit();
        return true;
      });
      return () => subscription.remove();
    }, [keyboardOpen, requestExit])
  );

  const requestSubmit = () => {
    if (submitting || checkingAccess || reportSent) return;
    if ((categories.length === 0 && !customCategory) || !title.trim() || !narrative.trim()) {
      setError('Enter a title and details before submitting your report.');
      return;
    }
    setError('');
    setConfirmSubmit(true);
  };

  const submit = async () => {
    if (submitting || checkingAccess || reportSent || !confirmSubmit) return;
    setSubmitting(true);
    setError('');
    try {
      await createReport.mutateAsync({
        title: title.trim(),
        category: categories,
        custom_category: customCategory || null,
        narrative: narrative.trim(),
        occurred_at: new Date().toISOString(),
      });
      clearedDraft.current = true;
      await clearIncidentReportDraft(userId).catch(() => undefined);
      setReportSent(true);
      setConfirmSubmit(false);
      // Let the confirm modal finish dismissing before presenting the success modal.
      if (CONFIRM_DISMISS_MS) {
        await new Promise((resolve) => setTimeout(resolve, CONFIRM_DISMISS_MS));
      }
      if (!leftReport.current) setSuccessVisible(true);
    } catch {
      setConfirmSubmit(false);
      setError('Unable to submit your report. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView
      style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]}
      edges={['top', 'bottom']}
    >
      <Stack.Screen options={{ headerShown: false, gestureEnabled: !hasDraft }} />
      <ScreenHeader
        onBack={() => void requestExit()}
        title="Incident Report"
        titleClassName="font-ubuntu-medium text-[27.34px] leading-[33px] text-[#113E55]"
      />
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            // Same clearance as Active Codes so Submit clears the bottom bar.
            paddingBottom: Math.max(
              tabContentPadding + TAB_BAR_FAB_OVERHANG + 16,
              height * (126 / 847) - insets.bottom
            ),
          }}
        >
          <Text className="mt-[10px] font-inter-medium text-2xs leading-[11px] text-[#878686]">
            Describe your issue
          </Text>
          <TextInput
            value={title}
            onChangeText={(value) => {
              setTitle(value);
              setError('');
            }}
            placeholder="Give a short title of the incident"
            placeholderTextColor="#878686"
            accessibilityLabel="Incident title"
            maxLength={160}
            className="mt-[8px] h-12 rounded-[16px] bg-[#EFF1F1] px-4 font-inter-light text-[14px] text-[#0A1F29]"
          />
          <TextInput
            value={narrative}
            onChangeText={(value) => {
              setNarrative(value);
              setError('');
            }}
            placeholder="Give more details about the incident"
            placeholderTextColor="#878686"
            accessibilityLabel="Incident details"
            maxLength={1000}
            multiline
            textAlignVertical="top"
            className="mt-[16px] h-[289px] rounded-[16px] bg-[#EFF1F1] p-4 font-inter-light text-[14px] leading-[20px] text-[#0A1F29]"
          />
          <Text className="mt-[6px] text-right font-inter-light text-caption leading-[14px] text-[#878686]">
            {narrative.length}/1000
          </Text>
          {error ? (
            <Text className="mt-3 font-inter-regular text-[13px] text-[#B42318]">{error}</Text>
          ) : null}

          <View className="flex-1" />
          <TouchableOpacity
            onPress={requestSubmit}
            disabled={submitting || checkingAccess || !draftLoaded || reportSent}
            accessibilityRole="button"
            className="mx-auto h-[44px] w-[278px] max-w-[80%] items-center justify-center rounded-full bg-primary"
          >
            {submitting ? (
              <CircleLoader size={22} tone="light" />
            ) : (
              <Text className="font-ubuntu-semibold text-[14px] leading-[18px] tracking-[-0.24px] text-[#F6F7F7]">
                Submit
              </Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
      {role === 'security' ? <SecurityTabBar activeTab="report" /> : null}
      <ActionConfirmModal
        visible={confirmSubmit}
        title="Submit Incident Report?"
        message="Send this incident report to your estate administrators?"
        confirmLabel="Submit Report"
        busy={submitting}
        onConfirm={() => void submit()}
        onCancel={() => setConfirmSubmit(false)}
      />
      <PromptModal
        visible={successVisible}
        icon={<CheckCircleFilledIcon size={40} />}
        title="Report Sent"
        message="Your incident report has been submitted. Your estate admins have been notified."
        confirmLabel="Done"
        onConfirm={finishReport}
        onClose={finishReport}
      />
    </SafeAreaView>
  );
}
