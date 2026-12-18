import fs from 'node:fs';
import path from 'node:path';
import { EMOTE_DEFS, WEAPONS } from '../src/game/constants.ts';
import type {
  CollabThemeId,
  EmoteId,
  LiveOpsBundle,
  LiveOpsCollabConfig,
  LiveOpsCustomEvoDef,
  LiveOpsEventDef,
  LiveOpsLuckConfig,
  LiveOpsLuckPrizeConfig,
  LiveOpsMissionDef,
  LiveOpsSnapshot,
  WeaponId,
} from '../src/game/types.ts';
import { getPlayerBadgesSync, isPlayerOwnerSync } from './ownerService.ts';

const DATA_DIR = path.resolve('.data');
const LIVEOPS_FILE = path.join(DATA_DIR, 'liveops-config.json');

const VALID_THEMES = new Set<CollabThemeId>(['none', 'navidad', 'halloween', 'verano', 'cyberpunk']);
const VALID_WEAPON_IDS = new Set<string>(Object.keys(WEAPONS));
const VALID_EMOTE_IDS = new Set<string>(EMOTE_DEFS.map((e) => e.id));

let cachedBundle: LiveOpsBundle | null = null;
let liveOpsQueue: Promise<unknown> = Promise.resolve();

function runSerialized<T>(task: () => T): Promise<T> {
  const next = liveOpsQueue.then(() => task());
  liveOpsQueue = next.catch(() => {});
  return next;
}

function defaultSnapshot(): LiveOpsSnapshot {
  const now = Date.now();
  return {
    collab: {
      active: false,
      name: '',
      theme: 'none',
      decorateLobby: false,
      decorateMaps: false,
      musicEnabled: false,
      specialItemsSummary: '',
      updatedAt: now,
      updatedBy: 'Sistema',
    },
    luckRoyale: {
      id: 'luck_especial',
      name: 'Luck Royale Especial',
      theme: 'none',
      diamondCost: 40,
      ticketCost: 1,
      pitySpins: 10,
      active: false,
      prizes: [],
    },
    customEvos: [],
    missions: [],
    events: [],
    updatedAt: now,
  };
}

function cloneSnapshot(s: LiveOpsSnapshot): LiveOpsSnapshot {
  return JSON.parse(JSON.stringify(s)) as LiveOpsSnapshot;
}

function loadBundleSync(): LiveOpsBundle {
  if (cachedBundle) return cachedBundle;
  try {
    if (fs.existsSync(LIVEOPS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(LIVEOPS_FILE, 'utf8')) as Partial<LiveOpsBundle>;
      if (parsed?.production && parsed?.staging) {
        cachedBundle = {
          production: { ...defaultSnapshot(), ...parsed.production },
          staging: { ...defaultSnapshot(), ...parsed.staging },
        };
        return cachedBundle;
      }
    }
  } catch {
    // fallback to default
  }
  const prod = defaultSnapshot();
  cachedBundle = {
    production: prod,
    staging: cloneSnapshot(prod),
  };
  return cachedBundle;
}

function persistBundleSync(bundle: LiveOpsBundle): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${LIVEOPS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(bundle, null, 2), 'utf8');
  fs.renameSync(tmp, LIVEOPS_FILE);
}

function sanitizeText(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  const clean = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
  return clean || fallback;
}

function sanitizeColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

function sanitizeInt(raw: unknown, min: number, max: number, fallback: number): number {
  const n = Math.floor(Number(raw));
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

export function isStaffAuthorized(playerId: unknown, oauthEmail?: string | null): boolean {
  if (isPlayerOwnerSync(playerId, oauthEmail)) return true;
  const badges = getPlayerBadgesSync(playerId);
  return badges.owner || badges.moderator;
}

export function getPublicLiveOpsSnapshot(): LiveOpsSnapshot {
  const bundle = loadBundleSync();
  return cloneSnapshot(bundle.production);
}

export function getStaffLiveOpsBundle(
  actorPlayerId: unknown,
  oauthEmail?: string | null
): { ok: boolean; error?: string; bundle?: LiveOpsBundle } {
  if (!isStaffAuthorized(actorPlayerId, oauthEmail)) {
    return { ok: false, error: 'Solo el Dueño o los Moderadores pueden acceder a este panel.' };
  }
  const bundle = loadBundleSync();
  return {
    ok: true,
    bundle: {
      production: cloneSnapshot(bundle.production),
      staging: cloneSnapshot(bundle.staging),
    },
  };
}

function pickEnv(bundle: LiveOpsBundle, env: unknown): LiveOpsSnapshot {
  return env === 'staging' ? bundle.staging : bundle.production;
}

export function updateCollabConfig(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  env?: unknown;
  active?: unknown;
  name?: unknown;
  theme?: unknown;
  decorateLobby?: unknown;
  decorateMaps?: unknown;
  musicEnabled?: unknown;
  specialItemsSummary?: unknown;
}): Promise<{ ok: boolean; error?: string; bundle?: LiveOpsBundle }> {
  return runSerialized(() => {
    if (!isStaffAuthorized(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'No autorizado para gestionar colaboraciones.' };
    }
    const bundle = loadBundleSync();
    const target = pickEnv(bundle, input.env);
    const theme =
      typeof input.theme === 'string' && VALID_THEMES.has(input.theme as CollabThemeId)
        ? (input.theme as CollabThemeId)
        : target.collab.theme;
    const nextCollab: LiveOpsCollabConfig = {
      active: typeof input.active === 'boolean' ? input.active : target.collab.active,
      name: sanitizeText(input.name, 48, target.collab.name || 'Colaboración Especial'),
      theme,
      decorateLobby:
        typeof input.decorateLobby === 'boolean' ? input.decorateLobby : target.collab.decorateLobby,
      decorateMaps:
        typeof input.decorateMaps === 'boolean' ? input.decorateMaps : target.collab.decorateMaps,
      musicEnabled:
        typeof input.musicEnabled === 'boolean' ? input.musicEnabled : target.collab.musicEnabled,
      specialItemsSummary: sanitizeText(
        input.specialItemsSummary,
        160,
        target.collab.specialItemsSummary
      ),
      updatedAt: Date.now(),
      updatedBy: sanitizeText(input.actorPlayerId, 24, 'Staff'),
    };
    target.collab = nextCollab;
    target.updatedAt = Date.now();
    persistBundleSync(bundle);
    return { ok: true, bundle: JSON.parse(JSON.stringify(bundle)) as LiveOpsBundle };
  });
}

export function addOrUpdateCustomEvo(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  env?: unknown;
  name?: unknown;
  weaponId?: unknown;
  primaryColor?: unknown;
  accentColor?: unknown;
  emissiveColor?: unknown;
  fireEffectLabel?: unknown;
  killEffectLabel?: unknown;
  emoteName?: unknown;
  attrLabel?: unknown;
  attrDelta?: unknown;
}): Promise<{ ok: boolean; error?: string; bundle?: LiveOpsBundle }> {
  return runSerialized(() => {
    if (!isStaffAuthorized(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Solo Dueño o Moderadores pueden crear armas evolutivas.' };
    }
    const weaponId =
      typeof input.weaponId === 'string' && VALID_WEAPON_IDS.has(input.weaponId)
        ? (input.weaponId as WeaponId)
        : 'ak47';
    const name = sanitizeText(input.name, 40, '');
    if (name.length < 3) {
      return { ok: false, error: 'Escribe un nombre válido (mínimo 3 caracteres).' };
    }
    const id = `evo_dev_${Date.now().toString(36)}`;
    const evo: LiveOpsCustomEvoDef = {
      id,
      name,
      weaponId,
      primaryColor: sanitizeColor(input.primaryColor, '#7c3aed'),
      accentColor: sanitizeColor(input.accentColor, '#38bdf8'),
      emissiveColor: sanitizeColor(input.emissiveColor, '#f0abfc'),
      fireEffectLabel: sanitizeText(input.fireEffectLabel, 50, 'Destello Evolutivo'),
      killEffectLabel: sanitizeText(input.killEffectLabel, 50, 'Explosión Cósmica'),
      emoteName: sanitizeText(input.emoteName, 40, `Emote ${name}`),
      attributes: [
        {
          label: sanitizeText(input.attrLabel, 20, 'Daño'),
          delta: sanitizeText(input.attrDelta, 6, '++'),
          positive: true,
        },
        { label: 'Precisión', delta: '+', positive: true },
        { label: 'Recarga', delta: '-', positive: false },
      ],
      levels: [
        { level: 1, title: 'Aspecto Base', detail: 'Modelo inicial de la evolutiva.', tokenCost: 0 },
        { level: 2, title: 'Efecto de Impacto', detail: 'Destello elemental al impactar.', tokenCost: 20 },
        { level: 3, title: 'Anuncio de Baja', detail: 'Banner único de eliminación.', tokenCost: 40 },
        { level: 4, title: 'Efecto de Disparo', detail: sanitizeText(input.fireEffectLabel, 50, 'Destello Evolutivo'), tokenCost: 70 },
        { level: 5, title: 'Mira Única', detail: 'Óptica personalizada del arma.', tokenCost: 110 },
        { level: 6, title: 'Efecto de Eliminación', detail: sanitizeText(input.killEffectLabel, 50, 'Explosión Cósmica'), tokenCost: 160 },
        { level: 7, title: 'Forma Final + Emote', detail: sanitizeText(input.emoteName, 40, `Emote ${name}`), tokenCost: 220 },
      ],
      createdAt: Date.now(),
    };
    const bundle = loadBundleSync();
    const target = pickEnv(bundle, input.env);
    target.customEvos = [evo, ...target.customEvos].slice(0, 20);
    target.updatedAt = Date.now();
    persistBundleSync(bundle);
    return { ok: true, bundle: JSON.parse(JSON.stringify(bundle)) as LiveOpsBundle };
  });
}

export function updateLuckConfig(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  env?: unknown;
  name?: unknown;
  theme?: unknown;
  diamondCost?: unknown;
  ticketCost?: unknown;
  pitySpins?: unknown;
  active?: unknown;
  prizes?: unknown;
}): Promise<{ ok: boolean; error?: string; bundle?: LiveOpsBundle }> {
  return runSerialized(() => {
    if (!isStaffAuthorized(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Solo Dueño o Moderadores pueden configurar el Luck Royale.' };
    }
    const bundle = loadBundleSync();
    const target = pickEnv(bundle, input.env);
    const theme =
      typeof input.theme === 'string' && VALID_THEMES.has(input.theme as CollabThemeId)
        ? (input.theme as CollabThemeId)
        : target.luckRoyale.theme;
    let prizes = target.luckRoyale.prizes;
    if (Array.isArray(input.prizes) && input.prizes.length > 0) {
      const cleaned: LiveOpsLuckPrizeConfig[] = [];
      for (const raw of input.prizes.slice(0, 12)) {
        if (!raw || typeof raw !== 'object') continue;
        const p = raw as Record<string, unknown>;
        const name = sanitizeText(p['name'], 44, '');
        if (!name) continue;
        const tier =
          p['tier'] === 'legendary' || p['tier'] === 'epic' ? p['tier'] : 'rare';
        const rewardEmoteId =
          typeof p['rewardEmoteId'] === 'string' && VALID_EMOTE_IDS.has(p['rewardEmoteId'])
            ? (p['rewardEmoteId'] as EmoteId)
            : undefined;
        cleaned.push({
          id: sanitizeText(p['id'], 32, `prize_${cleaned.length}`),
          name,
          tier,
          weight: sanitizeInt(p['weight'], 1, 100, 10),
          ...(typeof p['rewardDiamonds'] === 'number' ? { rewardDiamonds: sanitizeInt(p['rewardDiamonds'], 1, 10000, 0) } : {}),
          ...(typeof p['rewardGold'] === 'number' ? { rewardGold: sanitizeInt(p['rewardGold'], 1, 50000, 0) } : {}),
          ...(typeof p['rewardTokens'] === 'number' ? { rewardTokens: sanitizeInt(p['rewardTokens'], 1, 1000, 0) } : {}),
          ...(typeof p['rewardCrates'] === 'number' ? { rewardCrates: sanitizeInt(p['rewardCrates'], 1, 50, 0) } : {}),
          ...(typeof p['rewardSkinId'] === 'string' ? { rewardSkinId: sanitizeText(p['rewardSkinId'], 48) } : {}),
          ...(typeof p['rewardCosmeticId'] === 'string' ? { rewardCosmeticId: sanitizeText(p['rewardCosmeticId'], 48) } : {}),
          ...(rewardEmoteId ? { rewardEmoteId } : {}),
        });
      }
      if (cleaned.length > 0) prizes = cleaned;
    }
    const nextLuck: LiveOpsLuckConfig = {
      ...target.luckRoyale,
      name: sanitizeText(input.name, 48, target.luckRoyale.name),
      theme,
      diamondCost: sanitizeInt(input.diamondCost, 1, 999, target.luckRoyale.diamondCost),
      ticketCost: sanitizeInt(input.ticketCost, 1, 10, target.luckRoyale.ticketCost),
      pitySpins: sanitizeInt(input.pitySpins, 1, 100, target.luckRoyale.pitySpins),
      active: typeof input.active === 'boolean' ? input.active : target.luckRoyale.active,
      prizes,
    };
    target.luckRoyale = nextLuck;
    target.updatedAt = Date.now();
    persistBundleSync(bundle);
    return { ok: true, bundle: JSON.parse(JSON.stringify(bundle)) as LiveOpsBundle };
  });
}

export function addDevEvent(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  env?: unknown;
  title?: unknown;
  kind?: unknown;
  description?: unknown;
  rewardSummary?: unknown;
}): Promise<{ ok: boolean; error?: string; bundle?: LiveOpsBundle }> {
  return runSerialized(() => {
    if (!isStaffAuthorized(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Solo Dueño o Moderadores pueden crear eventos.' };
    }
    const title = sanitizeText(input.title, 48, '');
    if (title.length < 3) return { ok: false, error: 'Escribe un título válido.' };
    const kind =
      input.kind === 'mission' || input.kind === 'crate' || input.kind === 'pass'
        ? input.kind
        : 'event';
    const evt: LiveOpsEventDef = {
      id: `evt_dev_${Date.now().toString(36)}`,
      title,
      kind,
      description: sanitizeText(input.description, 160, 'Evento especial configurado por desarrollo.'),
      rewardSummary: sanitizeText(input.rewardSummary, 80, 'Premios exclusivos'),
      active: true,
      createdAt: Date.now(),
    };
    const bundle = loadBundleSync();
    const target = pickEnv(bundle, input.env);
    target.events = [evt, ...target.events].slice(0, 20);
    target.updatedAt = Date.now();
    persistBundleSync(bundle);
    return { ok: true, bundle: JSON.parse(JSON.stringify(bundle)) as LiveOpsBundle };
  });
}

export function addDevMission(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  env?: unknown;
  period?: unknown;
  title?: unknown;
  goal?: unknown;
  metric?: unknown;
  rewardTokens?: unknown;
  rewardCrates?: unknown;
  rewardDiamonds?: unknown;
}): Promise<{ ok: boolean; error?: string; bundle?: LiveOpsBundle }> {
  return runSerialized(() => {
    if (!isStaffAuthorized(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Solo Dueño o Moderadores pueden crear misiones.' };
    }
    const title = sanitizeText(input.title, 52, '');
    if (title.length < 3) return { ok: false, error: 'Escribe un título de misión válido.' };
    const period = input.period === 'weekly' ? 'weekly' : 'daily';
    const metric =
      input.metric === 'kills' ||
      input.metric === 'damage' ||
      input.metric === 'wins' ||
      input.metric === 'headshots'
        ? input.metric
        : 'matches';
    const tokens = sanitizeInt(input.rewardTokens, 0, 1000, 0);
    const crates = sanitizeInt(input.rewardCrates, 0, 20, 0);
    const diamonds = sanitizeInt(input.rewardDiamonds, 0, 5000, 0);
    const parts: string[] = [];
    if (crates > 0) parts.push(`${crates} Caja${crates > 1 ? 's' : ''}`);
    if (tokens > 0) parts.push(`${tokens} Tokens`);
    if (diamonds > 0) parts.push(`${diamonds} Diamantes`);
    const mission: LiveOpsMissionDef = {
      id: `m_dev_${Date.now().toString(36)}`,
      period,
      title,
      goal: sanitizeInt(input.goal, 1, 10000, 1),
      metric,
      rewardLabel: parts.join(' + ') || '500 Oro',
      ...(tokens > 0 ? { rewardTokens: tokens } : {}),
      ...(crates > 0 ? { rewardCrates: crates } : {}),
      ...(diamonds > 0 ? { rewardDiamonds: diamonds } : {}),
    };
    const bundle = loadBundleSync();
    const target = pickEnv(bundle, input.env);
    target.missions = [...target.missions, mission].slice(0, 24);
    target.updatedAt = Date.now();
    persistBundleSync(bundle);
    return { ok: true, bundle: JSON.parse(JSON.stringify(bundle)) as LiveOpsBundle };
  });
}

export function publishStagingToProduction(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
}): Promise<{ ok: boolean; error?: string; bundle?: LiveOpsBundle }> {
  return runSerialized(() => {
    if (!isStaffAuthorized(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Solo Dueño o Moderadores pueden publicar cambios.' };
    }
    const bundle = loadBundleSync();
    bundle.production = cloneSnapshot(bundle.staging);
    bundle.production.updatedAt = Date.now();
    persistBundleSync(bundle);
    return { ok: true, bundle: JSON.parse(JSON.stringify(bundle)) as LiveOpsBundle };
  });
}

export function resetStagingFromProduction(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
}): Promise<{ ok: boolean; error?: string; bundle?: LiveOpsBundle }> {
  return runSerialized(() => {
    if (!isStaffAuthorized(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Solo Dueño o Moderadores pueden reiniciar pruebas.' };
    }
    const bundle = loadBundleSync();
    bundle.staging = cloneSnapshot(bundle.production);
    persistBundleSync(bundle);
    return { ok: true, bundle: JSON.parse(JSON.stringify(bundle)) as LiveOpsBundle };
  });
}
