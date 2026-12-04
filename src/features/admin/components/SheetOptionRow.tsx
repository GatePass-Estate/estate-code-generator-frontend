import type { ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import { OptionChevronIcon } from '@/src/features/admin/components/selfRegistrationIcons';

type SheetOptionRowProps = {
  label: string;
  onPress: () => void;
  /** 16px icon shown before the label. */
  icon?: ReactNode;
};

/** One row of an admin option sheet: tinted pill, optional icon, label and chevron. */
export default function SheetOptionRow({ label, onPress, icon }: SheetOptionRowProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="h-12 flex-row items-center justify-between rounded-[16px] bg-[#EFF1F1] px-4 active:opacity-80"
    >
      <View className="flex-row items-center gap-1">
        {icon}
        <Text className="font-inter-light text-[14px] text-[#113E55]">{label}</Text>
      </View>
      <OptionChevronIcon />
    </Pressable>
  );
}
