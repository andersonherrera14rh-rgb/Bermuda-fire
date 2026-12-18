import type {
  EmoteId,
  OwnerGrantCommand,
  OwnerPlayerSnapshot,
  PlayerBadgesState,
  PlayerBanInfo,
  PlayerProfile,
} from '../game/types';

export interface OwnerSyncPayload {
  isOwner: boolean;
  selfBadges: PlayerBadgesState;
  selfBan: PlayerBanInfo;
  badgesByPlayerId: Record<string, PlayerBadgesState>;
  pendingCommands: OwnerGrantCommand[];
}

export async function syncOwnerPlayerState(
  profile: PlayerProfile,
  ackedSeq: number
): Promise<OwnerSyncPayload | null> {
  try {
    const publicAvatarUrl =
      profile.avatarId === 'google'
        ? profile.linkedAccounts?.google?.avatarUrl
        : profile.avatarId === 'facebook'
          ? profile.linkedAccounts?.facebook?.avatarUrl
          : undefined;
    const res = await fetch('/api/owner/sync', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: profile.playerId || '',
        nickname: profile.nickname,
        level: profile.level,
        xp: profile.xp,
        diamonds: profile.diamonds,
        gold: profile.gold,
        evoTokens: profile.evoTokens ?? 0,
        christmasCrates: profile.christmasCrates ?? 0,
        luckTickets: profile.luckTickets ?? 0,
        rankPoints: profile.rankPoints,
        clashStars: profile.clashStars,
        booyahs: profile.booyahs,
        matches: profile.matches,
        totalKills: profile.totalKills,
        selectedCharacter: profile.selectedCharacter,
        avatarId: profile.avatarId,
        avatarUrl: publicAvatarUrl,
        signature: profile.signature,
        favoriteWeapon: profile.favoriteWeapon,
        loadout: profile.loadout,
        ownedWeaponSkinIds: profile.ownedWeaponSkinIds ?? [],
        equippedWeaponSkins: profile.equippedWeaponSkins ?? {},
        ownedCosmeticIds: profile.ownedCosmeticIds ?? [],
        equippedCosmetics: profile.equippedCosmetics ?? {},
        ownedEmoteIds: profile.ownedEmoteIds ?? [],
        equippedEmotes: profile.equippedEmotes ?? [],
        skillLoadout: profile.skillLoadout,
        ackedSeq,
      }),
    });
    if (!res.ok) return null;
    return (await res.json()) as OwnerSyncPayload;
  } catch {
    return null;
  }
}

export async function ackOwnerCommandsOnServer(
  playerId: string,
  ackedSeq: number
): Promise<boolean> {
  try {
    const res = await fetch('/api/owner/ack', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, ackedSeq }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchOwnerPanelPlayers(actorPlayerId: string): Promise<{
  ok: boolean;
  error?: string;
  players: OwnerPlayerSnapshot[];
}> {
  try {
    const res = await fetch(
      `/api/owner/panel?actorPlayerId=${encodeURIComponent(actorPlayerId || '')}`,
      { credentials: 'include' }
    );
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      players?: OwnerPlayerSnapshot[];
    };
    return {
      ok: Boolean(res.ok && data.ok),
      error: data.error,
      players: Array.isArray(data.players) ? data.players : [],
    };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor', players: [] };
  }
}

export async function ownerUpdateBadgesOnServer(payload: {
  actorPlayerId: string;
  targetPlayerId: string;
  verified?: boolean;
  moderator?: boolean;
  owner?: boolean;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  try {
    const res = await fetch('/api/owner/badges', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string; player?: OwnerPlayerSnapshot };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor' };
  }
}

export async function ownerAdjustCurrencyOnServer(payload: {
  actorPlayerId: string;
  targetPlayerId: string;
  currency: 'diamonds' | 'gold' | 'evo_tokens' | 'christmas_crates' | 'luck_tickets';
  action: 'grant' | 'remove';
  amount: number;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  try {
    const res = await fetch('/api/owner/currency', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string; player?: OwnerPlayerSnapshot };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor' };
  }
}

export async function ownerSetRankOnServer(payload: {
  actorPlayerId: string;
  targetPlayerId: string;
  rankPoints?: number;
  clashStars?: number;
  level?: number;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  try {
    const res = await fetch('/api/owner/rank', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string; player?: OwnerPlayerSnapshot };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor' };
  }
}

export async function ownerModifyItemOnServer(payload: {
  actorPlayerId: string;
  targetPlayerId: string;
  itemType: 'skin' | 'cosmetic' | 'emote';
  itemId: string | EmoteId;
  action: 'grant' | 'remove';
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  try {
    const res = await fetch('/api/owner/item', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string; player?: OwnerPlayerSnapshot };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor' };
  }
}

export async function ownerSetBanOnServer(payload: {
  actorPlayerId: string;
  targetPlayerId: string;
  banned: boolean;
  reason?: string;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  try {
    const res = await fetch('/api/owner/ban', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string; player?: OwnerPlayerSnapshot };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor' };
  }
}
