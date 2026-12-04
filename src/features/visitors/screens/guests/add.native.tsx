import { useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';
import AppTextInput from '@/src/shared/components/form/AppTextInput';
import BottomSheet from '@/src/shared/components/feedback/BottomSheet';
import PromptModal from '@/src/shared/components/feedback/PromptModal';
import { Stack, useLocalSearchParams, router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';
import { useAddGuest } from '@/src/features/visitors/hooks/useAddGuest';
import {
  GENDER_OPTIONS,
  LIST_KIND_OPTIONS,
  RELATIONSHIP_OPTIONS,
  type GuestListKind,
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

const AddGuestMobile = () => {
  const { tabContentPadding } = useAndroidBottomInset();
  const { isSubordinate: isSubordinateParam } = useLocalSearchParams<{
    isSubordinate?: string;
  }>();
  const initialSaveTarget: GuestSaveTarget = isSubordinateParam === 'true' ? 'subordinate' : 'none';
  const scrollRef = useRef<ScrollView>(null);
  const [genderSheetVisible, setGenderSheetVisible] = useState(false);
  const [relationshipSheetVisible, setRelationshipSheetVisible] = useState(false);
  const [listKindMenuVisible, setListKindMenuVisible] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const [savedModal, setSavedModal] = useState<{
    title: string;
    message: string;
    listKind: GuestListKind;
  } | null>(null);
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
    addToList,
    setAddToList,
    listKind,
    setListKind,
    listKindLabel,
    saveButtonLabel,
    saving: savingGuest,
    saveGuest,
    continueToDuration,
  } = useAddGuest({
    platform: 'native',
    onError: (message) => setErrorModal(message),
    initialSaveTarget,
    onSaved: (kind) => {
      setSavedModal({
        title: 'Saved',
        message:
          kind === 'subordinate' ? 'Subordinate saved to your list.' : 'Guest saved to your list.',
        listKind: kind,
      });
    },
  });

  function dismissSavedModal() {
    const kind = savedModal?.listKind ?? 'guest';
    setSavedModal(null);
    // returnTo=/user so Back from the list returns home (code-gen), not Settings.
    if (kind === 'subordinate') {
      router.replace({ pathname: '/subordinates', params: { returnTo: '/user' } });
      return;
    }
    router.replace('/user/guests');
  }

  function toggleAddToList() {
    if (!addToList && !saveGuestGate.requestAccess()) return;
    setAddToList(!addToList);
  }

  function openListKindMenu() {
    // Opening the dropdown must not check the box — only an explicit checkbox tap does.
    setListKindMenuVisible((visible) => !visible);
  }

  function selectListKind(next: GuestListKind) {
    setListKind(next);
    setListKindMenuVisible(false);
  }

  function handleSave() {
    if (!addToList) return;
    if (!saveGuestGate.requestAccess()) return;
    void saveGuest();
  }

  function handleContinue() {
    void continueToDuration();
  }

  function handleNotesFocus() {
    setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 250);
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
            overflow: 'visible',
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          automaticallyAdjustKeyboardInsets
          onScrollBeginDrag={() => setListKindMenuVisible(false)}
        >
          <ScreenHeader
            title="Add Guest"
            subtitle="Fill in your guest information"
            actions={<HeaderActions />}
            subtitleClassName="text-[#878686]"
            containerClassName="mb-[19px]"
          />

          <View
            style={{
              gap: 19,
              // Keep the anchored menu above Save/Continue so both options stay tappable.
              zIndex: listKindMenuVisible ? 40 : 0,
              elevation: listKindMenuVisible ? 40 : 0,
            }}
          >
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

            {/* Checkbox + compact list-kind button; menu anchors under the button (no window measure). */}
            <View
              className="flex-row flex-wrap items-center gap-x-2 gap-y-1 self-start py-1"
              style={{ zIndex: 20, overflow: 'visible' }}
            >
              <Pressable
                onPress={toggleAddToList}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: addToList }}
                hitSlop={6}
                className="flex-row items-center gap-2"
              >
                <View
                  className={`h-5 w-5 items-center justify-center rounded-[3px] border-[1.5px] border-primary ${
                    addToList ? 'bg-primary' : 'bg-transparent'
                  }`}
                >
                  {addToList ? <MaterialIcons name="check" size={14} color="#F6F7F7" /> : null}
                </View>
                <Text className="text-[12px] font-inter-medium leading-[16px] text-primary">
                  Add to
                </Text>
              </Pressable>
              <View style={{ zIndex: 21 }}>
                <Pressable
                  onPress={openListKindMenu}
                  hitSlop={4}
                  className="h-7 flex-row items-center gap-0.5 rounded-xl border border-[#D5DBDE] bg-[#F6F7F7] px-2"
                  accessibilityRole="button"
                  accessibilityLabel={`Save list: ${listKindLabel}`}
                >
                  <Text className="text-[11px] font-inter-medium leading-[14px] text-primary">
                    {listKindLabel}
                  </Text>
                  <MaterialIcons name="keyboard-arrow-down" size={14} color="#113E55" />
                </Pressable>
                {listKindMenuVisible ? (
                  <View
                    className="absolute left-0 top-full mt-1 min-w-[160px] overflow-hidden rounded-2xl border border-[#E6EAEA] bg-white"
                    style={{
                      zIndex: 50,
                      shadowColor: '#0A1F29',
                      shadowOpacity: 0.08,
                      shadowRadius: 8,
                      shadowOffset: { width: 0, height: 2 },
                      elevation: 50,
                    }}
                  >
                    {LIST_KIND_OPTIONS.map((option, index) => {
                      const selected = listKind === option.value;
                      return (
                        <Pressable
                          key={option.value}
                          onPress={() => selectListKind(option.value)}
                          hitSlop={4}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          className={`min-h-[40px] flex-row items-center justify-between px-3 py-2.5 ${
                            index < LIST_KIND_OPTIONS.length - 1 ? 'border-b border-[#EFF1F1]' : ''
                          } ${selected ? 'bg-[#F3F6F6]' : 'bg-white'}`}
                        >
                          <Text className="text-[12px] font-inter-medium capitalize text-primary">
                            {option.label}
                          </Text>
                          {selected ? <CheckRingIcon /> : <View className="h-5 w-5" />}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
              </View>
            </View>
          </View>

          <View
            className="mt-[90px] items-center gap-3"
            style={{
              paddingBottom: BUTTON_MARGIN_BOTTOM,
              zIndex: 1,
              elevation: 1,
              // Don't let the action row steal taps from the open list-kind menu.
              pointerEvents: listKindMenuVisible ? 'none' : 'auto',
            }}
          >
            <PlanNoticeSlot {...saveGuestGate.noticeProps}>
              <View className="w-full flex-row items-center justify-center gap-3">
                <Button
                  label={saveButtonLabel}
                  // Unchecked: primary+disabled → muted grey. Checked: light secondary (swapped vs Continue).
                  variant={addToList ? 'secondary' : 'primary'}
                  loading={savingGuest}
                  disabled={!addToList || savingGuest}
                  onPress={handleSave}
                  className="min-w-0 max-w-none flex-1 px-3"
                />
                <Button
                  label="Continue"
                  loading={false}
                  disabled={savingGuest}
                  onPress={handleContinue}
                  className="min-w-0 max-w-none flex-1 px-3"
                />
              </View>
            </PlanNoticeSlot>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <PromptModal
        visible={savedModal != null}
        title={savedModal?.title}
        message={savedModal?.message ?? ''}
        confirmLabel="OK"
        onConfirm={dismissSavedModal}
        onClose={dismissSavedModal}
      />

      <PromptModal
        visible={errorModal != null}
        title="Error"
        message={errorModal ?? ''}
        confirmLabel="Close"
        onConfirm={() => setErrorModal(null)}
        onClose={() => setErrorModal(null)}
      />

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
    </SafeAreaView>
  );
};

export default AddGuestMobile;
