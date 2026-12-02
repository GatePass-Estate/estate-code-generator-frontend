/** A phone or tablet browser: where a registration link should hand over to the app. */
export function isMobileBrowser(userAgent: string): boolean {
  return /Android|iPhone|iPad|iPod/i.test(userAgent);
}

/** Opens the app's registration screen straight from a browser (`gatepass://register?token=…`). */
export function registrationAppLink(token: string): string {
  return `gatepass://register?token=${encodeURIComponent(token)}`;
}
