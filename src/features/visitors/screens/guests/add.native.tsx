import { useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Alert,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import AppTextInput from '@/src/shared/components/form/AppTextInput';
import BottomSheet from '@/src/shared/components/feedback/BottomSheet';
import { Stack, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAddGuest } from '@/src/features/visitors/hooks/useAddGuest';
import {
  GENDER_OPTIONS,
  RELATIONSHIP_OPTIONS,
  SAVE_TARGET_OPTIONS,
  type GuestSaveTarget,
} from '@/src/features/visitors/utils/addGuestForm';
import { sharedStyles } from '@/src/shared/theme/styles';
import { useAndroidBottomInset } from '@/src/shared/hooks/useAndroidBottomInset';
import { CheckRingIcon, ExpandMoreIcon } from '@/src/assets/svgs';
import Button, { BUTTON_MARGIN_BOTTOM } from '@/src/shared/components/Button';
import { PlanNoticeSlot } from '@/src/features/billing/components/FreePlanNotice';
import ScreenHeader from '@/src/shared/components/layout/ScreenHeader';
import HeaderActions from '@/src/features/dashboard/components/HeaderActions';
import { useFeatureGate } from '@/src/features/billing/hooks/usePlan';

function showError(message: string) {
  Alert.alert('Error', message);
}

const AddGuestMobile = () => {
  const { tabContentPadding } = useAndroidBottomInset();
  const { isSubordinate: isSubordinateParam } = useLocalSearchParams<{
    isSubordinate?: string;
  }>();
  const initialSaveTarget: GuestSaveTarget = isSubordinateParam === 'true' ? 'subordinate' : 'none';
  const scrollRef = useRef<ScrollView>(null);
  const [genderSheetVisible, setGenderSheetVisible] = useState(false);
  const [relationshipSheetVisible, setRelationshipSheetVisible] = useState(false);
  const [saveTargetSheetVisible, setSaveTargetSheetVisible] = useState(false);
  const saveGuestGate = useFeatureGate('guest_management');
  const {
    name: guestName,
    setName: setGuestName,
    email,
    setEmail,
    notes,
    setNotes,
    gender,
    setGender,
    genderLabel,
    relationship,
    setRelationship,
    relationshipLabel,
    saveTarget,
    setSaveTarget,
    saveTargetLabel,
    saveToList,
    saving: savingGuest,
    continueToDuration,
  } = useAddGuest({
    platform: 'native',
    onError: showError,
    initialSaveTarget,
  });

  function handleContinue() {
    if (saveToList && !saveGuestGate.requestAccess()) return;
    void continueToDuration();
  }

  function handleNotesFocus() {
    // Notes sits low on the form; wait for the keyboard, then bring it into view.
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 250);
  }

  function selectSaveTarget(next: GuestSaveTarget) {
    if (next !== 'none' && !saveGuestGate.requestAccess()) return;
    setSaveTarget(next);
    setSaveTargetSheetVisible(false);
  }

  return (
    <SafeAreaView
      style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]}
      edges={['top', 'left', 'right']}
    >
      <Stack.Screen options={{ headerShown: false }} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
      >
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{
            flexGrow: 1,
            paddingBottom: tabContentPadding + 24,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
        >
          <ScreenHeader
            title="Add Guest"
            subtitle="Fill in your guest information"
            actions={<HeaderActions />}
            subtitleClassName="text-[#878686]"
            containerClassName="mb-[19px]"
          />

          <View style={{ gap: 19 }}>
            <View className="gap-2">
              <Text className="text-2xs font-inter-medium text-[#878686]">Name</Text>
              <AppTextInput
                className="h-14 rounded-[16px] bg-[#EFF1F1] px-4"
                placeholder="Enter Guest Name..."
                value={guestName}
                onChangeText={setGuestName}
              />
            </View>

            <View className="gap-2">
              <Text className="text-2xs font-inter-medium text-[#878686]">Gender</Text>
              <Pressable
                onPress={() => setGenderSheetVisible(true)}
                className="flex-row items-center justify-between rounded-[16px] bg-[#EFF1F1] px-4 py-4"
              >
                <Text
                  className={`text-sm font-inter-light ${genderLabel ? 'text-primary' : 'text-[#878686]'}`}
                >
                  {genderLabel ?? 'Select the gender of your guest'}
                </Text>
                <ExpandMoreIcon width={24} height={24} color="#9B9797" />
              </Pressable>
            </View>

            <View className="gap-2">
              <Text className="text-2xs font-inter-medium text-[#878686]">
                Email Address (Optional)
              </Text>
              <AppTextInput
                className="h-14 rounded-[16px] bg-[#EFF1F1] px-4"
                placeholder="Enter user email address"
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
              />
            </View>

            <View className="gap-2">
              <Text className="text-2xs font-inter-medium text-[#878686]">Relationship</Text>
              <Pressable
                onPress={() => setRelationshipSheetVisible(true)}
                className="flex-row items-center justify-between rounded-[16px] bg-[#EFF1F1] px-4 py-4"
              >
                <Text
                  className={`text-sm font-inter-light ${relationshipLabel ? 'text-primary' : 'text-[#878686]'}`}
                >
                  {relationshipLabel ?? 'Select the relationship with your guest'}
                </Text>
                <ExpandMoreIcon width={24} height={24} color="#9B9797" />
              </Pressable>
            </View>

            <View className="gap-2">
              <Text className="text-2xs font-inter-medium text-[#878686]">
                Additional Notes (Optional)
              </Text>
              <AppTextInput
                className="min-h-[96px] rounded-[16px] bg-[#EFF1F1] px-4 py-3"
                placeholder="Add a note for security..."
                multiline
                textAlignVertical="top"
                value={notes}
                onChangeText={setNotes}
                onFocus={handleNotesFocus}
              />
            </View>

            <View className="gap-2">
              <Text className="text-2xs font-inter-medium text-[#878686]">Save to</Text>
              <Pressable
                onPress={() => setSaveTargetSheetVisible(true)}
                className="flex-row items-center justify-between rounded-[16px] bg-[#EFF1F1] px-4 py-4"
              >
                <Text className="text-sm font-inter-light text-primary">
                  {saveTargetLabel ?? 'Do not save to a list'}
                </Text>
                <ExpandMoreIcon width={24} height={24} color="#9B9797" />
              </Pressable>
            </View>
          </View>

          <View className="mt-[90px] items-center" style={{ paddingBottom: BUTTON_MARGIN_BOTTOM }}>
            <PlanNoticeSlot {...saveGuestGate.noticeProps}>
              <Button label="Continue" loading={savingGuest} onPress={handleContinue} />
            </PlanNoticeSlot>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheet
        visible={genderSheetVisible}
        onClose={() => setGenderSheetVisible(false)}
        scrimClassName="flex-1 justify-end bg-black/30"
        panelClassName="rounded-t-[40px] bg-[#F6F7F7] pb-10"
      >
        <View className="px-5 pb-4 pt-4">
          <Text className="mb-6 text-center text-heading-sm font-ubuntu-semibold text-primary">
            Gender
          </Text>
          <View className="gap-2">
            {GENDER_OPTIONS.map((option) => {
              const selected = gender === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    setGender(option.value);
                    setGenderSheetVisible(false);
                  }}
                  className="h-12 w-full flex-row items-center justify-between rounded-2xl bg-[#EFF1F1] px-4"
                >
                  <Text className="text-sm font-inter-light text-primary">{option.label}</Text>
                  {selected ? (
                    <View className="h-6 w-6 items-center justify-center">
                      <CheckRingIcon />
                    </View>
                  ) : (
                    <View className="h-6 w-6" />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={relationshipSheetVisible}
        onClose={() => setRelationshipSheetVisible(false)}
        scrimClassName="flex-1 justify-end bg-black/30"
        panelClassName="rounded-t-[40px] bg-[#F6F7F7] pb-10"
      >
        <View className="px-5 pb-4 pt-4">
          <Text className="mb-6 text-center text-heading-sm font-ubuntu-semibold text-primary">
            Relationship
          </Text>
          <View className="gap-2">
            {RELATIONSHIP_OPTIONS.map((option) => {
              const selected = relationship === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => {
                    setRelationship(option.value);
                    setRelationshipSheetVisible(false);
                  }}
                  className="h-12 w-full flex-row items-center justify-between rounded-2xl bg-[#EFF1F1] px-4"
                >
                  <Text className="text-sm font-inter-light text-primary">{option.label}</Text>
                  {selected ? (
                    <View className="h-6 w-6 items-center justify-center">
                      <CheckRingIcon />
                    </View>
                  ) : (
                    <View className="h-6 w-6" />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </BottomSheet>

      <BottomSheet
        visible={saveTargetSheetVisible}
        onClose={() => setSaveTargetSheetVisible(false)}
        scrimClassName="flex-1 justify-end bg-black/30"
        panelClassName="rounded-t-[40px] bg-[#F6F7F7] pb-10"
      >
        <View className="px-5 pb-4 pt-4">
          <Text className="mb-6 text-center text-heading-sm font-ubuntu-semibold text-primary">
            Save to
          </Text>
          <View className="gap-2">
            {SAVE_TARGET_OPTIONS.map((option) => {
              const selected = saveTarget === option.value;
              return (
                <Pressable
                  key={option.value}
                  onPress={() => selectSaveTarget(option.value)}
                  className="h-12 w-full flex-row items-center justify-between rounded-2xl bg-[#EFF1F1] px-4"
                >
                  <Text className="text-sm font-inter-light text-primary">{option.label}</Text>
                  {selected ? (
                    <View className="h-6 w-6 items-center justify-center">
                      <CheckRingIcon />
                    </View>
                  ) : (
                    <View className="h-6 w-6" />
                  )}
                </Pressable>
              );
            })}
          </View>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
};

export default AddGuestMobile;
