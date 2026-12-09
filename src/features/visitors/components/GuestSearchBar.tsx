import { Keyboard, Pressable, Text, View } from 'react-native';
import AppTextInput from '@/src/shared/components/form/AppTextInput';
import { GuestSearchIcon } from '@/src/features/visitors/components/guestIcons';

type GuestSearchBarProps = {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
};

/**
 * Search for My Guests and Subordinates (Figma 10071:11361 / 10071:11332).
 * Full width until something is typed. Then the bar shrinks, gets a 0.5px
 * border and a Cancel button appears; Cancel clears the search.
 * Focusing the empty field alone does not change the layout.
 */
export function GuestSearchBar({ value, onChangeText, placeholder }: GuestSearchBarProps) {
  const active = value.trim().length > 0;

  const cancel = () => {
    Keyboard.dismiss();
    onChangeText('');
  };

  return (
    <View className="mt-5 flex-row items-center gap-3">
      <View
        className={`h-11 min-w-0 flex-1 flex-row items-center rounded-[16px] bg-[#EFF1F1] px-4 ${
          active ? 'border-[0.5px] border-[#113E55]' : ''
        }`}
      >
        <GuestSearchIcon />
        <AppTextInput
          placeholder={placeholder}
          placeholderTextColor="#113E55"
          className="ml-1 flex-1"
          value={value}
          onChangeText={onChangeText}
        />
      </View>
      {active && (
        <Pressable
          onPress={cancel}
          accessibilityRole="button"
          accessibilityLabel="Cancel search"
          className="h-7 w-[66px] items-center justify-center"
        >
          <Text className="font-inter-medium text-[14px] text-[#167A6F]">Cancel</Text>
        </Pressable>
      )}
    </View>
  );
}
