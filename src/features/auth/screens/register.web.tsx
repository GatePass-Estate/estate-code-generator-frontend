import { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import Button from '@/src/shared/components/Button';
import images from '@/src/shared/constants/images';
import { sharedStyles } from '@/src/shared/theme/styles';
import SelfRegistrationFormScreen from '@/src/features/auth/screens/register.native';
import { isMobileBrowser, registrationAppLink } from '@/src/features/auth/utils/openInApp';

function tokenFromParams(value?: string | string[]): string {
  const fromParams = Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
  if (fromParams) return fromParams;
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('token') ?? '';
}

/**
 * A registration link opened in a phone's browser. Links normally open the app on their own; when
 * they do not (the app was not asked to take them), this hands over to it. On a computer, or after
 * "Continue in browser", the same registration form works here.
 */
export default function RegisterWebScreen() {
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = tokenFromParams(params.token);
  const [stayInBrowser, setStayInBrowser] = useState(false);

  const onPhone = typeof navigator !== 'undefined' && isMobileBrowser(navigator.userAgent);
  if (!token || !onPhone || stayInBrowser) return <SelfRegistrationFormScreen />;

  return (
    <SafeAreaView
      style={[sharedStyles.container, { backgroundColor: '#F6F7F7', flex: 1 }]}
      edges={['top', 'left', 'right']}
    >
      <View className="flex-1 items-center justify-center px-6">
        <Image
          source={images.logo}
          accessibilityLabel="GatePass"
          resizeMode="contain"
          style={{ width: 88, height: 88, marginBottom: 24 }}
        />
        <Text className="text-center font-ubuntu-semibold text-[21.88px] text-[#113E55]">
          Open GatePass to register
        </Text>
        <Text className="mt-2 text-center font-inter-light text-[14px] text-[#878686]">
          Your estate invited you to register. Continue in the GatePass app.
        </Text>
        <View className="mt-10 items-center gap-4">
          <Button
            label="Open GatePass app"
            onPress={() => {
              window.location.href = registrationAppLink(token);
            }}
          />
          <Button
            label="Continue in browser"
            variant="secondary"
            onPress={() => setStayInBrowser(true)}
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
