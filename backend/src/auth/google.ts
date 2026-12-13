import { OAuth2Client } from 'google-auth-library';

/** What a verified Google ID token tells us about the person. */
export interface GoogleProfile {
  /** Google's stable account id. Emails can change; this does not. */
  sub: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

const client = new OAuth2Client();

/**
 * Checks a Google ID token (signature, expiry, issuer and that it was issued
 * for our client ID). Returns the profile, or null if the token is not valid.
 */
export async function verifyGoogleIdToken(idToken: string, clientId: string): Promise<GoogleProfile | null> {
  try {
    const payload = (await client.verifyIdToken({ idToken, audience: clientId })).getPayload();
    if (!payload?.sub || !payload.email) return null;
    return { sub: payload.sub, email: payload.email, emailVerified: payload.email_verified === true, name: payload.name };
  } catch {
    return null;
  }
}
