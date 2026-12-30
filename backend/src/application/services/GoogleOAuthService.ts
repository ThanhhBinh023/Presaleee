import crypto from 'node:crypto';
import axios from 'axios';
import { AppError, AuthenticationError } from '../../domain/errors/AppError.js';
import { env } from '../../infrastructure/config/env.js';

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

export interface GoogleOAuthProfile {
  providerUserId: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
}

export interface GoogleOAuthStatePayload {
  state: string;
  codeVerifier: string;
  exp: number;
}

export class GoogleOAuthService {
  isConfigured(): boolean {
    return Boolean(env.googleOAuthClientId && env.googleOAuthClientSecret && env.googleOAuthRedirectUri);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new AppError('Google OAuth is not configured on the server.', 503);
    }
  }

  createAuthorizationRequest(): { url: string; stateCookieValue: string } {
    this.assertConfigured();
    const state = crypto.randomBytes(24).toString('base64url');
    const codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');

    const payload: GoogleOAuthStatePayload = {
      state,
      codeVerifier,
      exp: Date.now() + 10 * 60 * 1000 // 10 minutes
    };
    const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = this.signState(encodedPayload);

    const params = new URLSearchParams({
      client_id: env.googleOAuthClientId,
      redirect_uri: env.googleOAuthRedirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account'
    });

    return {
      url: `${GOOGLE_AUTH_URL}?${params.toString()}`,
      stateCookieValue: `${encodedPayload}.${signature}`
    };
  }

  verifyStateCookie(cookieValue: string | undefined, returnedState: string | undefined): GoogleOAuthStatePayload {
    if (!cookieValue || !returnedState) {
      throw new AuthenticationError('Missing OAuth state. Please try signing in again.');
    }
    const dotIndex = cookieValue.indexOf('.');
    if (dotIndex <= 0) {
      throw new AuthenticationError('Invalid OAuth state.');
    }
    const encodedPayload = cookieValue.slice(0, dotIndex);
    const signature = cookieValue.slice(dotIndex + 1);
    const expectedSignature = this.signState(encodedPayload);
    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSignature, 'utf8');
    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      throw new AuthenticationError('Invalid OAuth state signature.');
    }

    let payload: GoogleOAuthStatePayload;
    try {
      payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as GoogleOAuthStatePayload;
    } catch {
      throw new AuthenticationError('Malformed OAuth state.');
    }

    if (!payload.state || !payload.codeVerifier || Date.now() > payload.exp) {
      throw new AuthenticationError('OAuth session expired. Please try signing in again.');
    }
    if (payload.state !== returnedState) {
      throw new AuthenticationError('OAuth state mismatch.');
    }
    return payload;
  }

  async exchangeCodeForProfile(code: string, codeVerifier: string): Promise<GoogleOAuthProfile> {
    this.assertConfigured();
    try {
      const tokenBody = new URLSearchParams({
        code,
        client_id: env.googleOAuthClientId,
        client_secret: env.googleOAuthClientSecret,
        redirect_uri: env.googleOAuthRedirectUri,
        grant_type: 'authorization_code',
        code_verifier: codeVerifier
      });

      const tokenResponse = await axios.post<{ access_token?: string }>(
        GOOGLE_TOKEN_URL,
        tokenBody.toString(),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout: 10_000
        }
      );

      const accessToken = tokenResponse.data?.access_token;
      if (!accessToken) {
        throw new AuthenticationError('Google did not return an access token.');
      }

      const userInfoResponse = await axios.get<{
        sub?: string;
        email?: string;
        email_verified?: boolean;
        name?: string;
        picture?: string;
      }>(GOOGLE_USERINFO_URL, {
        headers: { Authorization: `Bearer ${accessToken}` },
        timeout: 10_000
      });

      const info = userInfoResponse.data;
      if (!info?.sub || !info?.email || info.email_verified !== true) {
        throw new AuthenticationError('A verified Google email address is required.');
      }

      const normalizedEmail = info.email.trim().toLowerCase();
      return {
        providerUserId: info.sub,
        email: normalizedEmail,
        fullName: info.name?.trim() || normalizedEmail.split('@')[0],
        avatarUrl: info.picture || null
      };
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw new AuthenticationError('Failed to verify Google account. Please try again.');
    }
  }

  private signState(encodedPayload: string): string {
    return crypto.createHmac('sha256', env.jwtAccessSecret).update(encodedPayload).digest('base64url');
  }
}
