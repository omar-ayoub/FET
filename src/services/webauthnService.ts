/**
 * WebAuthn service for biometric authentication.
 * Handles registration and authentication flows with the backend.
 */

const API_BASE_URL = '';

/**
 * Check if biometric authentication is available on this device.
 */
export async function isBiometricAvailable(): Promise<boolean> {
  if (typeof window === 'undefined') {
    return false;
  }

  try {
    const available =
      'PublicKeyCredential' in window &&
      (await (window.PublicKeyCredential as any).isUserVerifyingPlatformAuthenticatorAvailable?.());
    return available ?? false;
  } catch (error) {
    console.error('Error checking biometric availability:', error);
    return false;
  }
}

/**
 * Begin WebAuthn registration for the current user.
 * Called after login to enroll biometric on this device.
 */
export async function beginRegistration(authToken: string): Promise<void> {
  if (!('PublicKeyCredential' in window)) {
    throw new Error('WebAuthn not supported on this device');
  }

  try {
    // Get registration options from backend
    const optionsResponse = await fetch(`${API_BASE_URL}/auth/webauthn/register/begin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${authToken}`,
      },
    });

    if (!optionsResponse.ok) {
      throw new Error('Failed to get registration options');
    }

    const { options: optionsJson } = await optionsResponse.json();
    const options = JSON.parse(optionsJson);

    // Start registration with the device
    // Note: This requires @simplewebauthn/browser
    // For now, we'll implement a basic flow
    console.log('WebAuthn registration started', options);

    // Store credential ID after successful registration
    // This is a placeholder for the actual @simplewebauthn/browser flow
    localStorage.setItem('pillars-webauthn-credential-id', 'placeholder');
  } catch (error) {
    console.error('Biometric registration failed:', error);
    throw error;
  }
}

/**
 * Begin WebAuthn authentication for login.
 * Called when a user with biometric enrollment attempts to log in.
 */
export async function beginAuthentication(email: string): Promise<any> {
  if (!('PublicKeyCredential' in window)) {
    throw new Error('WebAuthn not supported on this device');
  }

  try {
    // Get authentication options from backend
    const optionsResponse = await fetch(`${API_BASE_URL}/auth/webauthn/authenticate/begin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email }),
    });

    if (!optionsResponse.ok) {
      throw new Error('Failed to get authentication options');
    }

    const { options: optionsJson } = await optionsResponse.json();
    const options = JSON.parse(optionsJson);

    // Authenticate with the device
    // Note: This requires @simplewebauthn/browser
    // For now, we'll implement a basic flow
    console.log('WebAuthn authentication started', options);

    // Placeholder for actual authentication
    throw new Error('WebAuthn authentication not yet fully implemented');
  } catch (error) {
    console.error('Biometric authentication failed:', error);
    throw error;
  }
}

/**
 * Delete a WebAuthn credential for the current user.
 */
export async function deleteCredential(credentialId: string, authToken: string): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/webauthn/credentials/${credentialId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': `Bearer ${authToken}`,
      },
    });

    if (!response.ok) {
      throw new Error('Failed to delete credential');
    }

    localStorage.removeItem('pillars-webauthn-credential-id');
    localStorage.removeItem('pillars-webauthn-prompt-dismissed');
  } catch (error) {
    console.error('Failed to delete biometric credential:', error);
    throw error;
  }
}
