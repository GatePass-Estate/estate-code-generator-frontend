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
  LIST_KIND_OPTIONS,
  RELATIONSHIP_OPTIONS,
  addGuestFormError,
  optionLabel,
  saveButtonLabel,
  type GuestListKind,
  type GuestSaveTarget,
} from '@/src/features/visitors/utils/addGuestForm';

type Platform = 'native' | 'web';

type Options = {
  platform: Platform;
  /** Validation and request failures (Alert on mobile, modal on web). */
  onError: (message: string) => void;
  /** The code was created but saving the guest failed (web). */
  onWarning?: (message: string) => void;
  /** Success after an explicit Save (mobile). */
  onSaved?: (listKind: GuestListKind) => void;
  /** Prefill when opened from Subordinates. */
  initialSaveTarget?: GuestSaveTarget;
};

/**
 * Add Guest form: checkbox + inline list kind. Save only via explicit Save or after
 * code generation — never on Continue alone.
 */
export function useAddGuest({
  platform,
  onError,
  onWarning,
  onSaved,
  initialSaveTarget = 'none',
}: Options) {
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
  const [addToList, setAddToList] = useState(initialSaveTarget !== 'none');
  const [listKind, setListKind] = useState<GuestListKind>(
    initialSaveTarget === 'subordinate' ? 'subordinate' : 'guest'
  );
  const [saving, setSaving] = useState(false);

  const isSubordinate = addToList && listKind === 'subordinate';
  const saveToList = addToList;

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

  /** Explicit Save guest / Save subordinate — does not open Set Duration. */
  async function saveGuest() {
    if (saving) return;
    if (!addToList) {
      onError('Turn on “Add to list” to save this person.');
      return;
    }
    if (!validate()) return;

    setSaving(true);
    try {
      await createGuest();
      onSaved?.(listKind);
      if (!onSaved) {
        if (listKind === 'subordinate') {
          router.replace({ pathname: '/subordinates', params: { returnTo: '/user' } });
        } else {
          router.replace('/user/guests');
        }
      }
    } catch (error) {
      logger.error('Could not save guest/subordinate', error);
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

  /**
   * Mobile Continue: open Set Duration without saving.
   * If Add to list is checked, duration generates then saves (saveGuest=true).
   */
  async function continueToDuration() {
    if (saving) return;
    if (!validate()) return;

    router.push({
      pathname: '/duration',
      params: {
        visitorName: name.trim(),
        relationship: relationship as string,
        gender: gender as string,
        saveGuest: saveToList ? 'true' : 'false',
        email: email.trim(),
        notes: notes.trim(),
        isSubordinate: isSubordinate ? 'true' : 'false',
      },
    });
  }

  /** Web: generate the code now, then save to the list if the checkbox is on. */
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
          // Creating with an email auto-sends once on the server.
          emailShareCount: trimmedEmail ? '1' : '0',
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
    addToList,
    setAddToList,
    listKind,
    setListKind,
    listKindLabel: optionLabel(LIST_KIND_OPTIONS, listKind) ?? 'guest list',
    saveButtonLabel: saveButtonLabel(listKind),
    saveToList,
    isSubordinate,
    saving,
    saveGuest,
    continueToDuration,
    generateCode,
  };
}
