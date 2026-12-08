import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomSheet from '@/src/shared/components/feedback/BottomSheet';

export type TagOption = { label: string; value: string };

export type TagSection = {
  title: string;
  options: TagOption[];
  selected: string[];
  /** The caller decides whether a tap adds, removes or replaces the selection. */
  onSelect: (value: string) => void;
};

type TagFilterSheetProps = {
  visible: boolean;
  onClose: () => void;
  sections: TagSection[];
};

/**
 * Bottom sheet of pill-shaped options, one or more sections. Used for the
 * broadcast list filters and the viewers sort. Sections stay open while the
 * admin changes them, so several options can be set in one visit.
 */
export default function TagFilterSheet({ visible, onClose, sections }: TagFilterSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrimClassName="flex-1 bg-black/40 justify-end"
      panelClassName="bg-[#F6F7F7] rounded-t-[40px] px-[30px]"
      panelStyle={{ paddingBottom: insets.bottom + 32, paddingTop: 48 }}
    >
      {sections.map((section, index) => (
        <View
          key={section.title}
          className={index > 0 ? 'border-t-[0.5px] border-[#D3D3D3] pt-4 mt-4' : ''}
        >
          <Text className="text-[#878686] font-inter-light text-sm mb-4">{section.title}</Text>

          <View className="flex-row flex-wrap gap-3">
            {section.options.map((option) => {
              const active = section.selected.includes(option.value);
              return (
                <Pressable
                  key={option.value}
                  onPress={() => section.onSelect(option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  className={`rounded-[16px] px-3 py-3 ${active ? 'bg-[#CEE5ED]' : 'bg-[#EFF1F1]'}`}
                >
                  <Text
                    className={`font-inter-regular text-[11.2px] ${
                      active ? 'text-[#113E55]' : 'text-[#878686]'
                    }`}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </BottomSheet>
  );
}
