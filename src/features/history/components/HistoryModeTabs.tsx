import { Pressable, ScrollView, Text, View } from 'react-native';

export type HistoryMode = 'visitor' | 'resident' | 'subordinate';

const HISTORY_MODE_OPTIONS: readonly { value: HistoryMode; label: string }[] = [
  { value: 'visitor', label: 'Guest History' },
  { value: 'resident', label: 'Resident History' },
  { value: 'subordinate', label: 'Subordinate History' },
];

/** Horizontally scrollable mode tabs for Security Access Log with uniform label typography. */
export default function HistoryModeTabs({
  value,
  onChange,
}: {
  value: HistoryMode;
  onChange: (next: HistoryMode) => void;
}) {
  return (
    <View className="mb-[17px]">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingRight: 20 }}
      >
        {HISTORY_MODE_OPTIONS.map((option) => {
          const active = value === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              className={`rounded-full px-3 py-2 ${active ? 'bg-[#D7E8F0]' : 'bg-white'}`}
            >
              <Text
                numberOfLines={1}
                className={`text-caption font-inter-medium ${
                  active ? 'text-[#113E55]' : 'text-[#878686]'
                }`}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}
