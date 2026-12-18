import type {
  BrTeamSize,
  FriendshipRelation,
  GameMode,
  PlayerLookupResponse,
  SocialStateResponse,
} from '../game/types';

export interface SocialMutationResponse {
  ok: boolean;
  error?: string;
  message?: string;
  relation?: FriendshipRelation;
  requestId?: string;
  inviteId?: string;
  partyId?: string;
  mode?: GameMode;
  teamSize?: BrTeamSize;
  joinedParty?: boolean;
  matchId?: string;
  fromNickname?: string;
}

const WRITE_HEADERS = {
  'Content-Type': 'application/json',
  'X-Requested-With': 'XMLHttpRequest',
};

export async function lookupPlayerById(
  targetPlayerId: string,
  viewerPlayerId?: string
): Promise<PlayerLookupResponse> {
  const cleanId = targetPlayerId.trim();
  if (!/^\d{4,16}$/.test(cleanId)) {
    return { ok: false, error: 'Ingresa un ID numérico válido (4 a 16 dígitos).' };
  }
  const params = new URLSearchParams();
  if (viewerPlayerId && /^\d{4,16}$/.test(viewerPlayerId.trim())) {
    params.set('viewerId', viewerPlayerId.trim());
  }
  const query = params.toString();
  try {
    const res = await fetch(
      `/api/social/player/${encodeURIComponent(cleanId)}${query ? `?${query}` : ''}`,
      { credentials: 'include' }
    );
    const data = (await res.json().catch(() => null)) as PlayerLookupResponse | null;
    if (!data) {
      return { ok: false, error: 'No se pudo consultar el perfil del jugador.' };
    }
    return data;
  } catch {
    return { ok: false, error: 'Error de conexión al buscar el jugador.' };
  }
}

export async function fetchSocialState(playerId: string): Promise<SocialStateResponse | null> {
  const cleanId = playerId.trim();
  if (!/^\d{4,16}$/.test(cleanId)) return null;
  try {
    const res = await fetch(`/api/social/state?playerId=${encodeURIComponent(cleanId)}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    return (await res.json()) as SocialStateResponse;
  } catch {
    return null;
  }
}

async function postSocial(
  url: string,
  payload: Record<string, unknown>
): Promise<SocialMutationResponse> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      credentials: 'include',
      headers: WRITE_HEADERS,
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => null)) as SocialMutationResponse | null;
    if (!data) {
      return { ok: false, error: 'Respuesta inesperada del servidor.' };
    }
    return {
      ...data,
      ok: Boolean(res.ok && data.ok !== false),
    };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor.' };
  }
}

export function sendFriendRequestOnServer(
  actorPlayerId: string,
  targetPlayerId: string
): Promise<SocialMutationResponse> {
  return postSocial('/api/social/friends/request', { actorPlayerId, targetPlayerId });
}

export function respondFriendRequestOnServer(
  actorPlayerId: string,
  requestId: string,
  action: 'accept' | 'decline' | 'cancel'
): Promise<SocialMutationResponse> {
  return postSocial('/api/social/friends/respond', { actorPlayerId, requestId, action });
}

export function removeFriendOnServer(
  actorPlayerId: string,
  targetPlayerId: string
): Promise<SocialMutationResponse> {
  return postSocial('/api/social/friends/remove', { actorPlayerId, targetPlayerId });
}

export function sendMatchInviteOnServer(
  actorPlayerId: string,
  targetPlayerId: string,
  mode: GameMode,
  teamSize?: BrTeamSize
): Promise<SocialMutationResponse> {
  return postSocial('/api/social/invites/send', {
    actorPlayerId,
    targetPlayerId,
    mode,
    ...(teamSize ? { teamSize } : {}),
  });
}

export function respondMatchInviteOnServer(
  actorPlayerId: string,
  inviteId: string,
  action: 'accept' | 'decline' | 'cancel'
): Promise<SocialMutationResponse> {
  return postSocial('/api/social/invites/respond', { actorPlayerId, inviteId, action });
}

export function updatePartyTeamSizeOnServer(
  actorPlayerId: string,
  teamSize: BrTeamSize
): Promise<SocialMutationResponse> {
  return postSocial('/api/social/party/size', { actorPlayerId, teamSize });
}

export function leavePartyOnServer(actorPlayerId: string): Promise<SocialMutationResponse> {
  return postSocial('/api/social/party/leave', { actorPlayerId });
}

export function kickPartyMemberOnServer(
  actorPlayerId: string,
  targetPlayerId: string
): Promise<SocialMutationResponse> {
  return postSocial('/api/social/party/kick', { actorPlayerId, targetPlayerId });
}

export function startPartyMatchOnServer(
  actorPlayerId: string,
  mode: GameMode,
  teamSize: BrTeamSize
): Promise<SocialMutationResponse> {
  return postSocial('/api/social/party/start', { actorPlayerId, mode, teamSize });
}
