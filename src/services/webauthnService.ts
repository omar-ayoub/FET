/**
 * WebAuthn service for biometric authentication.
 * Handles registration and authentication flows with the backend.
 */
import {
  startRegistration,
  startAuthentication,
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
} from '@simplewebauthn/browser';

const API_BASE = '';
const ENROLLED_KEY = 'pillars-webauthn-enrolled';
const LAST_EMAIL_KEY = 'pillars-webauthn-last-email';

/** Check if this device supports biometric (platform authenticator). */
export async function isBiometricAvailable(): Promise<boolean> {
  if (!browserSupportsWebAuthn()) return false;
  try {
    return await platformAuthenticatorIsAvailable();
  } catch {
    return false;
  }
}

/** Returns true if this browser has a registered biometric credential. */
export function isBiometricEnrolled(): boolean {
  return localStorage.getItem(ENROLLED_KEY) === 'true';
}

/** Store/clear the enrolled state. */
export function setBiometricEnrolled(enrolled: boolean): void {
  if (enrolled) {
    localStorage.setItem(ENROLLED_KEY, 'true');
  } else {
    localStorage.removeItem(ENROLLED_KEY);
    localStorage.removeItem(LAST_EMAIL_KEY);
  }
}

/** Store the last-used email so biometric login can auto-fill it. */
export function setLastBiometricEmail(email: string): void {
  localStorage.setItem(LAST_EMAIL_KEY, email);
}

/** Get the stored email for biometric login. */
export function getLastBiometricEmail(): string {
  return localStorage.getItem(LAST_EMAIL_KEY) ?? '';
}

/**
 * Register a biometric credential for the current user.
 * Call this after email/password login to enroll biometrics.
 */
export async function beginRegistration(authToken: string, deviceName?: string): Promise<void> {
  // Get options from backend
  const optionsResp = await fetch(`${API_BASE}/auth/webauthn/register/begin`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    },
  });
  if (!optionsResp.ok) throw new Error('Failed to get registration options');

  const { options: optionsJson } = await optionsResp.json();
  const options = JSON.parse(optionsJson);

  // Prompt the platform authenticator
  const credential = await startRegistration({ optionsJSON: options });

  // Send to backend
  const verifyResp = await fetch(`${API_BASE}/auth/webauthn/register/complete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authToken}`,
    },
    body: JSON.stringify({ credential, device_name: deviceName }),
  });
  if (!verifyResp.ok) throw new Error('Failed to verify registration');

  setBiometricEnrolled(true);
}

/**
 * Authenticate with biometrics. Returns the same token shape as email/password login.
 * Throws if no credential is registered or authentication fails.
 */
export async function authenticateWithBiometric(email: string): Promise<{
  access_token: string;
  employee_id: number;
  employee_name: string;
  is_admin: boolean;
}> {
  // Get challenge options from backend
  const optionsResp = await fetch(`${API_BASE}/auth/webauthn/authenticate/begin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });

  if (!optionsResp.ok) {
    if (optionsResp.status === 404) throw new Error('no_credentials');
    throw new Error('options_failed');
  }

  const { options: optionsJson } = await optionsResp.json();
  const options = JSON.parse(optionsJson);

  // Prompt the platform authenticator
  const credential = await startAuthentication({ optionsJSON: options });

  // Complete authentication
  const verifyResp = await fetch(`${API_BASE}/auth/webauthn/authenticate/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, credential }),
  });

  if (!verifyResp.ok) {
    const err = await verifyResp.json().catch(() => ({}));
    throw new Error(err?.detail ?? 'auth_failed');
  }

  return verifyResp.json();
}

/**
 * Delete a WebAuthn credential for the current user.
 */
export async function deleteCredential(credentialId: string, authToken: string): Promise<void> {
  const response = await fetch(`${API_BASE}/auth/webauthn/credentials/${credentialId}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!response.ok) throw new Error('Failed to delete credential');
  setBiometricEnrolled(false);
}
