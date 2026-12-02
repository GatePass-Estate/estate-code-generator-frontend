import { Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, View } from 'react-native';
import Back from '@/src/shared/components/navigation/Back';
import { PAGE_BACK_TO_TITLE_GAP_CLASS } from '@/src/shared/components/layout/ScreenHeader';
import RegistrationRequestsList from '@/src/features/admin/components/RegistrationRequestsList';
import { sharedStyles } from '@/src/shared/theme/styles';
import { cn } from '@/src/shared/utils/cn';

/** Registration requests on their own page, for links opened outside the Users screen. */
export default function RegistrationRequestsScreen() {
  return (
    <SafeAreaView
      style={[
        sharedStyles.container,
        sharedStyles.modalContainer,
        { backgroundColor: '#F6F7F7', flex: 1 },
      ]}
      edges={['top', 'left', 'right']}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <Back type="short-arrow" showText={false} showBorder />

      <Text
        numberOfLines={1}
        className={cn('ml-[2px] font-ubuntu-medium text-[#113E55]', PAGE_BACK_TO_TITLE_GAP_CLASS)}
        style={{ fontSize: 27.34, lineHeight: 33 }}
      >
        Registration Requests
      </Text>
      <Text className="ml-[2px] mt-2 font-inter-light text-[14px] leading-[17px] text-[#878686]">
        People who registered through your link. Approve to add them to your estate.
      </Text>

      <View className="flex-1">
        <RegistrationRequestsList />
      </View>
    </SafeAreaView>
  );
}
