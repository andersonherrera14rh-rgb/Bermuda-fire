import type { PlayerExperienceLevel } from '../game/types';
import type { OAuthProvider } from './oauthClient';

export const START_PLAYER_ID = 1000000002;
const VALID_PLAYER_ID_RE = /^\d{4,16}$/;

function isValidExperienceLevel(value: unknown): value is PlayerExperienceLevel {
  return value === 'novice' || value === 'intermediate' || value === 'veteran';
}

export interface RegisterAccountPayload {
  nickname?: string;
  provider?: OAuthProvider;
  experienceLevel?: PlayerExperienceLevel;
  forceNew?: boolean;
}

export interface RegisterAccountResponse {
  playerId: string;
  sequence: number;
  isNew: boolean;
  nickname: string;
  experienceLevel?: PlayerExperienceLevel;
}

export async function registerNewAccountOnServer(
  payload: RegisterAccountPayload = {}
): Promise<RegisterAccountResponse> {
  const requestBody: RegisterAccountPayload = {};
  if (typeof payload.nickname === 'string') {
    requestBody.nickname = payload.nickname.trim().slice(0, 18);
  }
  if (payload.provider === 'google' || payload.provider === 'facebook') {
    requestBody.provider = payload.provider;
  }
  if (isValidExperienceLevel(payload.experienceLevel)) {
    requestBody.experienceLevel = payload.experienceLevel;
  }
  if (payload.forceNew === true) {
    requestBody.forceNew = true;
  }

  const res = await fetch('/api/accounts/register', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest',
    },
    body: JSON.stringify(requestBody),
  });

  if (!res.ok) {
    const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errBody?.error || 'No se pudo crear la cuenta en el servidor');
  }

  const data = (await res.json()) as Partial<RegisterAccountResponse> | null;
  if (
    !data ||
    typeof data.playerId !== 'string' ||
    !VALID_PLAYER_ID_RE.test(data.playerId) ||
    Number(data.playerId) < START_PLAYER_ID ||
    typeof data.sequence !== 'number' ||
    !Number.isSafeInteger(data.sequence) ||
    typeof data.nickname !== 'string'
  ) {
    throw new Error('El servidor devolvió un ID de jugador inválido');
  }

  return {
    playerId: data.playerId,
    sequence: data.sequence,
    isNew: Boolean(data.isNew),
    nickname: data.nickname,
    ...(isValidExperienceLevel(data.experienceLevel)
      ? { experienceLevel: data.experienceLevel }
      : {}),
  };
}

export async function updateAccountOnboardingOnServer(payload: {
  playerId: string;
  nickname: string;
  experienceLevel: PlayerExperienceLevel;
}): Promise<boolean> {
  if (!VALID_PLAYER_ID_RE.test(payload.playerId)) return false;
  if (!isValidExperienceLevel(payload.experienceLevel)) return false;

  try {
    const res = await fetch('/api/accounts/me/onboarding', {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        playerId: payload.playerId,
        nickname: payload.nickname.trim().slice(0, 18),
        experienceLevel: payload.experienceLevel,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
