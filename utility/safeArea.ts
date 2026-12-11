import { Platform } from 'react-native';

/**
 * Computes consistent bottom padding for bottom sheets and floating bottom controls
 * so buttons stay comfortably raised above Android 3-button navigation bars,
 * gesture navigation bars, and iOS home indicators.
 */
export function getBottomSheetPadding(bottomInset: number, minPadding = 28): number {
  if (Platform.OS === 'android') {
    // Android 3-button navigation bars typically report 42dp-56dp; lift sheets cleanly above them
    if (bottomInset >= 36) {
      return bottomInset + 28;
    }
    if (bottomInset > 0) {
      return Math.max(bottomInset + 20, minPadding);
    }
    // Safe fallback if a Modal window reports 0 bottom inset over a translucent nav bar
    return Math.max(minPadding, 44);
  }

  return Math.max(bottomInset + 18, minPadding);
}

