import crypto from 'node:crypto';

export type OAuthProvider = 'google' | 'facebook';

export interface LinkedAccountInfo {
  provider: OAuthProvider;
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
  linkedAt: number;
}

export interface LinkedAccountsMap {
  google?: LinkedAccountInfo;
  facebook?: LinkedAccountInfo;
}

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

interface PendingStateEntry {
  provider: OAuthProvider;
  nonceHash: string;
  expiresAt: number;
}

interface SessionEntry {
  linked: LinkedAccountsMap;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __bermudaPendingOAuthStates?: Map<string, PendingStateEntry>;
  __bermudaOAuthSessions?: Map<string, SessionEntry>;
};

const pendingStates = (globalStore.__bermudaPendingOAuthStates ??= new Map());
const sessions = (globalStore.__bermudaOAuthSessions ??= new Map());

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
  return Boolean(originHeader && originHeader === getExpectedOrigin());
}

export function getRedirectUri(provider: OAuthProvider): string {
  return `${getAppUrl()}/auth/callback/${provider}`;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function createOAuthState(provider: OAuthProvider): { state: string; nonce: string } {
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
    provider,
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
  expectedProvider: OAuthProvider
): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = pendingStates.get(incomingState);
  if (!entry) return false;
  pendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return false;
  if (entry.provider !== expectedProvider) return false;

  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    crypto.timingSafeEqual(expectedBuf, actualBuf)
  );
}

function pruneSessions(now: number) {
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
}

export function getSessionLinkedAccounts(sessionId: string | undefined): LinkedAccountsMap {
  if (!sessionId) return {};
  const entry = sessions.get(sessionId);
  if (!entry) return {};
  if (entry.expiresAt <= Date.now()) {
    sessions.delete(sessionId);
    return {};
  }
  return entry.linked;
}

export function saveLinkedAccount(
  existingSessionId: string | undefined,
  account: LinkedAccountInfo
): string {
  const now = Date.now();
  pruneSessions(now);
  const existing = existingSessionId ? sessions.get(existingSessionId) : undefined;
  const sessionId =
    existing && existing.expiresAt > now
      ? existingSessionId!
      : crypto.randomBytes(32).toString('hex');
  const prevLinked = existing && existing.expiresAt > now ? existing.linked : {};

  sessions.set(sessionId, {
    linked: {
      ...prevLinked,
      [account.provider]: account,
    },
    expiresAt: now + SESSION_TTL_MS,
  });
  return sessionId;
}

export function unlinkSessionProvider(
  sessionId: string | undefined,
  provider: OAuthProvider
): LinkedAccountsMap {
  if (!sessionId) return {};
  const entry = sessions.get(sessionId);
  if (!entry || entry.expiresAt <= Date.now()) {
    if (sessionId) sessions.delete(sessionId);
    return {};
  }
  const nextLinked: LinkedAccountsMap = { ...entry.linked };
  delete nextLinked[provider];
  entry.linked = nextLinked;
  return nextLinked;
}

export function deleteSession(sessionId: string | undefined): void {
  if (sessionId) sessions.delete(sessionId);
}

export function renderOAuthCallbackHtml(
  provider: OAuthProvider,
  success: boolean,
  errorMessage?: string
): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', provider }
    : {
        type: 'OAUTH_AUTH_ERROR',
        provider,
        error: errorMessage || 'Error de autenticación',
      };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Cuenta vinculada correctamente. Esta ventana se cerrará automáticamente.'
    : 'No se pudo vincular la cuenta. Puedes cerrar esta ventana e intentar de nuevo.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Bermuda Fire · OAuth</title></head>
  <body style="background:#0B0F17;color:#F8FAFC;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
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
