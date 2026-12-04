/** `GET /estates/settings`: feature flags the primary admin controls for the whole estate. */
export type EstateSettings = {
  id: string;
  estate_id: string;
  /** Whether users must have a verified government ID before they can use the app. */
  require_kyc: boolean;
};

export type UpdateEstateSettingsPayload = {
  require_kyc?: boolean;
};
