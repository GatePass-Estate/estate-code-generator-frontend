import { Pressable, Text, View } from 'react-native';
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
 * Figma filter sheet (10071:11407): a 369px panel with the shared grabber at the
 * top. Content starts 54px down, sections are separated by a 0.5px divider, and
 * tags are 35px tall with 8px between them.
 */
export default function TagFilterSheet({ visible, onClose, sections }: TagFilterSheetProps) {
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      scrimClassName="flex-1 bg-black/40 justify-end"
      panelClassName="bg-[#F6F7F7] rounded-t-[40px] px-[30px]"
      panelStyle={{ height: 369 }}
    >
      <View style={{ paddingTop: 54 }}>
        {sections.map((section, index) => (
          <View
            key={section.title}
            className={index > 0 ? 'border-t-[0.5px] border-[#D3D3D3] mt-[15px] pt-[12px]' : ''}
          >
            <Text
              className={`text-[#878686] font-inter-light text-sm leading-[17px] ${
                index === 0 ? 'mb-[11px]' : 'mb-4'
              }`}
            >
              {section.title}
            </Text>

            <View className="flex-row flex-wrap gap-2">
              {section.options.map((option) => {
                const active = section.selected.includes(option.value);
                return (
                  <Pressable
                    key={option.value}
                    onPress={() => section.onSelect(option.value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`h-[38px] items-center justify-center px-3 ${
                      active ? 'bg-[#CEE5ED]' : 'bg-[#EFF1F1]'
                    }`}
                    style={{ borderRadius: 16 }}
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
      </View>
    </BottomSheet>
  );
}
