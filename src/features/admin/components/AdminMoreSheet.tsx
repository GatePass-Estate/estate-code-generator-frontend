import { Image, View } from 'react-native';
import BottomSheet from '@/src/shared/components/feedback/BottomSheet';
import SheetOptionRow from '@/src/features/admin/components/SheetOptionRow';
import {
  CommunityHistoryIcon,
  KycSettingsIcon,
  RegistrationRequestsIcon,
} from '@/src/features/admin/components/adminToolsIcons';
import shieldIcon from '@/src/assets/icons/admin-incident-shield.png';

type AdminMoreSheetProps = {
  visible: boolean;
  onClose: () => void;
  onIncidentReport: () => void;
  onCommunityHistory: () => void;
  onRegistrationRequests: () => void;
  onKycSettings: () => void;
  /** KYC Settings changes the estate for everyone, so only the primary admin sees it. */
  showKycSettings: boolean;
  /** Fires after the sheet has fully closed. */
  onDismissed?: () => void;
};

/** Admin Tools → More: the less-used tools, kept off the main tile row. */
export default function AdminMoreSheet({
  visible,
  onClose,
  onIncidentReport,
  onCommunityHistory,
  onRegistrationRequests,
  onKycSettings,
  showKycSettings,
  onDismissed,
}: AdminMoreSheetProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onDismissed={onDismissed}
      scrimClassName="flex-1 bg-black/40 justify-end"
      panelClassName="bg-[#F6F7F7] rounded-t-[40px] px-5"
      panelStyle={{ minHeight: 406 }}
    >
      <View className="mt-[54px] gap-4">
        <SheetOptionRow
          label="Incident Report"
          onPress={onIncidentReport}
          icon={
            <Image source={shieldIcon} style={{ width: 16, height: 16 }} resizeMode="contain" />
          }
        />
        <SheetOptionRow
          label="Community History"
          onPress={onCommunityHistory}
          icon={<CommunityHistoryIcon />}
        />
        <SheetOptionRow
          label="Registration Requests"
          onPress={onRegistrationRequests}
          icon={<RegistrationRequestsIcon />}
        />
        {showKycSettings ? (
          <SheetOptionRow label="KYC Settings" onPress={onKycSettings} icon={<KycSettingsIcon />} />
        ) : null}
      </View>
    </BottomSheet>
  );
}
