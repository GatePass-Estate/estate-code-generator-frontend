import { useEffect, useRef, useState } from 'react';
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { useMutation, useQuery } from '@tanstack/react-query';
import blurEllipse from '@/src/assets/images/blur-ellipse.png';
import successRocket from '@/src/assets/images/success-rocket.png';
import Back from '@/src/shared/components/navigation/Back';
import Button, { BUTTON_MARGIN_BOTTOM } from '@/src/shared/components/Button';
import ScreenLoading from '@/src/shared/components/feedback/ScreenLoading';
import { Toast } from '@/src/shared/components/feedback/Toast';
import RegisterTextField from '@/src/shared/components/form/RegisterTextField';
import { PAGE_BACK_TO_TITLE_GAP_CLASS } from '@/src/shared/components/layout/ScreenHeader';
import { userFacingError } from '@/src/shared/services/api/errors';
import { sharedStyles } from '@/src/shared/theme/styles';
import type { FormData, FormErrors, GenderType } from '@/src/shared/types/general';
import { cn } from '@/src/shared/utils/cn';
import { useAndroidBottomInset } from '@/src/shared/hooks/useAndroidBottomInset';
import OptionSheet, { type OptionSheetItem } from '@/src/features/admin/components/OptionSheet';
import SelectorField from '@/src/features/admin/components/SelectorField';
import {
  applyForRegistration,
  validateRegistrationLink,
} from '@/src/features/auth/services/selfRegistration';
import {
  REGISTRATION_GENDER_OPTIONS,
  REGISTRATION_ROLE_OPTIONS,
  validateRegistrationPersonalDetails,
  validateRegistrationPersonalField,
} from '@/src/features/auth/utils/registrationValidation';
import {
  buildSelfRegistrationPayload,
  validateSelfRegistrationAddress,
} from '@/src/features/auth/utils/selfRegistration';

const GENDER_ITEMS: OptionSheetItem[] = REGISTRATION_GENDER_OPTIONS.map(({ label, value }) => ({
  label,
  value,
}));
const ROLE_ITEMS: OptionSheetItem[] = REGISTRATION_ROLE_OPTIONS.map(({ label, value }) => ({
  label,
  value,
}));

const LIVE_VALIDATED = ['firstName', 'lastName', 'email', 'phoneNumber'] as const;

const EMPTY_FORM: FormData = {
  firstName: '',
  lastName: '',
  email: '',
  phoneNumber: '',
  gender: null,
  userType: null,
  homeAddress: '',
  householdId: null,
  householdName: '',
  apartmentNumber: '',
  apartmentName: '',
  city: '',
  state: '',
  postalCode: '',
  identificationUri: null,
  identificationName: '',
};

function firstParam(value?: string | string[]): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function tokenFromUrl(): string {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('token') ?? '';
}

function Message({
  icon,
  title,
  body,
}: {
  icon: 'check-circle' | 'alert-circle';
  title: string;
  body: string;
}) {
  return (
    <View className="flex-1 items-center justify-center px-6">
      <Feather name={icon} size={48} color={icon === 'check-circle' ? '#1B998B' : '#F46036'} />
      <Text className="mt-5 text-center font-ubuntu-semibold text-[21.88px] text-[#113E55]">
        {title}
      </Text>
      <Text className="mt-2 text-center font-inter-light text-[14px] text-[#878686]">{body}</Text>
    </View>
  );
}

/** The confirmation, with the same rocket and glow the account activation screen celebrates with. */
function RequestSent({ body }: { body: string }) {
  return (
    <View className="flex-1 items-center pt-10">
      <View className="h-[220px] w-[220px] items-center justify-center">
        <Image
          source={blurEllipse}
          resizeMode="contain"
          style={{ position: 'absolute', width: 340, height: 320, top: -70, left: -90 }}
        />
        <Image source={successRocket} resizeMode="contain" style={{ width: 220, height: 220 }} />
      </View>
      <Text className="mt-6 text-center font-ubuntu-medium text-[28.43px] leading-[34px] text-[#113E55]">
        Request sent!
      </Text>
      <Text className="mt-4 max-w-[320px] text-center font-inter-regular text-[16px] leading-[22px] text-[#172024]">
        {body}
      </Text>
    </View>
  );
}

/**
 * Where a registration link lands: the estate's location is filled in, and the person adds their
 * own details. Submitting sends a request an admin approves before they join the estate.
 */
export default function SelfRegistrationFormScreen() {
  const router = useRouter();
  const { systemBottom } = useAndroidBottomInset();
  const params = useLocalSearchParams<{ token?: string | string[] }>();
  const token = firstParam(params.token) || tokenFromUrl();

  const [step, setStep] = useState<1 | 2>(1);
  const [form, setForm] = useState<FormData>(EMPTY_FORM);
  const [errors, setErrors] = useState<FormErrors>({});
  const [sheet, setSheet] = useState<'gender' | 'role' | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  const link = useQuery({
    queryKey: ['registration-link', 'validate', token],
    queryFn: () => validateRegistrationLink(token),
    enabled: token.length > 0,
    retry: false,
  });
  const info = link.data;

  // City, state and postal code come from the estate; whatever the link did not provide stays open.
  useEffect(() => {
    if (!info) return;
    setForm((current) => ({
      ...current,
      city: current.city || info.city,
      state: current.state || info.state,
      postalCode: current.postalCode || info.postalCode,
    }));
  }, [info]);

  const apply = useMutation({ mutationFn: applyForRegistration });

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step]);

  const isWeb = Platform.OS === 'web';
  const exitRoute = isWeb ? '/auth/web-portal' : '/auth/login';
  const leave = () => router.replace(exitRoute);

  const setField = <K extends keyof FormData>(key: K, value: FormData[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    if (typeof value === 'string' && (LIVE_VALIDATED as readonly string[]).includes(key)) {
      const error = validateRegistrationPersonalField(
        key as (typeof LIVE_VALIDATED)[number],
        value
      );
      setErrors((current) => ({ ...current, [key]: error }));
    } else {
      setErrors((current) => ({ ...current, [key]: undefined }));
    }
  };

  const handleContinue = () => {
    if (step === 1) {
      const next = validateRegistrationPersonalDetails(form);
      setErrors(next);
      if (Object.keys(next).length === 0) {
        Keyboard.dismiss();
        setStep(2);
      }
      return;
    }

    const next = validateSelfRegistrationAddress(form);
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    apply.mutate(buildSelfRegistrationPayload(token, form), {
      onSuccess: (result) =>
        setDoneMessage(
          result?.message || 'Registration submitted. An admin will review your application.'
        ),
      onError: (error) => setToast(userFacingError(error, 'Could not submit your registration.')),
    });
  };

  const onBack = () => {
    if (step === 2 && !doneMessage) {
      setStep(1);
      setErrors({});
      return;
    }
    leave();
  };

  const webFrame =
    Platform.OS === 'web' ? ({ width: '100%', maxWidth: 480, alignSelf: 'center' } as const) : null;

  let body;
  if (!token || link.isError) {
    body = (
      <>
        <Message
          icon="alert-circle"
          title="Link not available"
          body={
            !token
              ? 'This registration link is incomplete. Ask your estate admin for a new one.'
              : userFacingError(link.error, 'This registration link is invalid or has expired.')
          }
        />
        <View
          className="items-center"
          style={{ paddingBottom: BUTTON_MARGIN_BOTTOM + systemBottom }}
        >
          {isWeb ? null : <Button label="Back to login" onPress={leave} />}
        </View>
      </>
    );
  } else if (link.isPending) {
    body = <ScreenLoading />;
  } else if (doneMessage) {
    body = (
      <>
        <RequestSent
          body={
            isWeb ? `${doneMessage} Once approved, open the GatePass app to sign in.` : doneMessage
          }
        />
        {isWeb ? null : (
          <View
            className="items-center"
            style={{ paddingBottom: BUTTON_MARGIN_BOTTOM + systemBottom }}
          >
            <Button label="Done" onPress={leave} />
          </View>
        )}
      </>
    );
  } else {
    body = (
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          ref={scrollRef}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: systemBottom + 40 }}
        >
          {step === 1 ? (
            <View className="mt-[46px]">
              <RegisterTextField
                label="First Name"
                placeholder="Enter first name"
                value={form.firstName}
                onChangeText={(value) => setField('firstName', value)}
                error={errors.firstName}
              />
              <RegisterTextField
                label="Last Name"
                placeholder="Enter last name"
                value={form.lastName}
                onChangeText={(value) => setField('lastName', value)}
                error={errors.lastName}
              />
              <RegisterTextField
                label="Phone Number"
                placeholder="Enter your phone number"
                value={form.phoneNumber}
                onChangeText={(value) => setField('phoneNumber', value)}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                error={errors.phoneNumber}
              />
              <RegisterTextField
                label="Email Address"
                placeholder="Enter your email address"
                value={form.email}
                onChangeText={(value) => setField('email', value)}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                error={errors.email}
              />
              <SelectorField
                variant="registration"
                label="Gender"
                placeholder="Select gender"
                value={REGISTRATION_GENDER_OPTIONS.find((o) => o.value === form.gender)?.label}
                onPress={() => setSheet('gender')}
                error={errors.gender}
              />
              <SelectorField
                variant="registration"
                label="Register As"
                placeholder="Select user type"
                value={REGISTRATION_ROLE_OPTIONS.find((o) => o.value === form.userType)?.label}
                onPress={() => setSheet('role')}
                error={errors.userType}
              />
              <View className="mt-8 items-center" style={{ marginBottom: BUTTON_MARGIN_BOTTOM }}>
                <Button label="Continue" onPress={handleContinue} />
              </View>
            </View>
          ) : (
            <View className="mt-11">
              <RegisterTextField
                label="Apartment Number"
                placeholder="Enter apartment number or suite"
                value={form.apartmentNumber}
                onChangeText={(value) => setField('apartmentNumber', value)}
                error={errors.apartmentNumber}
              />
              <RegisterTextField
                label="Apartment Name"
                placeholder="Enter apartment name"
                value={form.apartmentName}
                onChangeText={(value) => setField('apartmentName', value)}
                error={errors.apartmentName}
              />
              <RegisterTextField
                label="City"
                placeholder="Enter city"
                value={form.city}
                editable={!info?.city}
                onChangeText={(value) => setField('city', value)}
                error={errors.city}
              />
              <RegisterTextField
                label="State"
                placeholder="Enter state"
                value={form.state}
                editable={!info?.state}
                onChangeText={(value) => setField('state', value)}
                error={errors.state}
              />
              <RegisterTextField
                label="Postal Code"
                placeholder="Enter postal code"
                value={form.postalCode}
                editable={!info?.postalCode}
                onChangeText={(value) => setField('postalCode', value)}
                error={errors.postalCode}
              />
              <View className="mt-3 items-center" style={{ marginBottom: BUTTON_MARGIN_BOTTOM }}>
                <Button label="Submit Request" onPress={handleContinue} loading={apply.isPending} />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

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

      <View style={[{ flex: 1 }, webFrame]}>
        {isWeb && (step === 1 || doneMessage) ? (
          // On the web there is nowhere useful to go back to from the first step.
          <View style={{ height: 30 }} />
        ) : (
          <Back type="short-arrow" showText={false} showBorder onPress={onBack} />
        )}

        {doneMessage ? null : (
          <>
            <Text
              numberOfLines={1}
              className={cn(
                'ml-[2px] font-ubuntu-medium text-[#113E55]',
                PAGE_BACK_TO_TITLE_GAP_CLASS
              )}
              style={{ fontSize: 27.34, lineHeight: 33 }}
            >
              Register
            </Text>
            {info?.estateName ? (
              <Text
                numberOfLines={1}
                className="ml-[2px] mt-[8px] font-inter-light text-[14px] leading-[17px] text-[#878686]"
              >
                {step === 1
                  ? `Join ${info.estateName}. Enter your personal details`
                  : `Your home in ${info.estateName}`}
              </Text>
            ) : null}
          </>
        )}

        <Toast
          message={toast ?? ''}
          type="error"
          visible={toast !== null}
          onHide={() => setToast(null)}
        />

        {body}
      </View>

      {sheet === 'gender' && (
        <OptionSheet
          visible
          title="Gender"
          items={GENDER_ITEMS}
          selected={form.gender ? [form.gender] : []}
          onChange={(next) => setField('gender', (next[0] ?? null) as GenderType)}
          onClose={() => setSheet(null)}
        />
      )}
      {sheet === 'role' && (
        <OptionSheet
          visible
          title="Register As"
          items={ROLE_ITEMS}
          selected={form.userType ? [form.userType] : []}
          onChange={(next) =>
            setField('userType', (next[0] ?? null) as 'resident' | 'security' | null)
          }
          onClose={() => setSheet(null)}
        />
      )}
    </SafeAreaView>
  );
}
