import crypto from 'node:crypto';

export type OAuthProviderId = 'google' | 'facebook';
export type AuthMethod = 'google' | 'facebook' | 'phone' | 'email' | 'id';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 25 * 1000;
const MAX_OTP_ENTRIES = 2000;

interface PendingStateEntry {
  nonceHash: string;
  provider: OAuthProviderId;
  expiresAt: number;
}

export interface AuthSessionEntry {
  userId: string;
  provider: AuthMethod;
  expiresAt: number;
}

interface PhoneOtpEntry {
  codeHash: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}

const globalStore = globalThis as typeof globalThis & {
  __chinkiOAuthStates?: Map<string, PendingStateEntry>;
  __chinkiAuthSessions?: Map<string, AuthSessionEntry>;
  __chinkiPhoneOtps?: Map<string, PhoneOtpEntry>;
};

const pendingStates = (globalStore.__chinkiOAuthStates ??= new Map());
const sessions = (globalStore.__chinkiAuthSessions ??= new Map());
const phoneOtps = (globalStore.__chinkiPhoneOtps ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

export function getAppUrl(): string {
  const raw = process.env['APP_URL'] || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  try {
    return originHeader === getExpectedOrigin() || originHeader === 'http://localhost:3000';
  } catch {
    return false;
  }
}

export function getRedirectUri(callbackPath: string): string {
  return `${getAppUrl()}${callbackPath}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(provider: OAuthProviderId): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    nonceHash: sha256Hex(nonce),
    provider,
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
  expectedProvider?: OAuthProviderId
): { valid: boolean; provider?: OAuthProviderId } {
  if (!incomingState || !cookieNonce) return { valid: false };
  const entry = pendingStates.get(incomingState);
  if (!entry) return { valid: false };
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return { valid: false };
  if (expectedProvider && entry.provider !== expectedProvider) return { valid: false };

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const match =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);
  return match ? { valid: true, provider: entry.provider } : { valid: false };
}

export function saveAuthSession(sessionId: string, userId: string, provider: AuthMethod): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(sessionId, {
    userId,
    provider,
    expiresAt: now + SESSION_TTL_MS,
  });
}

export function getAuthSession(sessionId: string | undefined): AuthSessionEntry | null {
  if (!sessionId) return null;
  const entry = sessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return null;
  }
  return entry;
}

export function deleteAuthSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function normalizePhoneNumber(rawCountryCode: string, rawPhone: string): string | null {
  const ccDigits = rawCountryCode.replace(/\D/g, '');
  const phoneDigits = rawPhone.replace(/\D/g, '');
  if (phoneDigits.length < 7 || phoneDigits.length > 14) return null;
  const prefix = ccDigits || '91';
  const full = `${prefix}${phoneDigits}`;
  if (full.length < 8 || full.length > 16) return null;
  return `+${full}`;
}

export function createPhoneOtp(phone: string): { code?: string; retryAfterSec?: number } {
  const now = Date.now();
  for (const [key, entry] of phoneOtps.entries()) {
    if (entry.expiresAt <= now) phoneOtps.delete(key);
  }
  const existing = phoneOtps.get(phone);
  if (existing && now - existing.lastSentAt < OTP_COOLDOWN_MS) {
    return {
      retryAfterSec: Math.ceil((OTP_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000),
    };
  }
  while (phoneOtps.size >= MAX_OTP_ENTRIES) {
    const oldestKey = phoneOtps.keys().next().value;
    if (!oldestKey) break;
    phoneOtps.delete(oldestKey);
  }
  const code = String(crypto.randomInt(100000, 1000000));
  phoneOtps.set(phone, {
    codeHash: sha256Hex(`${phone}:${code}`),
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0,
  });
  return { code };
}

export function verifyPhoneOtp(phone: string, code: string): { ok: boolean; error?: string } {
  const cleanCode = code.replace(/\D/g, '');
  if (cleanCode.length !== 6) {
    return { ok: false, error: 'Enter the 6-digit verification code.' };
  }
  const entry = phoneOtps.get(phone);
  if (!entry) {
    return { ok: false, error: 'Please request a verification code first.' };
  }
  if (entry.expiresAt <= Date.now()) {
    phoneOtps.delete(phone);
    return { ok: false, error: 'Verification code expired. Please request a new one.' };
  }
  if (entry.attempts >= 5) {
    phoneOtps.delete(phone);
    return { ok: false, error: 'Too many invalid attempts. Request a fresh code.' };
  }
  entry.attempts += 1;
  const expectedBuf = Buffer.from(entry.codeHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(`${phone}:${cleanCode}`), 'utf8');
  const match =
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf);
  if (!match) {
    return { ok: false, error: 'Incorrect verification code. Please check and retry.' };
  }
  phoneOtps.delete(phone);
  return { ok: true };
}

export function renderOAuthCallbackHtml(
  success: boolean,
  provider: OAuthProviderId,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : {
        type: 'OAUTH_AUTH_ERROR',
        provider,
        error: errorMessage || 'Authentication failed',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Authentication successful. Returning to Chinki Party Live...'
    : 'Authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Chinki Party Live — Sign In</title></head>
  <body style="background:#070607;color:#FAF5E8;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;text-align:center;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}
