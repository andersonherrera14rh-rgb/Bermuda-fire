import path from 'node:path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getExpectedOrigin,
  getRedirectUri,
  getSessionLinkedAccounts,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveLinkedAccount,
  unlinkSessionProvider,
  type LinkedAccountInfo,
  type OAuthProvider,
} from './server/oauthHelpers.ts';
import {
  ensurePlayerIdRegistryInitialized,
  getPlayerIdRegistryStats,
  getRegisteredAccount,
  registerPlayerAccount,
  sanitizeExperienceLevel,
  updateRegisteredAccountOnboarding,
} from './server/playerIdRegistry.ts';
import {
  createMatchSessionToken,
  verifyMatchResultOnServer,
  type VerifiedGameMode,
} from './server/antiCheat.ts';
import {
  claimAllMailAttachments,
  claimMailAttachments,
  clearReadMailForPlayer,
  deleteMailForPlayer,
  getPlayerInbox,
  markMailAsRead,
  sendModeratorMail,
  setModeratorRole,
} from './server/mailService.ts';
import {
  ackOwnerCommands,
  getOwnerPanelSnapshot,
  isPlayerBannedSync,
  ownerAdjustCurrency,
  ownerModifyItem,
  ownerSetBanStatus,
  ownerSetPlayerBadges,
  ownerSetRank,
  syncPlayerWithOwnerService,
} from './server/ownerService.ts';
import {
  ensureSocialStoreInitialized,
  getPlayerLookupProfile,
  getSocialStateForPlayer,
  kickPartyMember,
  leaveParty,
  removeFriend,
  respondFriendRequest,
  respondMatchInvite,
  sanitizeSocialPlayerId,
  sendFriendRequest,
  sendMatchInvite,
  startPartyMatch,
  updatePartyTeamSize,
} from './server/socialService.ts';
import {
  addDevEvent,
  addDevMission,
  addOrUpdateCustomEvo,
  getPublicLiveOpsSnapshot,
  getStaffLiveOpsBundle,
  publishStagingToProduction,
  resetStagingFromProduction,
  updateCollabConfig,
  updateLuckConfig,
} from './server/liveOpsService.ts';

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

function isValidProvider(value: unknown): value is OAuthProvider {
  return value === 'google' || value === 'facebook';
}

function normalizeHost(rawHost: string): string {
  const trimmed = rawHost.trim().toLowerCase();
  if (trimmed.endsWith(':80')) return trimmed.slice(0, -3);
  if (trimmed.endsWith(':443')) return trimmed.slice(0, -4);
  return trimmed;
}

function getRequestHost(req: express.Request): string | null {
  const rawHost =
    (typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]?.trim()
      : undefined) || req.headers.host;
  return rawHost ? normalizeHost(rawHost) : null;
}

function matchesExpectedUrlOrigin(rawUrl: string, req: express.Request): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.origin.toLowerCase() === getExpectedOrigin().toLowerCase()) return true;
    const reqHost = getRequestHost(req);
    if (!reqHost) return false;
    return normalizeHost(parsed.host) === reqHost;
  } catch {
    return false;
  }
}

function isSameHostOrigin(req: express.Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader) return true;
  return matchesExpectedUrlOrigin(originHeader, req);
}

function isVerifiedAccountWriteRequest(req: express.Request): boolean {
  const originHeader = req.headers.origin;
  if (originHeader) {
    return matchesExpectedUrlOrigin(originHeader, req);
  }
  const refererHeader = req.headers.referer;
  if (refererHeader && !matchesExpectedUrlOrigin(refererHeader, req)) {
    return false;
  }
  return req.headers['x-requested-with'] === 'XMLHttpRequest';
}

const REGISTER_RATE_WINDOW_MS = 60_000;
const REGISTER_RATE_MAX_PER_IP = 40;
const RATE_LIMIT_MAX_BUCKETS = 5000;
const registerRateBuckets = new Map<string, number[]>();
const socialLookupRateBuckets = new Map<string, number[]>();
const socialStateRateBuckets = new Map<string, number[]>();
const socialWriteRateBuckets = new Map<string, number[]>();

function allowSlidingWindow(
  buckets: Map<string, number[]>,
  key: string,
  maxCount: number,
  windowMs: number
): boolean {
  const now = Date.now();
  const bucketId = key || 'unknown';
  const existing = buckets.get(bucketId) ?? [];
  const recent = existing.filter((ts) => now - ts < windowMs);

  if (recent.length >= maxCount) {
    buckets.set(bucketId, recent);
    return false;
  }

  recent.push(now);
  buckets.set(bucketId, recent);

  if (buckets.size > RATE_LIMIT_MAX_BUCKETS) {
    for (const [k, timestamps] of buckets.entries()) {
      const kept = timestamps.filter((ts) => now - ts < windowMs);
      if (kept.length === 0) {
        buckets.delete(k);
      } else {
        buckets.set(k, kept);
      }
      if (buckets.size <= RATE_LIMIT_MAX_BUCKETS) break;
    }
  }

  return true;
}

function allowAccountRegistrationFromIp(ip: string): boolean {
  return allowSlidingWindow(registerRateBuckets, ip, REGISTER_RATE_MAX_PER_IP, REGISTER_RATE_WINDOW_MS);
}

function isAuthorizedActorForSocial(req: express.Request, actorPlayerId: string): boolean {
  const registered = getRegisteredAccount(actorPlayerId);
  if (!registered?.providerKey) {
    return true;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const linked = getSessionLinkedAccounts(sid);
  const googleKey = linked.google?.id ? `google:${linked.google.id}` : null;
  const facebookKey = linked.facebook?.id ? `facebook:${linked.facebook.id}` : null;
  return registered.providerKey === googleKey || registered.providerKey === facebookKey;
}

app.get('/api/auth/status', (req, res) => {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const linked = getSessionLinkedAccounts(sid);
  res.json({
    configured: {
      google: Boolean(process.env['GOOGLE_CLIENT_ID'] && process.env['GOOGLE_CLIENT_SECRET']),
      facebook: Boolean(process.env['FACEBOOK_APP_ID'] && process.env['FACEBOOK_APP_SECRET']),
    },
    linked,
  });
});

app.get('/api/auth/url', (req, res) => {
  const provider = req.query['provider'];
  if (!isValidProvider(provider)) {
    res.status(400).json({ error: 'Proveedor OAuth no válido.' });
    return;
  }

  if (provider === 'google') {
    const clientId = process.env['GOOGLE_CLIENT_ID'];
    const clientSecret = process.env['GOOGLE_CLIENT_SECRET'];
    if (!clientId || !clientSecret) {
      res.status(400).json({
        error: 'Falta configurar GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en Settings > Secrets.',
        missingConfig: true,
      });
      return;
    }

    const { state, nonce } = createOAuthState('google');
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getRedirectUri('google'),
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'select_account',
      state,
    });
    res.json({ url: `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}` });
    return;
  }

  const appId = process.env['FACEBOOK_APP_ID'];
  const appSecret = process.env['FACEBOOK_APP_SECRET'];
  if (!appId || !appSecret) {
    res.status(400).json({
      error: 'Falta configurar FACEBOOK_APP_ID y FACEBOOK_APP_SECRET en Settings > Secrets.',
      missingConfig: true,
    });
    return;
  }

  const { state, nonce } = createOAuthState('facebook');
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: appId,
    redirect_uri: getRedirectUri('facebook'),
    response_type: 'code',
    scope: 'public_profile,email',
    state,
  });
  res.json({ url: `https://www.facebook.com/v20.0/dialog/oauth?${params.toString()}` });
});

app.get(['/auth/callback/google', '/auth/callback/google/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce, 'google')) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml('google', false, error || 'Estado OAuth inválido'));
    return;
  }

  try {
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env['GOOGLE_CLIENT_ID'] || '',
        client_secret: process.env['GOOGLE_CLIENT_SECRET'] || '',
        code,
        redirect_uri: getRedirectUri('google'),
      }),
    });

    const tokenData = (await tokenResp.json()) as { access_token?: string; error?: string };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error || 'Error al intercambiar código de Google');
    }

    const userResp = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
      },
    });
    const userData = (await userResp.json()) as {
      id?: string;
      name?: string;
      email?: string;
      picture?: string;
    };
    if (!userResp.ok || !userData.id) {
      throw new Error('No se pudo obtener el perfil de Google');
    }

    const account: LinkedAccountInfo = {
      provider: 'google',
      id: userData.id,
      name: userData.name || userData.email || 'Jugador Google',
      email: userData.email,
      avatarUrl: userData.picture,
      linkedAt: Date.now(),
    };

    const existingSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const sessionId = saveLinkedAccount(existingSid, account);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml('google', true));
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml('google', false, 'Error al vincular cuenta de Google'));
  }
});

app.get(['/auth/callback/facebook', '/auth/callback/facebook/'], async (req, res) => {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce, 'facebook')) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml('facebook', false, error || 'Estado OAuth inválido'));
    return;
  }

  try {
    const tokenResp = await fetch('https://graph.facebook.com/v20.0/oauth/access_token', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: process.env['FACEBOOK_APP_ID'] || '',
        client_secret: process.env['FACEBOOK_APP_SECRET'] || '',
        redirect_uri: getRedirectUri('facebook'),
        code,
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: { message?: string };
    };
    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error?.message || 'Error al intercambiar código de Facebook');
    }

    const userResp = await fetch(
      'https://graph.facebook.com/me?fields=id,name,email,picture.type(large)',
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
        },
      }
    );
    const userData = (await userResp.json()) as {
      id?: string;
      name?: string;
      email?: string;
      picture?: { data?: { url?: string } };
    };
    if (!userResp.ok || !userData.id) {
      throw new Error('No se pudo obtener el perfil de Facebook');
    }

    const account: LinkedAccountInfo = {
      provider: 'facebook',
      id: userData.id,
      name: userData.name || 'Jugador Facebook',
      email: userData.email,
      avatarUrl: userData.picture?.data?.url,
      linkedAt: Date.now(),
    };

    const existingSid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const sessionId = saveLinkedAccount(existingSid, account);
    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    res.type('html').send(renderOAuthCallbackHtml('facebook', true));
  } catch (err) {
    console.error('Facebook OAuth callback error:', err);
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml('facebook', false, 'Error al vincular cuenta de Facebook'));
  }
});

app.post('/api/auth/unlink', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const provider = req.body?.provider;
  if (!isValidProvider(provider)) {
    res.status(400).json({ error: 'Proveedor no válido' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const linked = unlinkSessionProvider(sid, provider);
  res.json({ ok: true, linked });
});

app.post('/api/auth/logout', (req, res) => {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  deleteSession(sid);
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
});

app.post('/api/accounts/register', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isVerifiedAccountWriteRequest(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!allowAccountRegistrationFromIp(clientIp)) {
    res.status(429).json({
      error: 'Demasiados intentos de registro. Espera un momento e inténtalo de nuevo.',
    });
    return;
  }

  if (req.body !== undefined && (!req.body || typeof req.body !== 'object' || Array.isArray(req.body))) {
    res.status(400).json({ error: 'Solicitud de registro no válida' });
    return;
  }

  const body = (req.body ?? {}) as {
    nickname?: unknown;
    provider?: unknown;
    experienceLevel?: unknown;
    forceNew?: unknown;
  };

  if (body.nickname !== undefined && body.nickname !== null && typeof body.nickname !== 'string') {
    res.status(400).json({ error: 'El nombre de jugador no es válido' });
    return;
  }

  if (body.provider !== undefined && body.provider !== null && !isValidProvider(body.provider)) {
    res.status(400).json({ error: 'Proveedor OAuth no válido' });
    return;
  }

  let validatedExperienceLevel: ReturnType<typeof sanitizeExperienceLevel>;
  if (body.experienceLevel !== undefined && body.experienceLevel !== null) {
    validatedExperienceLevel = sanitizeExperienceLevel(body.experienceLevel);
    if (!validatedExperienceLevel) {
      res.status(400).json({ error: 'Nivel de experiencia no válido' });
      return;
    }
  }

  let verifiedProviderKey: string | undefined;
  if (isValidProvider(body.provider)) {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const linked = getSessionLinkedAccounts(sid);
    const linkedInfo = linked[body.provider];
    if (!linkedInfo?.id) {
      res.status(401).json({ error: 'Sesión OAuth no verificada para este proveedor' });
      return;
    }
    verifiedProviderKey = `${body.provider}:${linkedInfo.id}`;
  } else if (typeof body.nickname === 'string') {
    const cleaned = body.nickname.replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (cleaned.length > 0 && cleaned.length < 3) {
      res.status(400).json({ error: 'El nombre debe tener al menos 3 caracteres' });
      return;
    }
  }

  try {
    // Client-supplied playerId/sequence fields are intentionally ignored; the server assigns IDs strictly in order.
    const result = await registerPlayerAccount({
      nickname: body.nickname,
      providerKey: verifiedProviderKey,
      experienceLevel: validatedExperienceLevel,
      forceNew: body.forceNew === true,
    });
    res.status(result.isNew ? 201 : 200).json(result);
  } catch (err) {
    console.error('Error registering player ID:', err);
    res.status(503).json({ error: 'No se pudo asignar el ID de jugador' });
  }
});

app.patch('/api/accounts/me/onboarding', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!isVerifiedAccountWriteRequest(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!allowAccountRegistrationFromIp(clientIp)) {
    res.status(429).json({
      error: 'Demasiados intentos. Espera un momento e inténtalo de nuevo.',
    });
    return;
  }

  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const linked = getSessionLinkedAccounts(sid);
  const allowedProviderKeys: string[] = [];
  if (linked.google?.id) allowedProviderKeys.push(`google:${linked.google.id}`);
  if (linked.facebook?.id) allowedProviderKeys.push(`facebook:${linked.facebook.id}`);
  if (allowedProviderKeys.length === 0) {
    res.status(401).json({ error: 'Sesión OAuth requerida para actualizar la cuenta' });
    return;
  }

  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    res.status(400).json({ error: 'Solicitud no válida' });
    return;
  }

  const body = req.body as {
    playerId?: unknown;
    nickname?: unknown;
    experienceLevel?: unknown;
  };

  if (typeof body.playerId !== 'string' || !/^\d{4,16}$/.test(body.playerId.trim())) {
    res.status(400).json({ error: 'ID de jugador no válido' });
    return;
  }

  if (typeof body.nickname !== 'string') {
    res.status(400).json({ error: 'El nombre de jugador no es válido' });
    return;
  }
  const cleanNickname = body.nickname.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (cleanNickname.length < 3 || cleanNickname.length > 18) {
    res.status(400).json({ error: 'El nombre debe tener entre 3 y 18 caracteres' });
    return;
  }

  const cleanLevel = sanitizeExperienceLevel(body.experienceLevel);
  if (!cleanLevel) {
    res.status(400).json({ error: 'Nivel de experiencia no válido' });
    return;
  }

  try {
    const updated = await updateRegisteredAccountOnboarding({
      playerId: body.playerId.trim(),
      allowedProviderKeys,
      nickname: cleanNickname,
      experienceLevel: cleanLevel,
    });
    if (!updated) {
      res.status(403).json({ error: 'No tienes permiso para actualizar esta cuenta' });
      return;
    }
    res.json({
      playerId: updated.playerId,
      nickname: updated.nickname,
      ...(updated.experienceLevel ? { experienceLevel: updated.experienceLevel } : {}),
    });
  } catch (err) {
    console.error('Error updating account onboarding:', err);
    res.status(503).json({ error: 'No se pudo guardar la configuración de la cuenta' });
  }
});

app.get('/api/accounts/stats', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    res.json(getPlayerIdRegistryStats());
  } catch (err) {
    console.error('Error reading player ID stats:', err);
    res.status(503).json({ error: 'No se pudo consultar el registro de IDs' });
  }
});

app.get('/api/accounts/:playerId', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const playerId = req.params['playerId'];
  if (!playerId || !/^\d{4,16}$/.test(playerId)) {
    res.status(400).json({ error: 'ID de jugador no válido' });
    return;
  }
  try {
    const account = getRegisteredAccount(playerId);
    if (!account) {
      res.status(404).json({ error: 'Jugador no encontrado' });
      return;
    }
    res.json({
      playerId: account.playerId,
      sequence: account.sequence,
      nickname: account.nickname,
      ...(account.experienceLevel ? { experienceLevel: account.experienceLevel } : {}),
      createdAt: account.createdAt,
    });
  } catch (err) {
    console.error('Error reading registered player account:', err);
    res.status(503).json({ error: 'No se pudo consultar la cuenta del jugador' });
  }
});

app.post('/api/anticheat/match-start', (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
    playerId?: unknown;
    mode?: unknown;
  };
  const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : 'guest';
  const banInfo = isPlayerBannedSync(playerId);
  if (banInfo.banned) {
    res.status(403).json({
      error: `Cuenta suspendida: ${banInfo.reason || 'Baneada por el dueño'}`,
      banned: true,
    });
    return;
  }
  const mode: VerifiedGameMode =
    body.mode === 'clash_squad' || body.mode === 'training' ? body.mode : 'br_bermuda';

  const session = createMatchSessionToken(playerId, mode);
  res.json(session);
});

app.post('/api/anticheat/verify-match', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
    string,
    unknown
  >;
  try {
    const result = await verifyMatchResultOnServer(body);
    res.status(result.blocked ? 403 : 200).json(result);
  } catch (err) {
    console.error('Error verifying match result:', err);
    res.status(500).json({ error: 'Error en la verificación anti-trampas' });
  }
});

function getSessionOAuthEmail(req: express.Request): string | null {
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const linked = getSessionLinkedAccounts(sid);
  return linked.google?.email ?? linked.facebook?.email ?? null;
}

app.get('/api/mail/inbox', async (req, res) => {
  const playerId = typeof req.query['playerId'] === 'string' ? req.query['playerId'] : 'guest';
  try {
    const inbox = await getPlayerInbox(playerId, getSessionOAuthEmail(req));
    res.json(inbox);
  } catch (err) {
    console.error('Error loading inbox:', err);
    res.status(500).json({ error: 'No se pudo cargar el correo del juego' });
  }
});

app.post('/api/mail/read', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await markMailAsRead(body['playerId'], body['mailId']);
  res.json(result);
});

app.post('/api/mail/claim', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await claimMailAttachments(body['playerId'], body['mailId']);
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/mail/claim-all', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await claimAllMailAttachments(body['playerId']);
  res.json(result);
});

app.post('/api/mail/delete', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await deleteMailForPlayer(body['playerId'], body['mailId']);
  res.status(result.ok ? 200 : 400).json(result);
});

app.post('/api/mail/clear-read', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await clearReadMailForPlayer(body['playerId']);
  res.json(result);
});

app.post('/api/mail/send', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await sendModeratorMail({
    actorPlayerId: body['actorPlayerId'],
    actorNickname: body['actorNickname'],
    oauthEmail: getSessionOAuthEmail(req),
    title: body['title'],
    body: body['body'],
    category: body['category'],
    targetPlayerId: body['targetPlayerId'],
    attachments: body['attachments'],
  });
  res.status(result.ok ? 201 : 403).json(result);
});

app.post('/api/mail/moderators', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await setModeratorRole({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    targetPlayerId: body['targetPlayerId'],
    isModerator: body['isModerator'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

// Owner Panel & Player Badges/Sync Routes
app.post('/api/owner/sync', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const linked = getSessionLinkedAccounts(sid);
  const requestedAvatarId = body['avatarId'];
  const verifiedAvatarUrl =
    requestedAvatarId === 'google'
      ? linked.google?.avatarUrl
      : requestedAvatarId === 'facebook'
        ? linked.facebook?.avatarUrl
        : undefined;
  try {
    const data = await syncPlayerWithOwnerService({
      playerId: body['playerId'],
      nickname: body['nickname'],
      level: body['level'],
      xp: body['xp'],
      diamonds: body['diamonds'],
      gold: body['gold'],
      rankPoints: body['rankPoints'],
      clashStars: body['clashStars'],
      booyahs: body['booyahs'],
      matches: body['matches'],
      totalKills: body['totalKills'],
      selectedCharacter: body['selectedCharacter'],
      avatarId: requestedAvatarId,
      avatarUrl: verifiedAvatarUrl,
      signature: body['signature'],
      favoriteWeapon: body['favoriteWeapon'],
      loadout: body['loadout'],
      ownedWeaponSkinIds: body['ownedWeaponSkinIds'],
      equippedWeaponSkins: body['equippedWeaponSkins'],
      ownedCosmeticIds: body['ownedCosmeticIds'],
      equippedCosmetics: body['equippedCosmetics'],
      ownedEmoteIds: body['ownedEmoteIds'],
      equippedEmotes: body['equippedEmotes'],
      skillLoadout: body['skillLoadout'],
      ackedSeq: body['ackedSeq'],
      oauthEmail: getSessionOAuthEmail(req),
    });
    res.json(data);
  } catch (err) {
    console.error('Owner sync error:', err);
    res.status(500).json({ error: 'Error sincronizando estado del jugador' });
  }
});

app.post('/api/owner/ack', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await ackOwnerCommands(body['playerId'], body['ackedSeq']);
  res.json(result);
});

app.get('/api/owner/panel', async (req, res) => {
  const actorPlayerId =
    typeof req.query['actorPlayerId'] === 'string' ? req.query['actorPlayerId'] : '';
  const result = await getOwnerPanelSnapshot(actorPlayerId, getSessionOAuthEmail(req));
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/owner/badges', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await ownerSetPlayerBadges({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    targetPlayerId: body['targetPlayerId'],
    verified: body['verified'],
    moderator: body['moderator'],
    owner: body['owner'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/owner/currency', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await ownerAdjustCurrency({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    targetPlayerId: body['targetPlayerId'],
    currency: body['currency'],
    action: body['action'],
    amount: body['amount'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/owner/rank', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await ownerSetRank({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    targetPlayerId: body['targetPlayerId'],
    rankPoints: body['rankPoints'],
    clashStars: body['clashStars'],
    level: body['level'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/owner/item', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await ownerModifyItem({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    targetPlayerId: body['targetPlayerId'],
    itemType: body['itemType'],
    itemId: body['itemId'],
    action: body['action'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/owner/ban', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await ownerSetBanStatus({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    targetPlayerId: body['targetPlayerId'],
    banned: body['banned'],
    reason: body['reason'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

// LiveOps: Collaborations & Internal Dev Panel (Staging vs Production)
app.get('/api/liveops/public', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(getPublicLiveOpsSnapshot());
});

app.get('/api/liveops/staff', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const actorPlayerId =
    typeof req.query['actorPlayerId'] === 'string' ? req.query['actorPlayerId'] : '';
  const result = getStaffLiveOpsBundle(actorPlayerId, getSessionOAuthEmail(req));
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/liveops/collab', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await updateCollabConfig({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    env: body['env'],
    active: body['active'],
    name: body['name'],
    theme: body['theme'],
    decorateLobby: body['decorateLobby'],
    decorateMaps: body['decorateMaps'],
    musicEnabled: body['musicEnabled'],
    specialItemsSummary: body['specialItemsSummary'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/liveops/dev/evo', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await addOrUpdateCustomEvo({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    env: body['env'],
    name: body['name'],
    weaponId: body['weaponId'],
    primaryColor: body['primaryColor'],
    accentColor: body['accentColor'],
    emissiveColor: body['emissiveColor'],
    fireEffectLabel: body['fireEffectLabel'],
    killEffectLabel: body['killEffectLabel'],
    emoteName: body['emoteName'],
    attrLabel: body['attrLabel'],
    attrDelta: body['attrDelta'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/liveops/dev/luck', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await updateLuckConfig({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    env: body['env'],
    name: body['name'],
    theme: body['theme'],
    diamondCost: body['diamondCost'],
    ticketCost: body['ticketCost'],
    pitySpins: body['pitySpins'],
    active: body['active'],
    prizes: body['prizes'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/liveops/dev/event', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await addDevEvent({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    env: body['env'],
    title: body['title'],
    kind: body['kind'],
    description: body['description'],
    rewardSummary: body['rewardSummary'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/liveops/dev/mission', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await addDevMission({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
    env: body['env'],
    period: body['period'],
    title: body['title'],
    goal: body['goal'],
    metric: body['metric'],
    rewardTokens: body['rewardTokens'],
    rewardCrates: body['rewardCrates'],
    rewardDiamonds: body['rewardDiamonds'],
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/liveops/dev/publish-staging', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await publishStagingToProduction({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
  });
  res.status(result.ok ? 200 : 403).json(result);
});

app.post('/api/liveops/dev/reset-staging', async (req, res) => {
  if (!isSameHostOrigin(req)) {
    res.status(403).json({ error: 'Origen no permitido' });
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>;
  const result = await resetStagingFromProduction({
    actorPlayerId: body['actorPlayerId'],
    oauthEmail: getSessionOAuthEmail(req),
  });
  res.status(result.ok ? 200 : 403).json(result);
});

// Social: Player Search by ID, Friends & Match Invitations
app.get('/api/social/player/:playerId', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!allowSlidingWindow(socialLookupRateBuckets, clientIp, 120, 60_000)) {
    res.status(429).json({ ok: false, error: 'Demasiadas búsquedas. Espera unos segundos.' });
    return;
  }

  const targetId = req.params['playerId'];
  const rawViewerId = typeof req.query['viewerId'] === 'string' ? req.query['viewerId'] : '';
  const cleanViewerId = sanitizeSocialPlayerId(rawViewerId);
  const effectiveViewerId =
    cleanViewerId && isAuthorizedActorForSocial(req, cleanViewerId) ? cleanViewerId : undefined;

  try {
    const result = getPlayerLookupProfile(targetId, effectiveViewerId);
    if (!result.ok) {
      const status = /^\d{4,16}$/.test((targetId || '').trim()) ? 404 : 400;
      res.status(status).json(result);
      return;
    }
    res.json(result);
  } catch (err) {
    console.error('Error looking up player profile:', err);
    res.status(503).json({ ok: false, error: 'No se pudo consultar el perfil del jugador.' });
  }
});

app.get('/api/social/state', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!allowSlidingWindow(socialStateRateBuckets, clientIp, 180, 60_000)) {
    res.status(429).json({ error: 'Demasiadas consultas seguidas. Espera unos segundos.' });
    return;
  }
  const rawPlayerId = typeof req.query['playerId'] === 'string' ? req.query['playerId'] : '';
  const playerId = sanitizeSocialPlayerId(rawPlayerId);
  if (!playerId) {
    res.status(400).json({ error: 'ID de jugador no válido.' });
    return;
  }
  if (!isAuthorizedActorForSocial(req, playerId)) {
    res.status(401).json({ error: 'Inicia sesión con tu cuenta vinculada para continuar.' });
    return;
  }
  try {
    const state = getSocialStateForPlayer(playerId);
    if (!state) {
      res.status(404).json({ error: 'Jugador no encontrado.' });
      return;
    }
    res.json(state);
  } catch (err) {
    console.error('Error loading social state:', err);
    res.status(503).json({ error: 'No se pudo cargar la lista de amigos.' });
  }
});

function guardSocialWrite(
  req: express.Request,
  res: express.Response
): { actorPlayerId: string; body: Record<string, unknown> } | null {
  res.setHeader('Cache-Control', 'no-store');
  if (!isVerifiedAccountWriteRequest(req)) {
    res.status(403).json({ ok: false, error: 'Origen no permitido.' });
    return null;
  }
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  if (!allowSlidingWindow(socialWriteRateBuckets, clientIp, 60, 60_000)) {
    res.status(429).json({ ok: false, error: 'Demasiadas acciones seguidas. Espera un momento.' });
    return null;
  }
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    res.status(400).json({ ok: false, error: 'Solicitud no válida.' });
    return null;
  }
  const body = req.body as Record<string, unknown>;
  const actorPlayerId = sanitizeSocialPlayerId(body['actorPlayerId']);
  if (!actorPlayerId) {
    res.status(400).json({ ok: false, error: 'ID de jugador no válido.' });
    return null;
  }
  if (!isAuthorizedActorForSocial(req, actorPlayerId)) {
    res.status(401).json({ ok: false, error: 'Sesión no autorizada para esta cuenta.' });
    return null;
  }
  return { actorPlayerId, body };
}

app.post('/api/social/friends/request', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await sendFriendRequest(ctx.actorPlayerId, ctx.body['targetPlayerId']);
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error sending friend request:', err);
    res.status(503).json({ ok: false, error: 'No se pudo enviar la solicitud de amistad.' });
  }
});

app.post('/api/social/friends/respond', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await respondFriendRequest(
      ctx.actorPlayerId,
      ctx.body['requestId'],
      ctx.body['action']
    );
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error responding to friend request:', err);
    res.status(503).json({ ok: false, error: 'No se pudo responder la solicitud de amistad.' });
  }
});

app.post('/api/social/friends/remove', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await removeFriend(ctx.actorPlayerId, ctx.body['targetPlayerId']);
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error removing friend:', err);
    res.status(503).json({ ok: false, error: 'No se pudo eliminar al amigo.' });
  }
});

app.post('/api/social/invites/send', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await sendMatchInvite(
      ctx.actorPlayerId,
      ctx.body['targetPlayerId'],
      ctx.body['mode'],
      ctx.body['teamSize']
    );
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error sending match invite:', err);
    res.status(503).json({ ok: false, error: 'No se pudo enviar la solicitud de partida.' });
  }
});

app.post('/api/social/invites/respond', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await respondMatchInvite(
      ctx.actorPlayerId,
      ctx.body['inviteId'],
      ctx.body['action']
    );
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error responding to match invite:', err);
    res.status(503).json({ ok: false, error: 'No se pudo responder la invitación de partida.' });
  }
});

app.post('/api/social/party/size', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await updatePartyTeamSize(ctx.actorPlayerId, ctx.body['teamSize']);
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error updating party team size:', err);
    res.status(503).json({ ok: false, error: 'No se pudo actualizar el tamaño del equipo.' });
  }
});

app.post('/api/social/party/leave', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await leaveParty(ctx.actorPlayerId);
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error leaving party:', err);
    res.status(503).json({ ok: false, error: 'No se pudo salir del equipo.' });
  }
});

app.post('/api/social/party/kick', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await kickPartyMember(ctx.actorPlayerId, ctx.body['targetPlayerId']);
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error kicking party member:', err);
    res.status(503).json({ ok: false, error: 'No se pudo retirar al jugador del equipo.' });
  }
});

app.post('/api/social/party/start', async (req, res) => {
  const ctx = guardSocialWrite(req, res);
  if (!ctx) return;
  try {
    const result = await startPartyMatch(
      ctx.actorPlayerId,
      ctx.body['mode'],
      ctx.body['teamSize']
    );
    res.status(result.status ?? (result.ok ? 200 : 400)).json(result);
  } catch (err) {
    console.error('Error starting party match:', err);
    res.status(503).json({ ok: false, error: 'No se pudo iniciar la partida del equipo.' });
  }
});

async function startServer() {
  await ensurePlayerIdRegistryInitialized();
  await ensureSocialStoreInitialized();
  const port = Number(process.env['PORT'] || 3000);
  if (process.env['NODE_ENV'] !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve('dist');
    app.use(express.static(distPath));
    app.get(/.*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
