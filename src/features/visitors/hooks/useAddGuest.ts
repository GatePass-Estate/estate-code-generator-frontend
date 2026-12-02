import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useCreateGuest } from '@/src/features/visitors/hooks/guests';
import { useGenerateCode } from '@/src/features/access-codes/hooks/codes';
import { useUserStore } from '@/src/store/userStore';
import { GenderType, RelationshipType } from '@/src/shared/types/general';
import { getErrorMessage, timeCalc } from '@/src/shared/utils/helpers';
import { logger } from '@/src/shared/utils/logger';
import {
  GENDER_OPTIONS,
  RELATIONSHIP_OPTIONS,
  SAVE_TARGET_OPTIONS,
  addGuestFormError,
  optionLabel,
  type GuestSaveTarget,
} from '@/src/features/visitors/utils/addGuestForm';

type Platform = 'native' | 'web';

type Options = {
  platform: Platform;
  /** Validation and request failures (Alert on mobile, modal on web). */
  onError: (message: string) => void;
  /** The code was created but saving the guest failed (web). */
  onWarning?: (message: string) => void;
  /** Prefill save target when opened from Subordinates → Add. */
  initialSaveTarget?: GuestSaveTarget;
};

/**
 * Add Guest form (web and mobile): field state, validation, saving the guest and continuing to a
 * code. Mobile continues to the duration screen; web generates the code here.
 * Save target is a single selector (none | guest | subordinate) — no separate Save button on mobile.
 */
export function useAddGuest({ platform, onError, onWarning, initialSaveTarget = 'none' }: Options) {
  const router = useRouter();
  const createGuestMutation = useCreateGuest();
  const generateCodeMutation = useGenerateCode();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [gender, setGender] = useState<GenderType>(platform === 'web' ? 'female' : null);
  const [relationship, setRelationship] = useState<RelationshipType>(
    platform === 'web' ? 'friend' : null
  );
  const [otherRelationship, setOtherRelationship] = useState('');
  const [saveTarget, setSaveTarget] = useState<GuestSaveTarget>(initialSaveTarget);
  const [saving, setSaving] = useState(false);

  const isSubordinate = saveTarget === 'subordinate';
  const saveToList = saveTarget === 'guest' || saveTarget === 'subordinate';

  const validate = (): boolean => {
    const message = addGuestFormError({ name, gender, relationship, otherRelationship }, platform);
    if (message) onError(message);
    return message == null;
  };

  const createGuest = () =>
    createGuestMutation.mutateAsync({
      resident_id: useUserStore.getState().user_id,
      guest_name: platform === 'native' ? name.trim() : name,
      relationship: relationship as Exclude<RelationshipType, null>,
      gender: gender as Exclude<GenderType, null>,
      email: email.trim() || null,
      is_subordinate: isSubordinate,
    });

  /**
   * Mobile Continue: persist to guest/subordinate list when selected, then open Set Duration.
   * Code-only (none) skips create.
   */
  async function continueToDuration() {
    if (saving) return;
    if (!validate()) return;

    setSaving(true);
    try {
      if (saveToList) {
        await createGuest();
      }
      router.push({
        pathname: '/duration',
        params: {
          visitorName: name.trim(),
          relationship: relationship as string,
          gender: gender as string,
          // Already saved above when a list target was chosen.
          saveGuest: 'false',
          email: email.trim(),
          notes: notes.trim(),
          isSubordinate: isSubordinate ? 'true' : 'false',
        },
      });
    } catch (error) {
      logger.error('Could not save guest before duration', error);
      onError(
        getErrorMessage(error)?.trim() ||
          (isSubordinate
            ? 'Failed to save subordinate. Please try again.'
            : 'Failed to save guest. Please try again.')
      );
    } finally {
      setSaving(false);
    }
  }

  /** Web: generate the code now, optionally save the guest, then open the invite. */
  async function generateCode() {
    if (!validate()) return;
    setSaving(true);
    try {
      const trimmedEmail = email.trim();
      const result = await generateCodeMutation.mutateAsync({
        user_id: useUserStore.getState().user_id,
        estate_id: useUserStore.getState().estate_id ?? '',
        visitor_fullname: name,
        relationship_with_resident: relationship,
        gender,
        is_subordinate: isSubordinate,
        additional_note: notes.trim() || null,
        guest_email: trimmedEmail || null,
        send_code_to_email: Boolean(trimmedEmail),
      });

      if (saveToList) {
        try {
          await createGuest();
        } catch (error) {
          logger.error('Could not save guest to list', error);
          onWarning?.('Your code was created, but the guest could not be saved to your list.');
        }
      }

      const { formattedDate, timeframe } = timeCalc(result.valid_until);

      router.replace({
        pathname: `/invite`,
        params: {
          code: result.hashed_code,
          name,
          address: `${useUserStore.getState().home_address}, ${useUserStore.getState().estate_name}.`,
          timeframe,
          date: formattedDate,
          email: trimmedEmail,
          returnTo: 'active',
        },
      });
    } catch {
      onError('Failed to generate code. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  return {
    name,
    setName,
    email,
    setEmail,
    notes,
    setNotes,
    gender,
    setGender,
    genderLabel: optionLabel(GENDER_OPTIONS, gender),
    relationship,
    setRelationship,
    relationshipLabel: optionLabel(RELATIONSHIP_OPTIONS, relationship),
    otherRelationship,
    setOtherRelationship,
    saveTarget,
    setSaveTarget,
    saveTargetLabel: optionLabel(SAVE_TARGET_OPTIONS, saveTarget),
    saveToList,
    isSubordinate,
    saving,
    continueToDuration,
    generateCode,
  };
}
