import { View } from 'react-native';
import BottomSheet from '@/src/shared/components/feedback/BottomSheet';
import SheetOptionRow from '@/src/features/admin/components/SheetOptionRow';

type RegisterUserSheetProps = {
  visible: boolean;
  onClose: () => void;
  onManual: () => void;
  onSelfRegistration: () => void;
  /** Fires after the sheet has fully closed. */
  onDismissed?: () => void;
};

/** "Register User" choice: add someone by hand, or share a self-registration link. */
export default function RegisterUserSheet({
  visible,
  onClose,
  onManual,
  onSelfRegistration,
  onDismissed,
}: RegisterUserSheetProps) {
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
        <SheetOptionRow label="Manual Registration" onPress={onManual} />
        <SheetOptionRow label="Self-Registration Link" onPress={onSelfRegistration} />
      </View>
    </BottomSheet>
  );
}
