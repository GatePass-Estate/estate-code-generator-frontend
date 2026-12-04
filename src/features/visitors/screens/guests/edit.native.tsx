import { useEffect, useState } from 'react';
import { View, Text, Pressable, ScrollView, ActivityIndicator } from 'react-native';
import AppTextInput from '@/src/shared/components/form/AppTextInput';
import BottomSheet from '@/src/shared/components/feedback/BottomSheet';
import PromptModal from '@/src/shared/components/feedback/PromptModal';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { MaterialIcons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGuest, useUpdateGuest } from '@/src/features/visitors/hooks/guests';
import { GENDER_OPTIONS, RELATIONSHIP_OPTIONS } from '@/src/features/visitors/utils/addGuestForm';
import { sharedStyles } from '@/src/shared/theme/styles';
import { ExpandMoreIcon, CheckRingIcon } from '@/src/assets/svgs';
import Button, { BUTTON_MARGIN_BOTTOM } from '@/src/shared/components/Button';
import ScreenHeader from '@/src/shared/components/layout/ScreenHeader';
import { GenderType, RelationshipType } from '@/src/shared/types/general';
import { getErrorMessage } from '@/src/shared/utils/helpers';

function paramValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}

export default function EditGuestScreen() {
  const params = useLocalSearchParams<{
    id?: string | string[];
    guestName?: string | string[];
    email?: string | string[];
    gender?: string | string[];
    relationship?: string | string[];
    isSubordinate?: string | string[];
  }>();
  const guestId = paramValue(params.id);
  const guestQuery = useGuest(guestId);
  const updateGuestMutation = useUpdateGuest();
  /** List the user opened edit from — used so Save does not stack a duplicate list screen. */
  const openedAsSubordinate = paramValue(params.isSubordinate) === 'true';

  const [name, setName] = useState(paramValue(params.guestName));
  const [email, setEmail] = useState(paramValue(params.email));
  const [gender, setGender] = useState<GenderType>(
    (paramValue(params.gender) as GenderType) || null
  );
  const [relationship, setRelationship] = useState<RelationshipType>(
    (paramValue(params.relationship) as RelationshipType) || null
  );
  const [isSubordinate, setIsSubordinate] = useState(openedAsSubordinate);
  const [genderSheetVisible, setGenderSheetVisible] = useState(false);
  const [relationshipSheetVisible, setRelationshipSheetVisible] = useState(false);
  const [hydrated, setHydrated] = useState(Boolean(paramValue(params.guestName)));
  const [hydratedFromApi, setHydratedFromApi] = useState(false);
  const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);

  function showError(title: string, message: string) {
    setErrorModal({ title, message });
  }

  useEffect(() => {
    setHydrated(Boolean(paramValue(params.guestName)));
    setHydratedFromApi(false);
    setName(paramValue(params.guestName));
    setEmail(paramValue(params.email));
    setGender((paramValue(params.gender) as GenderType) || null);
    setRelationship((paramValue(params.relationship) as RelationshipType) || null);
    setIsSubordinate(paramValue(params.isSubordinate) === 'true');
    // Reset when opening a different guest; params are read for that id.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guestId]);

  useEffect(() => {
    const guest = guestQuery.data;
    if (!guest || hydratedFromApi) return;
    setName(guest.guest_name ?? '');
    // Prefer the API email; fall back to the list snapshot when the detail omits it.
    setEmail(guest.email?.trim() || paramValue(params.email));
    setGender(guest.gender ?? null);
    setRelationship(guest.relationship ?? null);
    setIsSubordinate(Boolean(guest.is_subordinate));
    setHydrated(true);
    setHydratedFromApi(true);
  }, [guestQuery.data, hydratedFromApi, params.email]);

  const genderLabel = GENDER_OPTIONS.find((o) => o.value === gender)?.label;
  const relationshipLabel = RELATIONSHIP_OPTIONS.find((o) => o.value === relationship)?.label;

  const handleSave = async () => {
    if (!name.trim()) {
      showError('Missing name', "Please enter the guest's name.");
      return;
    }
    if (!gender) {
      showError('Missing gender', 'Please select a gender.');
      return;
    }
    if (!relationship) {
      showError('Missing relationship', 'Please select your relationship with the guest.');
      return;
    }

    const trimmedEmail = email.trim();
    try {
      await updateGuestMutation.mutateAsync({
        id: guestId,
        payload: {
          guest_name: name.trim(),
          gender,
          relationship,
          email: trimmedEmail || null,
          is_subordinate: isSubordinate,
        },
      });
      // Same list as we came from → pop edit (avoid subordinates → edit → subordinates stack).
      // Cross-list move (guest ↔ subordinate) → replace edit with the destination list.
      const target = isSubordinate ? '/subordinates' : '/user/guests';
      if (isSubordinate === openedAsSubordinate && router.canGoBack()) {
        router.back();
      } else {
        router.replace(target);
      }
    } catch (error) {
      showError('Could not save', getErrorMessage(error)?.trim() || 'Please try again later.');
    }
  };

  if ((guestQuery.isLoading && !hydrated) || (!hydrated && !guestQuery.isError)) {
    return (
      <SafeAreaView style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#113E55" />
        </View>
      </SafeAreaView>
    );
  }

  if (guestQuery.isError && !hydrated) {
    return (
      <SafeAreaView style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]}>
        <Stack.Screen options={{ headerShown: false }} />
        <ScreenHeader
          title="Edit Guest"
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/user/guests');
          }}
        />
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-sm font-inter-regular text-[#9B9797]">
            Could not load this guest. Pull back and try again.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[sharedStyles.container, { backgroundColor: '#F6F7F7' }]}
      edges={['top', 'left', 'right']}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, paddingBottom: BUTTON_MARGIN_BOTTOM + 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeader
          title={isSubordinate ? 'Edit Subordinate' : 'Edit Guest'}
          subtitle={
            isSubordinate
              ? 'Fill in your subordinate information'
              : 'Fill in your guest information'
          }
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace(isSubordinate ? '/subordinates' : '/user/guests');
          }}
          subtitleClassName="text-[#878686]"
          containerClassName="mb-[19px]"
        />

        <View style={{ gap: 19 }}>
          <View className="gap-2">
            <Text className="text-2xs font-inter-medium text-[#878686]">Name</Text>
            <AppTextInput
              className="h-14 rounded-[16px] bg-[#EFF1F1] px-4"
              value={name}
              onChangeText={setName}
            />
          </View>

          <View className="gap-2">
            <Text className="text-2xs font-inter-medium text-[#878686]">Gender</Text>
            <Pressable
              onPress={() => setGenderSheetVisible(true)}
              className="flex-row items-center justify-between rounded-[16px] bg-[#EFF1F1] px-4 py-4"
            >
              <Text className="text-sm font-inter-light text-primary">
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
              autoCorrect={false}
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
              <Text className="text-sm font-inter-light text-primary">
                {relationshipLabel ?? 'Select the relationship with your guest'}
              </Text>
              <ExpandMoreIcon width={24} height={24} color="#9B9797" />
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={() => setIsSubordinate((prev) => !prev)}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isSubordinate }}
          className="mt-[19px] h-10 flex-row items-center gap-[10px] self-start"
        >
          <View className="h-6 w-6 items-center justify-center overflow-hidden">
            <MaterialIcons
              name={isSubordinate ? 'check-box' : 'check-box-outline-blank'}
              size={24}
              color="#113E55"
            />
          </View>
          <Text
            className="text-caption font-inter-semibold leading-[14px] text-primary"
            style={{ includeFontPadding: false }}
          >
            Mark as Subordinate
          </Text>
        </Pressable>

        <View className="mt-16 items-center">
          <Button
            label="Save"
            loading={updateGuestMutation.isPending}
            onPress={() => void handleSave()}
          />
        </View>
      </ScrollView>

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
                  {selected ? <CheckRingIcon /> : <View className="h-6 w-6" />}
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
                  {selected ? <CheckRingIcon /> : <View className="h-6 w-6" />}
                </Pressable>
              );
            })}
          </View>
        </View>
      </BottomSheet>

      <PromptModal
        visible={errorModal != null}
        title={errorModal?.title}
        message={errorModal?.message ?? ''}
        confirmLabel="OK"
        onConfirm={() => setErrorModal(null)}
        onClose={() => setErrorModal(null)}
      />
    </SafeAreaView>
  );
}
