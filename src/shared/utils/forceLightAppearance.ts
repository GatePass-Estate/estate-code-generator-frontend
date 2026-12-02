import { Appearance, Platform } from 'react-native';

/**
 * Every screen is drawn on a light background, so the app stays in light appearance whatever the
 * phone is set to. Otherwise in dark mode iOS turns the status bar icons white, on a near-white
 * screen, and system alerts and the keyboard go dark against a light app.
 */
export function forceLightAppearance() {
  if (Platform.OS === 'web') return;
  try {
    Appearance.setColorScheme('light');
  } catch {
    // Older runtimes without setColorScheme keep following the system.
  }
}
