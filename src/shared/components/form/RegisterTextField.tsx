import { Platform, Text, TextInput, View, type TextInputProps } from 'react-native';
import { sharedStyles } from '@/src/shared/theme/styles';

/**
 * Web only. Browsers draw their own focus ring (the field's styling already shows its state), and
 * iPhone Safari zooms the page into any field under 16px, so web fields use 16px.
 */
const WEB_FIELD_STYLE =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0, fontSize: 16 } as object)
    : null;

/** Figma 5056:3714 — empty #EFF1F1, filled #F6F7F7+#CEE5ED, error 5056:3716. */
export default function RegisterTextField({
  label,
  error,
  style,
  value,
  ...props
}: TextInputProps & { label: string; error?: string }) {
  const filled = String(value ?? '').length > 0;

  return (
    <View className="mb-4">
      <Text
        style={[
          sharedStyles.registrationLabel,
          error
            ? sharedStyles.registrationLabelError
            : filled
              ? sharedStyles.registrationLabelFilled
              : null,
        ]}
      >
        {label}
      </Text>
      <TextInput
        value={value}
        placeholderTextColor={error ? '#C40707' : '#878686'}
        style={[
          sharedStyles.registrationInput,
          filled && !error ? sharedStyles.registrationInputFilled : null,
          error ? sharedStyles.registrationInputError : null,
          WEB_FIELD_STYLE,
          style,
        ]}
        {...props}
      />
      {!!error && (
        <Text className="mt-1.5 font-inter-regular text-[11px]" style={{ color: '#E30404' }}>
          {error}
        </Text>
      )}
    </View>
  );
}
