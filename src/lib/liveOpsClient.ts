import type {
  CollabThemeId,
  LiveOpsBundle,
  LiveOpsLuckPrizeConfig,
  LiveOpsSnapshot,
  WeaponId,
} from '../game/types';

export interface LiveOpsApiResult {
  ok: boolean;
  error?: string;
  bundle?: LiveOpsBundle;
}

export async function fetchPublicLiveOps(): Promise<LiveOpsSnapshot | null> {
  try {
    const res = await fetch('/api/liveops/public', { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as LiveOpsSnapshot;
  } catch {
    return null;
  }
}

export async function fetchStaffLiveOps(actorPlayerId: string): Promise<LiveOpsApiResult> {
  try {
    const q = new URLSearchParams({ actorPlayerId });
    const res = await fetch(`/api/liveops/staff?${q.toString()}`, { cache: 'no-store' });
    return (await res.json()) as LiveOpsApiResult;
  } catch {
    return { ok: false, error: 'Error de red al consultar LiveOps.' };
  }
}

async function postLiveOps(path: string, body: Record<string, unknown>): Promise<LiveOpsApiResult> {
  try {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return (await res.json()) as LiveOpsApiResult;
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor.' };
  }
}

export function updateCollabOnServer(payload: {
  actorPlayerId: string;
  env: 'production' | 'staging';
  active: boolean;
  name: string;
  theme: CollabThemeId;
  decorateLobby: boolean;
  decorateMaps: boolean;
  musicEnabled: boolean;
  specialItemsSummary: string;
}): Promise<LiveOpsApiResult> {
  return postLiveOps('/api/liveops/collab', payload);
}

export function createCustomEvoOnServer(payload: {
  actorPlayerId: string;
  env: 'production' | 'staging';
  name: string;
  weaponId: WeaponId;
  primaryColor: string;
  accentColor: string;
  emissiveColor: string;
  fireEffectLabel: string;
  killEffectLabel: string;
  emoteName: string;
  attrLabel: string;
  attrDelta: string;
}): Promise<LiveOpsApiResult> {
  return postLiveOps('/api/liveops/dev/evo', payload);
}

export function updateLuckConfigOnServer(payload: {
  actorPlayerId: string;
  env: 'production' | 'staging';
  name: string;
  theme: CollabThemeId;
  diamondCost: number;
  ticketCost: number;
  pitySpins: number;
  active: boolean;
  prizes?: LiveOpsLuckPrizeConfig[];
}): Promise<LiveOpsApiResult> {
  return postLiveOps('/api/liveops/dev/luck', payload);
}

export function createDevEventOnServer(payload: {
  actorPlayerId: string;
  env: 'production' | 'staging';
  title: string;
  kind: 'event' | 'mission' | 'crate' | 'pass';
  description: string;
  rewardSummary: string;
}): Promise<LiveOpsApiResult> {
  return postLiveOps('/api/liveops/dev/event', payload);
}

export function createDevMissionOnServer(payload: {
  actorPlayerId: string;
  env: 'production' | 'staging';
  period: 'daily' | 'weekly';
  title: string;
  goal: number;
  metric: 'matches' | 'kills' | 'damage' | 'wins' | 'headshots';
  rewardTokens: number;
  rewardCrates: number;
  rewardDiamonds: number;
}): Promise<LiveOpsApiResult> {
  return postLiveOps('/api/liveops/dev/mission', payload);
}

export function publishStagingOnServer(actorPlayerId: string): Promise<LiveOpsApiResult> {
  return postLiveOps('/api/liveops/dev/publish-staging', { actorPlayerId });
}

export function resetStagingOnServer(actorPlayerId: string): Promise<LiveOpsApiResult> {
  return postLiveOps('/api/liveops/dev/reset-staging', { actorPlayerId });
}
