import { Image, Text, TouchableOpacity, View } from 'react-native';
import icons from '@/src/shared/constants/icons';
import { IncidentCategoryIcon } from '@/src/features/ai/components/incidents/categoryIcons';
import {
  incidentReportIconCategory,
  incidentReportSentLabel,
  incidentReportTitle,
} from '@/src/features/ai/utils/incidentReportLabel';

type IncidentReportCardReport = {
  title?: string | null;
  custom_category?: string | null;
  category?: string[] | null;
  created_at: string;
};

/** Report list row (Figma 8731:21139 / 8730:18758): category icon circle, title, sent date, chevron. */
export default function IncidentReportCard({
  report,
  onPress,
}: {
  report: IncidentReportCardReport;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      className="h-[67px] flex-row items-center justify-between rounded-[16px] border-[0.4px] border-accent px-4"
    >
      <View className="mr-2 h-8 w-8 items-center justify-center rounded-full bg-accent">
        <IncidentCategoryIcon category={incidentReportIconCategory(report)} size={22} />
      </View>
      <View className="min-w-0 flex-1 pr-3">
        <Text
          numberOfLines={1}
          className="text-[14px] leading-[17px] text-[#0A1F29] font-inter-light"
        >
          {incidentReportTitle(report)}
        </Text>
        <Text
          numberOfLines={1}
          className="mt-[4px] text-caption leading-[14px] text-[#878686] font-inter-regular"
        >
          {incidentReportSentLabel(report.created_at)}
        </Text>
      </View>
      <Image source={icons.slideUp} style={{ width: 16, height: 16 }} resizeMode="contain" />
    </TouchableOpacity>
  );
}
