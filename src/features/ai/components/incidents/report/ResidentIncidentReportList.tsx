import { useGoBack } from '@/src/shared/hooks/useGoBack';
import { useCallback, useState } from 'react';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { BackHandler, Platform, RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ScreenHeader from '@/src/shared/components/layout/ScreenHeader';
import { CircleLoader } from '@/src/shared/components/feedback/ScreenLoading';
import IncidentReportCard from '@/src/features/ai/components/incidents/report/IncidentReportCard';
import { useFeatureGate } from '@/src/features/billing/hooks/usePlan';
import { useManagedIncidentReports } from '@/src/features/ai/hooks/operations';
import {
  leaveIncidentReport,
  parseIncidentReportReturnTo,
} from '@/src/features/ai/utils/incidentReportNavigation';
import { useAndroidBottomInset } from '@/src/shared/hooks/useAndroidBottomInset';
import { sharedStyles, TAB_BAR_FAB_OVERHANG } from '@/src/shared/theme/styles';

type DetailPath = '/incident-report/[id]' | '/user/report/mine/[id]';

/**
 * The resident's own incident reports. Two routes share it: the shared incident-report list and
 * the user "mine" list. The title and the detail route stay with the caller.
 */
export default function ResidentIncidentReportList({
  title,
  detailPath,
}: {
  title: string;
  detailPath: DetailPath;
}) {
  const goBack = useGoBack();
  const router = useRouter();
  const { returnTo: returnToParam } = useLocalSearchParams<{ returnTo?: string }>();
  const returnTo = parseIncidentReportReturnTo(returnToParam);
  const { tabContentPadding } = useAndroidBottomInset();
  const { requestAccessWhenReady } = useFeatureGate('incident_report', { notice: 'floating' });
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [accessReady, setAccessReady] = useState(false);
  const reportsQuery = useManagedIncidentReports('mine', accessReady);
  const reports = reportsQuery.data ?? [];
  const loading = accessReady && reportsQuery.isLoading;
  const [refreshing, setRefreshing] = useState(false);
  const error = reportsQuery.isError ? 'Unable to load your reports. Pull down to try again.' : '';

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      goBack();
      return;
    }
    leaveIncidentReport(returnTo, router);
  }, [goBack, returnTo, router]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        handleBack();
        return true;
      });
      return () => subscription.remove();
    }, [handleBack])
  );

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void (async () => {
        const allowed = await requestAccessWhenReady(() => active);
        if (!active) return;
        if (allowed) {
          setCheckingAccess(false);
          setAccessReady(true);
        } else {
          handleBack();
        }
      })();
      return () => {
        active = false;
      };
    }, [handleBack, requestAccessWhenReady])
  );

  return (
    <SafeAreaView style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]} edges={['top']}>
      <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />
      <ScreenHeader
        onBack={handleBack}
        title={title}
        subtitle="View all reports observed in your space."
        titleClassName="font-ubuntu-medium text-[27.34px] leading-[33px] text-[#113E55]"
        subtitleClassName="text-[14px] leading-[17px] text-[#878686]"
      />
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingBottom: tabContentPadding + TAB_BAR_FAB_OVERHANG + 16,
        }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void reportsQuery.refetch().finally(() => setRefreshing(false));
            }}
          />
        }
      >
        <View className="mt-[36px] mx-[9px] gap-[1px]">
          {checkingAccess || loading ? (
            <View className="items-center py-6">
              <CircleLoader size={36} />
            </View>
          ) : null}
          {!loading && error ? (
            <Text className="text-[13px] leading-[18px] text-[#B42318] font-inter-regular">
              {error}
            </Text>
          ) : null}
          {!loading && !error && reports.length === 0 ? (
            <Text className="text-[13px] leading-[18px] text-[#878686] font-inter-regular">
              You have not submitted any reports yet.
            </Text>
          ) : null}
          {reports.map((report) => (
            <IncidentReportCard
              key={report.id}
              report={report}
              onPress={() =>
                router.push({
                  pathname: detailPath,
                  params: { id: report.id, returnTo },
                })
              }
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
