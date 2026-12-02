import { View, Text, Pressable } from 'react-native';
import { getVerificationStep } from '@/src/features/auth/utils/verificationStep';

type ProfileOnboardingBannerProps = {
  title: string;
  description: string;
  onUpload: () => void;
  buttonLabel?: string;
  /** Shown while the estate has KYC off: leave the step for later. */
  onSkip?: () => void;
};

export function ProfileOnboardingBanner({
  title,
  description,
  onUpload,
  buttonLabel = 'Upload',
  onSkip,
}: ProfileOnboardingBannerProps) {
  return (
    <View className="mb-[30px]  pt-12 w-full items-center">
      <Text className="text-center text-[27px] font-ubuntu-medium text-[#0A1F29] ">{title}</Text>
      <Text className="mt-2 text-center text-sm font-inter-light  w-[292px] text-[#0A1F29]">
        {description}
      </Text>
      <Pressable
        onPress={onUpload}
        className="mt-10 w-[278px] items-center justify-center rounded-full bg-primary border border-primary py-4"
      >
        <Text className="text-sm font-ubuntu-semibold text-white">{buttonLabel}</Text>
      </Pressable>
      {onSkip ? (
        <Pressable onPress={onSkip} accessibilityRole="button" hitSlop={12} className="mt-5">
          <Text className="text-sm font-ubuntu-semibold text-[#113E55]">Skip for now</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export type ProfileOnboardingStep = 'id' | 'photo' | null;

export function getProfileOnboardingStep(
  hasIdentification: boolean,
  hasPhoto: boolean
): ProfileOnboardingStep {
  const step = getVerificationStep(hasPhoto, hasIdentification);
  return step === 'pending' ? null : step;
}
