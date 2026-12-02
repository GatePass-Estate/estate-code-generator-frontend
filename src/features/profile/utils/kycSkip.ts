import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (userId: string) => `@gatepass/kyc-skipped/${userId}`;

/** Whether this user chose "Skip" on the photo / ID steps while their estate has KYC off. */
export async function hasSkippedKyc(userId: string): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(key(userId))) === '1';
  } catch {
    return false;
  }
}

export async function markKycSkipped(userId: string): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.setItem(key(userId), '1');
  } catch {
    // Skipping still works for this session if the flag cannot be saved.
  }
}
