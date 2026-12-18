import fs from 'node:fs';
import path from 'node:path';
import {
  ACTIVE_SKILL_IDS,
  CHARACTERS,
  COSMETIC_ITEMS,
  EMOTE_DEFS,
  PASSIVE_SKILL_IDS,
  WEAPON_SKINS,
  WEAPONS,
} from '../src/game/constants.ts';
import type {
  CharacterId,
  CosmeticSlot,
  EmoteId,
  EquippedCosmetics,
  EquippedWeaponSkins,
  OwnerGrantCommand,
  OwnerPlayerSnapshot,
  PlayerBadgesState,
  PlayerBanInfo,
  PlayerLoadout,
  SkillId,
  SkillLoadout,
  WeaponId,
} from '../src/game/types.ts';
import { getRegisteredAccount, listRegisteredAccounts } from './playerIdRegistry.ts';

const DATA_DIR = path.resolve('.data');
const OWNER_FILE = path.join(DATA_DIR, 'owner-controls.json');
const ONLINE_WINDOW_MS = 35_000;
const DEFAULT_SIGNATURE = 'Rumbo a Gran Maestro en Bermuda';

const ROOT_OWNER_IDS = new Set(['100000001', '1000000002']);

export interface StoredPublicProfileExtras {
  xp: number;
  booyahs: number;
  matches: number;
  totalKills: number;
  selectedCharacter: CharacterId;
  avatarId?: CharacterId | 'google' | 'facebook';
  avatarUrl?: string;
  signature: string;
  favoriteWeapon: WeaponId;
  loadout: PlayerLoadout;
  equippedCosmetics: EquippedCosmetics;
  equippedWeaponSkins: EquippedWeaponSkins;
  equippedEmotes: EmoteId[];
  skillLoadout: SkillLoadout;
}

interface StoredOwnerPlayerRecord extends OwnerPlayerSnapshot, StoredPublicProfileExtras {
  pendingCommands: OwnerGrantCommand[];
  ackedSeq: number;
}

interface OwnerStoreState {
  nextCmdSeq: number;
  players: Record<string, StoredOwnerPlayerRecord>;
}

let cachedOwnerState: OwnerStoreState | null = null;
let ownerQueue: Promise<unknown> = Promise.resolve();

function runOwnerSerialized<T>(task: () => T): Promise<T> {
  const next = ownerQueue.then(() => task());
  ownerQueue = next.catch(() => {});
  return next;
}

function sanitizePlayerId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^\d{4,16}$/.test(trimmed)) return '';
  return trimmed;
}

function sanitizeNickname(raw: unknown, fallback = 'Sobreviviente'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 18);
  return trimmed.length > 0 ? trimmed : fallback;
}

function sanitizeSignature(raw: unknown, fallback = DEFAULT_SIGNATURE): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 48);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeBoundedInt(raw: unknown, min: number, max: number, fallback: number): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(raw)));
}

function sanitizeSafeAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return undefined;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return undefined;
    return parsed.toString();
  } catch {
    return undefined;
  }
}

function sanitizeStringList(raw: unknown, validSet?: Set<string>): string[] {
  if (!Array.isArray(raw)) return [];
  const out = new Set<string>();
  for (const v of raw) {
    if (typeof v !== 'string') continue;
    const s = v.trim();
    if (!s) continue;
    if (validSet && !validSet.has(s)) continue;
    out.add(s);
  }
  return Array.from(out);
}

const VALID_SKIN_IDS = new Set(WEAPON_SKINS.map((s) => s.id));
const VALID_COSMETIC_IDS = new Set(COSMETIC_ITEMS.map((c) => c.id));
const VALID_EMOTE_IDS = new Set<string>(EMOTE_DEFS.map((e) => e.id));
const VALID_CHARACTER_IDS = new Set<string>(Object.keys(CHARACTERS));
const VALID_WEAPON_IDS = new Set<string>(Object.keys(WEAPONS));
const VALID_ACTIVE_SKILL_IDS = new Set<string>(ACTIVE_SKILL_IDS);
const VALID_PASSIVE_SKILL_IDS = new Set<string>(PASSIVE_SKILL_IDS);
const COSMETIC_SLOTS: CosmeticSlot[] = [
  'mask',
  'shirt',
  'pants',
  'shoes',
  'wings',
  'board',
  'parachute',
  'backpack',
  'entrance',
];
const SKIN_BY_ID = new Map(WEAPON_SKINS.map((s) => [s.id, s]));
const COSMETIC_BY_ID = new Map(COSMETIC_ITEMS.map((c) => [c.id, c]));

const DEFAULT_LOADOUT: PlayerLoadout = {
  primary: 'm4a1',
  secondary: 'mp40',
  dropWithLoadout: true,
};

const DEFAULT_EQUIPPED_COSMETICS: EquippedCosmetics = {
  board: 'board_shark',
  parachute: 'para_bermuda',
  backpack: 'bag_tactica',
};

const DEFAULT_EQUIPPED_SKINS: EquippedWeaponSkins = {
  cuchillo: 'skin_cuchillo_chancla',
  awm: 'skin_awm_agujero_negro',
};

const DEFAULT_SKILL_LOADOUT: SkillLoadout = {
  active: 'alok_sonido',
  passives: ['kelly_carrera', 'hayato_bushido', 'moco_ojo'],
};

function sanitizeCharacterId(raw: unknown, fallback: CharacterId = 'kelly'): CharacterId {
  return typeof raw === 'string' && VALID_CHARACTER_IDS.has(raw) ? (raw as CharacterId) : fallback;
}

function sanitizeAvatarId(raw: unknown): CharacterId | 'google' | 'facebook' | undefined {
  if (typeof raw !== 'string') return undefined;
  if (raw === 'google' || raw === 'facebook' || VALID_CHARACTER_IDS.has(raw)) {
    return raw as CharacterId | 'google' | 'facebook';
  }
  return undefined;
}

function sanitizeWeaponId(raw: unknown, fallback: WeaponId = 'm4a1'): WeaponId {
  return typeof raw === 'string' && VALID_WEAPON_IDS.has(raw) ? (raw as WeaponId) : fallback;
}

function sanitizeLoadout(raw: unknown, fallback: PlayerLoadout = DEFAULT_LOADOUT): PlayerLoadout {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const primary =
    obj['primary'] === null
      ? null
      : typeof obj['primary'] === 'string' && VALID_WEAPON_IDS.has(obj['primary'])
        ? (obj['primary'] as WeaponId)
        : fallback.primary;
  const secondary =
    obj['secondary'] === null
      ? null
      : typeof obj['secondary'] === 'string' && VALID_WEAPON_IDS.has(obj['secondary'])
        ? (obj['secondary'] as WeaponId)
        : fallback.secondary;
  const dropWithLoadout =
    typeof obj['dropWithLoadout'] === 'boolean' ? obj['dropWithLoadout'] : fallback.dropWithLoadout;
  return { primary, secondary, dropWithLoadout };
}

function sanitizeEquippedCosmetics(
  raw: unknown,
  fallback: EquippedCosmetics = DEFAULT_EQUIPPED_COSMETICS
): EquippedCosmetics {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const out: EquippedCosmetics = {};
  for (const slot of COSMETIC_SLOTS) {
    const val = obj[slot];
    if (typeof val === 'string') {
      const def = COSMETIC_BY_ID.get(val);
      if (def && def.slot === slot) {
        out[slot] = val;
      }
    }
  }
  return out;
}

function sanitizeEquippedWeaponSkins(
  raw: unknown,
  fallback: EquippedWeaponSkins = DEFAULT_EQUIPPED_SKINS
): EquippedWeaponSkins {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ...fallback };
  const obj = raw as Record<string, unknown>;
  const out: EquippedWeaponSkins = {};
  for (const [wid, skinId] of Object.entries(obj)) {
    if (!VALID_WEAPON_IDS.has(wid) || typeof skinId !== 'string') continue;
    const def = SKIN_BY_ID.get(skinId);
    if (def && def.weaponId === wid) {
      out[wid as WeaponId] = skinId;
    }
  }
  return out;
}

function sanitizeSkillLoadout(
  raw: unknown,
  fallback: SkillLoadout = DEFAULT_SKILL_LOADOUT
): SkillLoadout {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { active: fallback.active, passives: [...fallback.passives] };
  }
  const obj = raw as Record<string, unknown>;
  const active =
    obj['active'] === null
      ? null
      : typeof obj['active'] === 'string' && VALID_ACTIVE_SKILL_IDS.has(obj['active'])
        ? (obj['active'] as SkillId)
        : fallback.active;
  const rawPassives = Array.isArray(obj['passives']) ? obj['passives'] : fallback.passives;
  const passives: [SkillId | null, SkillId | null, SkillId | null] = [null, null, null];
  const seen = new Set<string>();
  for (let i = 0; i < 3; i++) {
    const candidate = rawPassives[i];
    if (
      typeof candidate === 'string' &&
      VALID_PASSIVE_SKILL_IDS.has(candidate) &&
      !seen.has(candidate)
    ) {
      passives[i] = candidate as SkillId;
      seen.add(candidate);
    }
  }
  return { active, passives };
}

function createDefaultRecord(playerId: string, nickname = 'Sobreviviente'): StoredOwnerPlayerRecord {
  const isLegacyOwner = playerId === '100000001';
  return {
    playerId,
    nickname: isLegacyOwner && nickname === 'Sobreviviente' ? 'moderador_lite' : nickname,
    level: 1,
    xp: 0,
    diamonds: isLegacyOwner ? 1000000 : 500,
    gold: 1500,
    rankPoints: 1000,
    clashStars: 0,
    booyahs: 0,
    matches: 0,
    totalKills: 0,
    selectedCharacter: 'kelly',
    signature: DEFAULT_SIGNATURE,
    favoriteWeapon: 'm4a1',
    loadout: { ...DEFAULT_LOADOUT },
    ownedWeaponSkinIds: ['skin_cuchillo_chancla', 'skin_awm_agujero_negro'],
    equippedWeaponSkins: { ...DEFAULT_EQUIPPED_SKINS },
    ownedCosmeticIds: ['board_shark', 'para_bermuda', 'bag_tactica'],
    equippedCosmetics: { ...DEFAULT_EQUIPPED_COSMETICS },
    ownedEmoteIds: ['booyah', 'saludo'],
    equippedEmotes: ['booyah', 'saludo'],
    skillLoadout: { active: DEFAULT_SKILL_LOADOUT.active, passives: [...DEFAULT_SKILL_LOADOUT.passives] },
    badges: {
      verified: false,
      moderator: false,
      owner: false,
    },
    ban: {
      banned: false,
      reason: '',
    },
    pendingCommands: [],
    ackedSeq: 0,
    updatedAt: Date.now(),
  };
}

function normalizeOwnerState(raw: unknown): OwnerStoreState {
  if (!raw || typeof raw !== 'object') {
    const players: Record<string, StoredOwnerPlayerRecord> = {
      '100000001': createDefaultRecord('100000001', 'moderador_lite'),
    };
    return { nextCmdSeq: 1, players };
  }

  const obj = raw as Partial<OwnerStoreState>;
  const players: Record<string, StoredOwnerPlayerRecord> = {};
  let maxSeq = 0;

  if (obj.players && typeof obj.players === 'object') {
    for (const [pid, rec] of Object.entries(obj.players)) {
      const cleanId = sanitizePlayerId(pid);
      if (!cleanId || !rec || typeof rec !== 'object') continue;
      const r = rec as Partial<StoredOwnerPlayerRecord>;
      const pending = Array.isArray(r.pendingCommands)
        ? r.pendingCommands.filter(
            (c): c is OwnerGrantCommand =>
              Boolean(c && typeof c === 'object' && typeof c.seq === 'number' && Number.isFinite(c.seq))
          )
        : [];
      for (const c of pending) {
        if (c.seq > maxSeq) maxSeq = c.seq;
      }
      const acked = typeof r.ackedSeq === 'number' && Number.isFinite(r.ackedSeq) ? r.ackedSeq : 0;
      if (acked > maxSeq) maxSeq = acked;

      const ownedEmoteIds = sanitizeStringList(r.ownedEmoteIds, VALID_EMOTE_IDS) as EmoteId[];
      const avatarId = sanitizeAvatarId(r.avatarId);
      const avatarUrl = sanitizeSafeAvatarUrl(r.avatarUrl);

      players[cleanId] = {
        playerId: cleanId,
        nickname: sanitizeNickname(r.nickname),
        level: sanitizeBoundedInt(r.level, 1, 100, 1),
        xp: sanitizeBoundedInt(r.xp, 0, 1000, 0),
        diamonds: sanitizeBoundedInt(r.diamonds, 0, 100_000_000, 0),
        gold: sanitizeBoundedInt(r.gold, 0, 100_000_000, 0),
        evoTokens: sanitizeBoundedInt(r.evoTokens, 0, 1_000_000, 0),
        christmasCrates: sanitizeBoundedInt(r.christmasCrates, 0, 100_000, 0),
        luckTickets: sanitizeBoundedInt(r.luckTickets, 0, 100_000, 0),
        rankPoints: sanitizeBoundedInt(r.rankPoints, 0, 25000, 1000),
        clashStars: sanitizeBoundedInt(r.clashStars, 0, 500, 0),
        booyahs: sanitizeBoundedInt(r.booyahs, 0, 1_000_000, 0),
        matches: sanitizeBoundedInt(r.matches, 0, 1_000_000, 0),
        totalKills: sanitizeBoundedInt(r.totalKills, 0, 10_000_000, 0),
        selectedCharacter: sanitizeCharacterId(r.selectedCharacter, 'kelly'),
        ...(avatarId ? { avatarId } : {}),
        ...(avatarUrl ? { avatarUrl } : {}),
        signature: sanitizeSignature(r.signature),
        favoriteWeapon: sanitizeWeaponId(r.favoriteWeapon, 'm4a1'),
        loadout: sanitizeLoadout(r.loadout),
        ownedWeaponSkinIds: sanitizeStringList(r.ownedWeaponSkinIds, VALID_SKIN_IDS),
        equippedWeaponSkins: sanitizeEquippedWeaponSkins(r.equippedWeaponSkins),
        ownedCosmeticIds: sanitizeStringList(r.ownedCosmeticIds, VALID_COSMETIC_IDS),
        equippedCosmetics: sanitizeEquippedCosmetics(r.equippedCosmetics),
        ownedEmoteIds: ownedEmoteIds.length > 0 ? ownedEmoteIds : ['booyah', 'saludo'],
        equippedEmotes: Array.isArray(r.equippedEmotes)
          ? (sanitizeStringList(r.equippedEmotes, VALID_EMOTE_IDS) as EmoteId[]).slice(0, 8)
          : ['booyah', 'saludo'],
        skillLoadout: sanitizeSkillLoadout(r.skillLoadout),
        badges: {
          verified: Boolean(r.badges?.verified),
          moderator: Boolean(r.badges?.moderator),
          owner: Boolean(r.badges?.owner),
        },
        ban: {
          banned: Boolean(r.ban?.banned),
          reason: typeof r.ban?.reason === 'string' ? r.ban.reason.trim().slice(0, 180) : '',
          bannedAt:
            typeof r.ban?.bannedAt === 'number' && Number.isFinite(r.ban.bannedAt)
              ? r.ban.bannedAt
              : undefined,
        },
        pendingCommands: pending,
        ackedSeq: acked,
        updatedAt:
          typeof r.updatedAt === 'number' && Number.isFinite(r.updatedAt) ? r.updatedAt : Date.now(),
      };
    }
  }

  if (!players['100000001']) {
    players['100000001'] = createDefaultRecord('100000001', 'moderador_lite');
  }

  const nextCmdSeq =
    typeof obj.nextCmdSeq === 'number' && Number.isSafeInteger(obj.nextCmdSeq)
      ? Math.max(obj.nextCmdSeq, maxSeq + 1)
      : maxSeq + 1;

  return { nextCmdSeq, players };
}

function loadOwnerState(): OwnerStoreState {
  if (cachedOwnerState) return cachedOwnerState;
  try {
    if (!fs.existsSync(OWNER_FILE)) {
      cachedOwnerState = normalizeOwnerState(null);
      saveOwnerState(cachedOwnerState);
      return cachedOwnerState;
    }
    const raw = fs.readFileSync(OWNER_FILE, 'utf8');
    cachedOwnerState = normalizeOwnerState(JSON.parse(raw));
    return cachedOwnerState;
  } catch (err) {
    console.error('Failed to load owner controls store:', err);
    cachedOwnerState = normalizeOwnerState(null);
    return cachedOwnerState;
  }
}

function saveOwnerState(state: OwnerStoreState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = path.join(
    DATA_DIR,
    `owner-controls.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
  );
  fs.writeFileSync(tempFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tempFile, OWNER_FILE);
}

function toPublicSnapshot(rec: StoredOwnerPlayerRecord): OwnerPlayerSnapshot {
  return {
    playerId: rec.playerId,
    nickname: rec.nickname,
    level: rec.level,
    diamonds: rec.diamonds,
    gold: rec.gold,
    evoTokens: rec.evoTokens ?? 0,
    christmasCrates: rec.christmasCrates ?? 0,
    luckTickets: rec.luckTickets ?? 0,
    rankPoints: rec.rankPoints,
    clashStars: rec.clashStars,
    ownedWeaponSkinIds: [...rec.ownedWeaponSkinIds],
    ownedCosmeticIds: [...rec.ownedCosmeticIds],
    ownedEmoteIds: [...rec.ownedEmoteIds],
    badges: { ...rec.badges },
    ban: { ...rec.ban },
    updatedAt: rec.updatedAt,
  };
}

function ensureRecord(state: OwnerStoreState, playerId: string, nickname?: string): StoredOwnerPlayerRecord {
  if (!state.players[playerId]) {
    state.players[playerId] = createDefaultRecord(playerId, nickname);
  } else if (nickname) {
    state.players[playerId].nickname = nickname;
  }
  return state.players[playerId];
}

export function isPlayerOwnerSync(playerId: unknown, oauthEmail?: string | null): boolean {
  const ownerEmail = (process.env['OWNER_EMAIL'] || 'OMACOBIS@gmail.com').trim().toLowerCase();
  if (oauthEmail && oauthEmail.trim().toLowerCase() === ownerEmail) {
    return true;
  }
  const cleanId = sanitizePlayerId(playerId);
  if (!cleanId) return false;
  if (ROOT_OWNER_IDS.has(cleanId)) return true;
  const state = loadOwnerState();
  return Boolean(state.players[cleanId]?.badges.owner);
}

export function getPlayerBadgesSync(playerId: unknown): PlayerBadgesState {
  const cleanId = sanitizePlayerId(playerId);
  if (!cleanId) return { verified: false, moderator: false, owner: false };
  const state = loadOwnerState();
  const rec = state.players[cleanId];
  if (rec) return { ...rec.badges };
  return { verified: false, moderator: false, owner: false };
}

export function isPlayerBannedSync(playerId: unknown): PlayerBanInfo {
  const cleanId = sanitizePlayerId(playerId);
  if (!cleanId) return { banned: false, reason: '' };
  const state = loadOwnerState();
  const rec = state.players[cleanId];
  if (!rec || !rec.ban.banned) return { banned: false, reason: '' };
  return { ...rec.ban };
}

export function getOwnerBadgeOverridesMapSync(): {
  moderatorIds: string[];
  ownerIds: string[];
} {
  const state = loadOwnerState();
  const moderatorIds: string[] = [];
  const ownerIds: string[] = [];
  for (const rec of Object.values(state.players)) {
    if (rec.badges.moderator) moderatorIds.push(rec.playerId);
    if (rec.badges.owner) ownerIds.push(rec.playerId);
  }
  return { moderatorIds, ownerIds };
}

export interface PublicPlayerBaseRecord extends StoredPublicProfileExtras {
  playerId: string;
  nickname: string;
  level: number;
  rankPoints: number;
  clashStars: number;
  ownedWeaponSkinIds: string[];
  ownedCosmeticIds: string[];
  ownedEmoteIds: EmoteId[];
  badges: PlayerBadgesState;
  banned: boolean;
  isOnline: boolean;
  lastSeenAt: number;
  createdAt?: number;
}

export function doesPlayerExistSync(rawPlayerId: unknown): boolean {
  const cleanId = sanitizePlayerId(rawPlayerId);
  if (!cleanId) return false;
  const state = loadOwnerState();
  if (Object.prototype.hasOwnProperty.call(state.players, cleanId)) return true;
  return Boolean(getRegisteredAccount(cleanId));
}

export function getPublicPlayerBaseSync(rawPlayerId: unknown): PublicPlayerBaseRecord | null {
  const cleanId = sanitizePlayerId(rawPlayerId);
  if (!cleanId) return null;
  const state = loadOwnerState();
  const registered = getRegisteredAccount(cleanId);
  const stored = Object.prototype.hasOwnProperty.call(state.players, cleanId)
    ? state.players[cleanId]
    : null;

  if (!stored && !registered) return null;
  const rec = stored ?? createDefaultRecord(cleanId, registered?.nickname ?? 'Sobreviviente');
  const lastSeenAt = stored ? stored.updatedAt : registered?.createdAt ?? 0;

  return {
    playerId: rec.playerId,
    nickname: rec.nickname,
    level: rec.level,
    xp: rec.xp,
    rankPoints: rec.rankPoints,
    clashStars: rec.clashStars,
    booyahs: rec.booyahs,
    matches: rec.matches,
    totalKills: rec.totalKills,
    selectedCharacter: rec.selectedCharacter,
    ...(rec.avatarId ? { avatarId: rec.avatarId } : {}),
    ...(rec.avatarUrl ? { avatarUrl: rec.avatarUrl } : {}),
    signature: rec.signature,
    favoriteWeapon: rec.favoriteWeapon,
    loadout: { ...rec.loadout },
    ownedWeaponSkinIds: [...rec.ownedWeaponSkinIds],
    equippedWeaponSkins: { ...rec.equippedWeaponSkins },
    ownedCosmeticIds: [...rec.ownedCosmeticIds],
    equippedCosmetics: { ...rec.equippedCosmetics },
    ownedEmoteIds: [...rec.ownedEmoteIds],
    equippedEmotes: [...rec.equippedEmotes],
    skillLoadout: {
      active: rec.skillLoadout.active,
      passives: [...rec.skillLoadout.passives],
    },
    badges: { ...rec.badges },
    banned: Boolean(rec.ban.banned),
    isOnline: Boolean(stored && Date.now() - stored.updatedAt < ONLINE_WINDOW_MS),
    lastSeenAt,
    ...(registered ? { createdAt: registered.createdAt } : {}),
  };
}

export interface PlayerSyncInput {
  playerId: unknown;
  nickname?: unknown;
  level?: unknown;
  xp?: unknown;
  diamonds?: unknown;
  gold?: unknown;
  evoTokens?: unknown;
  christmasCrates?: unknown;
  luckTickets?: unknown;
  rankPoints?: unknown;
  clashStars?: unknown;
  booyahs?: unknown;
  matches?: unknown;
  totalKills?: unknown;
  selectedCharacter?: unknown;
  avatarId?: unknown;
  avatarUrl?: unknown;
  signature?: unknown;
  favoriteWeapon?: unknown;
  loadout?: unknown;
  ownedWeaponSkinIds?: unknown;
  equippedWeaponSkins?: unknown;
  ownedCosmeticIds?: unknown;
  equippedCosmetics?: unknown;
  ownedEmoteIds?: unknown;
  equippedEmotes?: unknown;
  skillLoadout?: unknown;
  ackedSeq?: unknown;
  oauthEmail?: string | null;
}

export interface PlayerSyncResponse {
  isOwner: boolean;
  selfBadges: PlayerBadgesState;
  selfBan: PlayerBanInfo;
  badgesByPlayerId: Record<string, PlayerBadgesState>;
  pendingCommands: OwnerGrantCommand[];
}

export function syncPlayerWithOwnerService(input: PlayerSyncInput): Promise<PlayerSyncResponse> {
  return runOwnerSerialized(() => {
    const state = loadOwnerState();
    const cleanId = sanitizePlayerId(input.playerId);

    // Ensure all registered accounts exist in state without overwriting updated nicknames
    for (const acc of listRegisteredAccounts()) {
      if (!state.players[acc.playerId]) {
        state.players[acc.playerId] = createDefaultRecord(acc.playerId, acc.nickname);
      }
    }

    let selfBadges: PlayerBadgesState = { verified: false, moderator: false, owner: false };
    let selfBan: PlayerBanInfo = { banned: false, reason: '' };
    let pendingCommands: OwnerGrantCommand[] = [];

    if (cleanId) {
      const rec = ensureRecord(state, cleanId, sanitizeNickname(input.nickname));
      const ackedSeq =
        typeof input.ackedSeq === 'number' && Number.isFinite(input.ackedSeq)
          ? Math.floor(input.ackedSeq)
          : 0;
      if (ackedSeq > rec.ackedSeq) {
        rec.ackedSeq = ackedSeq;
        rec.pendingCommands = rec.pendingCommands.filter((c) => c.seq > ackedSeq);
      }

      // Only accept client snapshot values when no unacknowledged server overrides are waiting
      if (rec.pendingCommands.length === 0) {
        if (typeof input.nickname === 'string') {
          rec.nickname = sanitizeNickname(input.nickname, rec.nickname);
        }
        if (typeof input.level === 'number' && Number.isFinite(input.level)) {
          rec.level = Math.max(1, Math.min(100, Math.floor(input.level)));
        }
        if (typeof input.diamonds === 'number' && Number.isFinite(input.diamonds)) {
          rec.diamonds = Math.max(0, Math.floor(input.diamonds));
        }
        if (typeof input.gold === 'number' && Number.isFinite(input.gold)) {
          rec.gold = Math.max(0, Math.floor(input.gold));
        }
        if (typeof input.evoTokens === 'number' && Number.isFinite(input.evoTokens)) {
          rec.evoTokens = sanitizeBoundedInt(input.evoTokens, 0, 1_000_000, rec.evoTokens ?? 0);
        }
        if (typeof input.christmasCrates === 'number' && Number.isFinite(input.christmasCrates)) {
          rec.christmasCrates = sanitizeBoundedInt(input.christmasCrates, 0, 100_000, rec.christmasCrates ?? 0);
        }
        if (typeof input.luckTickets === 'number' && Number.isFinite(input.luckTickets)) {
          rec.luckTickets = sanitizeBoundedInt(input.luckTickets, 0, 100_000, rec.luckTickets ?? 0);
        }
        if (typeof input.rankPoints === 'number' && Number.isFinite(input.rankPoints)) {
          rec.rankPoints = Math.max(0, Math.min(25000, Math.floor(input.rankPoints)));
        }
        if (typeof input.clashStars === 'number' && Number.isFinite(input.clashStars)) {
          rec.clashStars = Math.max(0, Math.min(500, Math.floor(input.clashStars)));
        }
        if (Array.isArray(input.ownedWeaponSkinIds)) {
          rec.ownedWeaponSkinIds = sanitizeStringList(input.ownedWeaponSkinIds, VALID_SKIN_IDS);
        }
        if (Array.isArray(input.ownedCosmeticIds)) {
          rec.ownedCosmeticIds = sanitizeStringList(input.ownedCosmeticIds, VALID_COSMETIC_IDS);
        }
        if (Array.isArray(input.ownedEmoteIds)) {
          rec.ownedEmoteIds = sanitizeStringList(input.ownedEmoteIds, VALID_EMOTE_IDS) as EmoteId[];
        }
        if (typeof input.xp === 'number' && Number.isFinite(input.xp)) {
          rec.xp = sanitizeBoundedInt(input.xp, 0, 1000, rec.xp);
        }
        if (typeof input.booyahs === 'number' && Number.isFinite(input.booyahs)) {
          rec.booyahs = sanitizeBoundedInt(input.booyahs, 0, 1_000_000, rec.booyahs);
        }
        if (typeof input.matches === 'number' && Number.isFinite(input.matches)) {
          rec.matches = sanitizeBoundedInt(input.matches, 0, 1_000_000, rec.matches);
        }
        if (typeof input.totalKills === 'number' && Number.isFinite(input.totalKills)) {
          rec.totalKills = sanitizeBoundedInt(input.totalKills, 0, 10_000_000, rec.totalKills);
        }
        if (input.selectedCharacter !== undefined) {
          rec.selectedCharacter = sanitizeCharacterId(input.selectedCharacter, rec.selectedCharacter);
        }
        if (input.avatarId !== undefined) {
          rec.avatarId = sanitizeAvatarId(input.avatarId);
        }
        if (input.avatarUrl !== undefined) {
          rec.avatarUrl = sanitizeSafeAvatarUrl(input.avatarUrl);
        }
        if (typeof input.signature === 'string') {
          rec.signature = sanitizeSignature(input.signature, rec.signature);
        }
        if (input.favoriteWeapon !== undefined) {
          rec.favoriteWeapon = sanitizeWeaponId(input.favoriteWeapon, rec.favoriteWeapon);
        }
        if (input.loadout !== undefined) {
          rec.loadout = sanitizeLoadout(input.loadout, rec.loadout);
        }
        if (input.equippedWeaponSkins !== undefined) {
          rec.equippedWeaponSkins = sanitizeEquippedWeaponSkins(
            input.equippedWeaponSkins,
            rec.equippedWeaponSkins
          );
        }
        if (input.equippedCosmetics !== undefined) {
          rec.equippedCosmetics = sanitizeEquippedCosmetics(
            input.equippedCosmetics,
            rec.equippedCosmetics
          );
        }
        if (Array.isArray(input.equippedEmotes)) {
          rec.equippedEmotes = (
            sanitizeStringList(input.equippedEmotes, VALID_EMOTE_IDS) as EmoteId[]
          ).slice(0, 8);
        }
        if (input.skillLoadout !== undefined) {
          rec.skillLoadout = sanitizeSkillLoadout(input.skillLoadout, rec.skillLoadout);
        }
        rec.updatedAt = Date.now();
      }

      selfBadges = { ...rec.badges };
      selfBan = { ...rec.ban };
      pendingCommands = [...rec.pendingCommands];
      saveOwnerState(state);
    }

    const badgesByPlayerId: Record<string, PlayerBadgesState> = {};
    for (const rec of Object.values(state.players)) {
      if (rec.badges.verified || rec.badges.moderator || rec.badges.owner) {
        badgesByPlayerId[rec.playerId] = { ...rec.badges };
      }
    }

    return {
      isOwner: isPlayerOwnerSync(cleanId, input.oauthEmail),
      selfBadges,
      selfBan,
      badgesByPlayerId,
      pendingCommands,
    };
  });
}

export function ackOwnerCommands(rawPlayerId: unknown, rawAckedSeq: unknown): Promise<{ ok: boolean }> {
  return runOwnerSerialized(() => {
    const cleanId = sanitizePlayerId(rawPlayerId);
    const ackedSeq =
      typeof rawAckedSeq === 'number' && Number.isFinite(rawAckedSeq) ? Math.floor(rawAckedSeq) : 0;
    if (!cleanId || ackedSeq <= 0) return { ok: false };

    const state = loadOwnerState();
    const rec = state.players[cleanId];
    if (!rec) return { ok: false };

    if (ackedSeq > rec.ackedSeq) {
      rec.ackedSeq = ackedSeq;
    }
    rec.pendingCommands = rec.pendingCommands.filter((c) => c.seq > rec.ackedSeq);
    saveOwnerState(state);
    return { ok: true };
  });
}

export function getOwnerPanelSnapshot(
  actorPlayerId: unknown,
  oauthEmail?: string | null
): Promise<{ ok: boolean; error?: string; players: OwnerPlayerSnapshot[] }> {
  return runOwnerSerialized(() => {
    if (!isPlayerOwnerSync(actorPlayerId, oauthEmail)) {
      return { ok: false, error: 'Acceso denegado: solo el dueño del juego.', players: [] };
    }
    const state = loadOwnerState();
    for (const acc of listRegisteredAccounts()) {
      if (!state.players[acc.playerId]) {
        state.players[acc.playerId] = createDefaultRecord(acc.playerId, acc.nickname);
      }
    }
    saveOwnerState(state);

    const players = Object.values(state.players)
      .map(toPublicSnapshot)
      .sort((a, b) => Number(a.playerId) - Number(b.playerId));

    return { ok: true, players };
  });
}

export function ownerSetPlayerBadges(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  targetPlayerId: unknown;
  verified?: unknown;
  moderator?: unknown;
  owner?: unknown;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  return runOwnerSerialized(() => {
    if (!isPlayerOwnerSync(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Acceso denegado: solo el dueño del juego.' };
    }
    const targetId = sanitizePlayerId(input.targetPlayerId);
    if (!targetId) {
      return { ok: false, error: 'ID de jugador no válido.' };
    }

    const state = loadOwnerState();
    const reg = listRegisteredAccounts().find((a) => a.playerId === targetId);
    const rec = ensureRecord(state, targetId, reg?.nickname);

    if (typeof input.verified === 'boolean') rec.badges.verified = input.verified;
    if (typeof input.moderator === 'boolean') rec.badges.moderator = input.moderator;
    if (typeof input.owner === 'boolean') rec.badges.owner = input.owner;
    rec.updatedAt = Date.now();

    saveOwnerState(state);
    return { ok: true, player: toPublicSnapshot(rec) };
  });
}

export function ownerAdjustCurrency(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  targetPlayerId: unknown;
  currency: unknown;
  action: unknown;
  amount: unknown;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  return runOwnerSerialized(() => {
    if (!isPlayerOwnerSync(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Acceso denegado: solo el dueño del juego.' };
    }
    const targetId = sanitizePlayerId(input.targetPlayerId);
    if (!targetId) return { ok: false, error: 'ID de jugador no válido.' };

    const currency =
      input.currency === 'gold'
        ? 'gold'
        : input.currency === 'diamonds'
          ? 'diamonds'
          : input.currency === 'evo_tokens'
            ? 'evo_tokens'
            : input.currency === 'christmas_crates'
              ? 'christmas_crates'
              : input.currency === 'luck_tickets'
                ? 'luck_tickets'
                : null;
    const action = input.action === 'remove' ? 'remove' : input.action === 'grant' ? 'grant' : null;
    const rawAmt = Math.floor(Number(input.amount));
    if (!currency || !action || !Number.isFinite(rawAmt) || rawAmt < 1 || rawAmt > 10_000_000) {
      return { ok: false, error: 'Cantidad o moneda no válida (1 - 10,000,000).' };
    }

    const state = loadOwnerState();
    const reg = listRegisteredAccounts().find((a) => a.playerId === targetId);
    const rec = ensureRecord(state, targetId, reg?.nickname);

    const delta = action === 'remove' ? -rawAmt : rawAmt;
    let cmdKind:
      | 'diamonds_delta'
      | 'gold_delta'
      | 'evo_tokens_delta'
      | 'christmas_crates_delta'
      | 'luck_tickets_delta' = 'diamonds_delta';
    if (currency === 'diamonds') {
      rec.diamonds = Math.max(0, rec.diamonds + delta);
      cmdKind = 'diamonds_delta';
    } else if (currency === 'gold') {
      rec.gold = Math.max(0, rec.gold + delta);
      cmdKind = 'gold_delta';
    } else if (currency === 'evo_tokens') {
      rec.evoTokens = Math.max(0, (rec.evoTokens ?? 0) + delta);
      cmdKind = 'evo_tokens_delta';
    } else if (currency === 'christmas_crates') {
      rec.christmasCrates = Math.max(0, (rec.christmasCrates ?? 0) + delta);
      cmdKind = 'christmas_crates_delta';
    } else {
      rec.luckTickets = Math.max(0, (rec.luckTickets ?? 0) + delta);
      cmdKind = 'luck_tickets_delta';
    }

    const seq = state.nextCmdSeq++;
    rec.pendingCommands.push({
      seq,
      kind: cmdKind,
      amount: delta,
    });
    rec.updatedAt = Date.now();

    saveOwnerState(state);
    return { ok: true, player: toPublicSnapshot(rec) };
  });
}

export function ownerSetRank(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  targetPlayerId: unknown;
  rankPoints?: unknown;
  clashStars?: unknown;
  level?: unknown;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  return runOwnerSerialized(() => {
    if (!isPlayerOwnerSync(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Acceso denegado: solo el dueño del juego.' };
    }
    const targetId = sanitizePlayerId(input.targetPlayerId);
    if (!targetId) return { ok: false, error: 'ID de jugador no válido.' };

    const state = loadOwnerState();
    const reg = listRegisteredAccounts().find((a) => a.playerId === targetId);
    const rec = ensureRecord(state, targetId, reg?.nickname);

    const cmd: Extract<OwnerGrantCommand, { kind: 'set_rank' }> = {
      seq: state.nextCmdSeq++,
      kind: 'set_rank',
    };

    if (input.rankPoints !== undefined) {
      const rp = Math.floor(Number(input.rankPoints));
      if (!Number.isFinite(rp) || rp < 0 || rp > 25000) {
        return { ok: false, error: 'Puntos BR inválidos (0 - 25,000).' };
      }
      rec.rankPoints = rp;
      cmd.rankPoints = rp;
    }

    if (input.clashStars !== undefined) {
      const stars = Math.floor(Number(input.clashStars));
      if (!Number.isFinite(stars) || stars < 0 || stars > 500) {
        return { ok: false, error: 'Estrellas de Duelo inválidas (0 - 500).' };
      }
      rec.clashStars = stars;
      cmd.clashStars = stars;
    }

    if (input.level !== undefined) {
      const lvl = Math.floor(Number(input.level));
      if (!Number.isFinite(lvl) || lvl < 1 || lvl > 100) {
        return { ok: false, error: 'Nivel inválido (1 - 100).' };
      }
      rec.level = lvl;
      cmd.level = lvl;
    }

    if (cmd.rankPoints === undefined && cmd.clashStars === undefined && cmd.level === undefined) {
      return { ok: false, error: 'Especifica un rango o nivel para actualizar.' };
    }

    rec.pendingCommands.push(cmd);
    rec.updatedAt = Date.now();
    saveOwnerState(state);
    return { ok: true, player: toPublicSnapshot(rec) };
  });
}

export function ownerModifyItem(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  targetPlayerId: unknown;
  itemType: unknown;
  itemId: unknown;
  action: unknown;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  return runOwnerSerialized(() => {
    if (!isPlayerOwnerSync(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Acceso denegado: solo el dueño del juego.' };
    }
    const targetId = sanitizePlayerId(input.targetPlayerId);
    if (!targetId) return { ok: false, error: 'ID de jugador no válido.' };

    const itemType =
      input.itemType === 'skin' || input.itemType === 'cosmetic' || input.itemType === 'emote'
        ? input.itemType
        : null;
    const itemId = typeof input.itemId === 'string' ? input.itemId.trim() : '';
    const action = input.action === 'remove' ? 'remove' : input.action === 'grant' ? 'grant' : null;
    if (!itemType || !itemId || !action) {
      return { ok: false, error: 'Datos del objeto inválidos.' };
    }

    const state = loadOwnerState();
    const reg = listRegisteredAccounts().find((a) => a.playerId === targetId);
    const rec = ensureRecord(state, targetId, reg?.nickname);

    const seq = state.nextCmdSeq++;

    if (itemType === 'skin') {
      if (!VALID_SKIN_IDS.has(itemId)) return { ok: false, error: 'Skin no encontrada.' };
      const set = new Set(rec.ownedWeaponSkinIds);
      if (action === 'grant') set.add(itemId);
      else set.delete(itemId);
      rec.ownedWeaponSkinIds = Array.from(set);
      rec.pendingCommands.push({
        seq,
        kind: action === 'grant' ? 'grant_skin' : 'revoke_skin',
        weaponSkinId: itemId,
      });
    } else if (itemType === 'cosmetic') {
      if (!VALID_COSMETIC_IDS.has(itemId)) return { ok: false, error: 'Ropa o cosmético no encontrado.' };
      const set = new Set(rec.ownedCosmeticIds);
      if (action === 'grant') set.add(itemId);
      else set.delete(itemId);
      rec.ownedCosmeticIds = Array.from(set);
      rec.pendingCommands.push({
        seq,
        kind: action === 'grant' ? 'grant_cosmetic' : 'revoke_cosmetic',
        cosmeticId: itemId,
      });
    } else {
      if (!VALID_EMOTE_IDS.has(itemId)) return { ok: false, error: 'Emote no encontrado.' };
      const set = new Set<EmoteId>(rec.ownedEmoteIds);
      if (action === 'grant') set.add(itemId as EmoteId);
      else set.delete(itemId as EmoteId);
      rec.ownedEmoteIds = Array.from(set);
      rec.pendingCommands.push({
        seq,
        kind: action === 'grant' ? 'grant_emote' : 'revoke_emote',
        emoteId: itemId as EmoteId,
      });
    }

    rec.updatedAt = Date.now();
    saveOwnerState(state);
    return { ok: true, player: toPublicSnapshot(rec) };
  });
}

export function ownerSetBanStatus(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  targetPlayerId: unknown;
  banned: unknown;
  reason?: unknown;
}): Promise<{ ok: boolean; error?: string; player?: OwnerPlayerSnapshot }> {
  return runOwnerSerialized(() => {
    if (!isPlayerOwnerSync(input.actorPlayerId, input.oauthEmail)) {
      return { ok: false, error: 'Acceso denegado: solo el dueño del juego.' };
    }
    const targetId = sanitizePlayerId(input.targetPlayerId);
    if (!targetId) return { ok: false, error: 'ID de jugador no válido.' };

    const cleanActor = sanitizePlayerId(input.actorPlayerId);
    const shouldBan = input.banned === true;

    if (shouldBan && (ROOT_OWNER_IDS.has(targetId) || (cleanActor && targetId === cleanActor))) {
      return { ok: false, error: 'No puedes banear la cuenta principal del dueño.' };
    }

    const state = loadOwnerState();
    const reg = listRegisteredAccounts().find((a) => a.playerId === targetId);
    const rec = ensureRecord(state, targetId, reg?.nickname);

    const cleanReason =
      typeof input.reason === 'string' && input.reason.trim().length > 0
        ? input.reason.trim().slice(0, 180)
        : 'Suspendida por administración del dueño';

    rec.ban = shouldBan
      ? { banned: true, reason: cleanReason, bannedAt: Date.now() }
      : { banned: false, reason: '' };
    rec.updatedAt = Date.now();

    saveOwnerState(state);
    return { ok: true, player: toPublicSnapshot(rec) };
  });
}
