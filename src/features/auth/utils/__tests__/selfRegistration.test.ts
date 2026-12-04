import {
  buildSelfRegistrationPayload,
  fillEstateLocation,
  toRegistrationLinkInfo,
  validateSelfRegistrationAddress,
} from '@/src/features/auth/utils/selfRegistration';
import type { FormData } from '@/src/shared/types/general';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const form = (overrides: Partial<FormData> = {}): FormData => ({
  firstName: ' Ada ',
  lastName: 'Obi',
  email: 'ada@example.com ',
  phoneNumber: '08012345678',
  gender: 'female',
  userType: 'resident',
  homeAddress: '',
  householdId: null,
  householdName: '',
  apartmentNumber: '12',
  apartmentName: 'Palm Court',
  city: 'Ikeja',
  state: 'Lagos',
  postalCode: '100001',
  identificationUri: null,
  identificationName: '',
  ...overrides,
});

describe('toRegistrationLinkInfo', () => {
  it('uses the estate location from the link', () => {
    expect(
      toRegistrationLinkInfo({
        valid: true,
        estate_name: ' Green Estate ',
        city: 'Ikeja',
        state: 'Lagos',
        postal_code: '100001',
      })
    ).toEqual({ estateName: 'Green Estate', city: 'Ikeja', state: 'Lagos', postalCode: '100001' });
  });

  it('reads the estate_* location keys the validate endpoint returns', () => {
    expect(
      toRegistrationLinkInfo({
        valid: true,
        estate_name: 'Palm View Estate',
        estate_city: 'Lekki',
        estate_postal_code: '413272',
        estate_state: 'Lagos State',
      })
    ).toEqual({
      estateName: 'Palm View Estate',
      city: 'Lekki',
      state: 'Lagos State',
      postalCode: '413272',
    });
  });

  it('leaves blanks the backend did not send, and falls back for the city', () => {
    expect(toRegistrationLinkInfo({ valid: true, estate_name: 'Green Estate' }, 'Lekki')).toEqual({
      estateName: 'Green Estate',
      city: 'Lekki',
      state: '',
      postalCode: '',
    });
  });
});

describe('validateSelfRegistrationAddress', () => {
  it('needs no household, and a postal code is optional', () => {
    expect(validateSelfRegistrationAddress(form({ postalCode: '' }))).toEqual({});
  });

  it('asks for the apartment and for a city and state the estate did not supply', () => {
    const errors = validateSelfRegistrationAddress(
      form({ apartmentNumber: ' ', apartmentName: '', city: '', state: '' })
    );
    expect(Object.keys(errors).sort()).toEqual([
      'apartmentName',
      'apartmentNumber',
      'city',
      'state',
    ]);
  });
});

describe('buildSelfRegistrationPayload', () => {
  it('sends the token with trimmed details and one address line', () => {
    expect(buildSelfRegistrationPayload('tok123', form())).toEqual({
      token: 'tok123',
      first_name: 'Ada',
      last_name: 'Obi',
      email: 'ada@example.com',
      phone_number: '08012345678',
      home_address: '12, Palm Court, Ikeja, Lagos, 100001',
      gender: 'female',
      role: 'resident',
    });
  });
});

describe('fillEstateLocation', () => {
  const info = { estateName: 'Palm Court', city: '', state: '', postalCode: '' };

  it('fills blank city, state and postal code from the estate search', () => {
    expect(
      fillEstateLocation(info, { city: 'Lekki', state: 'Lagos', postalCode: '101245' })
    ).toEqual({ estateName: 'Palm Court', city: 'Lekki', state: 'Lagos', postalCode: '101245' });
  });

  it('keeps values the link already sent', () => {
    expect(
      fillEstateLocation(
        { ...info, city: 'Ikoyi', state: 'Lagos', postalCode: '106104' },
        { city: 'Lekki', state: 'Abuja', postalCode: '999' }
      )
    ).toEqual({ estateName: 'Palm Court', city: 'Ikoyi', state: 'Lagos', postalCode: '106104' });
  });

  it('fills only the fields that are still blank', () => {
    expect(
      fillEstateLocation({ ...info, state: 'Lagos' }, { state: 'Abuja', postalCode: '1' })
    ).toEqual({
      estateName: 'Palm Court',
      city: '',
      state: 'Lagos',
      postalCode: '1',
    });
  });
});
