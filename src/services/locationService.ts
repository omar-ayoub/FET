/**
 * Geolocation utilities. Captures the device's current location at expense
 * send time. Permission failures are silent — expenses still send without
 * location data.
 */
import { logger } from './logger';

export interface CapturedLocation {
  latitude: number;
  longitude: number;
  accuracy: number;
  captured_at: Date;
}

const PERMISSION_PROMPTED_KEY = 'pillars-location-prompted';

function isAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator;
}

/**
 * Resolve to current location, or null if unavailable / denied / timed out.
 * Never throws.
 */
export async function captureLocation(timeoutMs = 5000): Promise<CapturedLocation | null> {
  if (!isAvailable()) return null;

  return new Promise((resolve) => {
    let settled = false;
    const done = (value: CapturedLocation | null) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };

    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          done({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy: pos.coords.accuracy,
            captured_at: new Date(pos.timestamp || Date.now()),
          });
        },
        (err) => {
          logger.info('location', 'Geolocation unavailable', {
            code: err.code,
            message: err.message,
          });
          done(null);
        },
        { enableHighAccuracy: false, timeout: timeoutMs, maximumAge: 60_000 }
      );
    } catch (err) {
      logger.info('location', 'Geolocation threw', { error: String(err) });
      done(null);
    }

    // Belt-and-braces timeout in case the browser callback never fires
    setTimeout(() => done(null), timeoutMs + 500);
  });
}

/**
 * Trigger the browser's permission prompt once. Used at first launch so
 * the user grants permission before they need to send their first expense.
 * Subsequent calls are no-ops unless the prompt was never shown (e.g. user
 * dismissed onboarding without granting).
 */
export async function requestLocationPermission(): Promise<void> {
  if (!isAvailable()) return;
  if (localStorage.getItem(PERMISSION_PROMPTED_KEY) === 'true') return;

  // Check existing permission state — if already granted/denied, skip the prompt
  try {
    if ('permissions' in navigator) {
      const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
      if (status.state !== 'prompt') {
        localStorage.setItem(PERMISSION_PROMPTED_KEY, 'true');
        return;
      }
    }
  } catch {
    // Permissions API not supported — proceed to call getCurrentPosition
  }

  await captureLocation(8000);
  localStorage.setItem(PERMISSION_PROMPTED_KEY, 'true');
}
