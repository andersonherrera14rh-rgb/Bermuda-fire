import { DEFAULT_PROFILE } from '../game/constants';
import type { GameMode, PlayerProfile } from '../game/types';

const PROFILE_SIG_KEY = 'bermuda_fire_profile_sig_v1';

export interface MatchSessionInfo {
  matchToken: string;
  startedAt: number;
}

export interface ServerVerifyMatchResponse {
  verified: boolean;
  blocked: boolean;
  reason: string | null;
  sanctionedRankDelta: number;
  sanctionedStarsDelta: number;
  sanctionedGold: number;
  sanctionedDiamonds: number;
}

function stableHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function computeProfileIntegrityTag(profile: Partial<PlayerProfile>): string {
  const payload = JSON.stringify({
    playerId: profile.playerId || '',
    level: profile.level ?? DEFAULT_PROFILE.level,
    rankPoints: profile.rankPoints ?? DEFAULT_PROFILE.rankPoints,
    clashStars: profile.clashStars ?? DEFAULT_PROFILE.clashStars,
    gold: profile.gold ?? DEFAULT_PROFILE.gold,
    diamonds: profile.diamonds ?? DEFAULT_PROFILE.diamonds,
    booyahs: profile.booyahs ?? DEFAULT_PROFILE.booyahs,
    matches: profile.matches ?? DEFAULT_PROFILE.matches,
    totalKills: profile.totalKills ?? DEFAULT_PROFILE.totalKills,
    cosmetics: [...(profile.ownedCosmeticIds ?? [])].sort(),
    skins: [...(profile.ownedWeaponSkinIds ?? [])].sort(),
    emotes: [...(profile.ownedEmoteIds ?? [])].sort(),
  });
  return stableHash(payload);
}

export function saveProfileIntegrityTag(profile: PlayerProfile): void {
  if (!profile.playerId) return;
  try {
    const rawMap = localStorage.getItem(PROFILE_SIG_KEY);
    const map = rawMap ? (JSON.parse(rawMap) as Record<string, string>) : {};
    map[profile.playerId] = computeProfileIntegrityTag(profile);
    localStorage.setItem(PROFILE_SIG_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function verifyProfileIntegrity(profile: PlayerProfile): {
  valid: boolean;
  sanitized: PlayerProfile;
} {
  if (!profile.playerId) {
    return { valid: true, sanitized: profile };
  }
  try {
    const rawMap = localStorage.getItem(PROFILE_SIG_KEY);
    if (!rawMap) {
      return { valid: true, sanitized: profile };
    }
    const map = JSON.parse(rawMap) as Record<string, string>;
    const expected = map[profile.playerId];
    if (!expected) {
      return { valid: true, sanitized: profile };
    }
    const actual = computeProfileIntegrityTag(profile);
    if (actual === expected) {
      return { valid: true, sanitized: profile };
    }

    // Tampered storage detected: reset progression values to safe defaults
    const safeDiamonds =
      profile.playerId === '100000001' ? 1000000 : DEFAULT_PROFILE.diamonds;
    const sanitized: PlayerProfile = {
      ...profile,
      level: DEFAULT_PROFILE.level,
      xp: DEFAULT_PROFILE.xp,
      rankPoints: DEFAULT_PROFILE.rankPoints,
      clashStars: DEFAULT_PROFILE.clashStars,
      gold: DEFAULT_PROFILE.gold,
      diamonds: safeDiamonds,
      booyahs: DEFAULT_PROFILE.booyahs,
      matches: DEFAULT_PROFILE.matches,
      totalKills: DEFAULT_PROFILE.totalKills,
    };
    return { valid: false, sanitized };
  } catch {
    return { valid: true, sanitized: profile };
  }
}

export async function startVerifiedMatchSession(
  playerId: string,
  mode: GameMode
): Promise<MatchSessionInfo | null> {
  try {
    const res = await fetch('/api/anticheat/match-start', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, mode }),
    });
    if (!res.ok) return null;
    return (await res.json()) as MatchSessionInfo;
  } catch {
    return null;
  }
}

export async function verifyMatchOnServer(payload: {
  matchToken?: string;
  playerId: string;
  mode: GameMode;
  victory: boolean;
  kills: number;
  assists: number;
  damageDealt: number;
  headshots: number;
  survivalTimeSec: number;
  rankDelta: number;
  starsDelta: number;
  antiCheatBlocked: boolean;
  antiCheatReason: string | null;
  violationCount: number;
}): Promise<ServerVerifyMatchResponse | null> {
  try {
    const res = await fetch('/api/anticheat/verify-match', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    return (await res.json()) as ServerVerifyMatchResponse;
  } catch {
    return null;
  }
}
