import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  BrTeamSize,
  FriendRequestItem,
  FriendSummary,
  FriendshipRelation,
  GameMode,
  MatchInviteItem,
  PlayerLookupResponse,
  SocialStateResponse,
  SquadPartyActiveMatch,
  SquadPartyMember,
  SquadPartyState,
} from '../src/game/types.ts';
import {
  doesPlayerExistSync,
  getPublicPlayerBaseSync,
  type PublicPlayerBaseRecord,
} from './ownerService.ts';

const DATA_DIR = path.resolve('.data');
const SOCIAL_FILE = path.join(DATA_DIR, 'social-data.json');
const BACKUP_FILE = path.join(DATA_DIR, 'social-data.json.bak');
const LOCK_FILE = path.join(DATA_DIR, 'social-data.lock');

const LOCK_RETRY_MS = 12;
const LOCK_TIMEOUT_MS = 5000;
const LOCK_STALE_MS = 10000;

const PLAYER_ID_RE = /^\d{4,16}$/;
const ENTITY_ID_RE = /^[a-z0-9_-]{8,48}$/i;
const VALID_MODES = new Set<GameMode>(['br_bermuda', 'clash_squad', 'training']);
const VALID_TEAM_SIZES = new Set<BrTeamSize>(['solo', 'duo', 'squad']);

const MAX_FRIENDS_PER_PLAYER = 200;
const MAX_OUTGOING_REQUESTS = 50;
const MAX_OUTGOING_INVITES = 30;
const MATCH_INVITE_TTL_MS = 15 * 60 * 1000;
const FRIEND_REQUEST_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const PARTY_IDLE_TTL_MS = 2 * 60 * 60 * 1000;
const PARTY_ACTIVE_MATCH_TTL_MS = 60 * 1000;

interface StoredFriendship {
  pairKey: string;
  a: string;
  b: string;
  since: number;
}

interface StoredFriendRequest {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  createdAt: number;
}

interface StoredMatchInvite {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  mode: GameMode;
  teamSize?: 'duo' | 'squad';
  createdAt: number;
  expiresAt: number;
}

interface StoredParty {
  id: string;
  leaderId: string;
  teamSize: 'duo' | 'squad';
  memberIds: string[];
  createdAt: number;
  updatedAt: number;
  activeMatch?: SquadPartyActiveMatch | null;
}

interface SocialStoreState {
  friendships: StoredFriendship[];
  friendRequests: StoredFriendRequest[];
  matchInvites: StoredMatchInvite[];
  parties: StoredParty[];
}

export interface SocialActionResult {
  ok: boolean;
  status?: number;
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

let cachedState: SocialStoreState | null = null;
let cachedSignature: string | null = null;
let operationQueue: Promise<unknown> = Promise.resolve();

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getFileSignature(filePath: string): string | null {
  try {
    const st = fs.statSync(filePath);
    return `${st.ino}:${st.size}:${st.mtimeMs}`;
  } catch {
    return null;
  }
}

export function sanitizeSocialPlayerId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return PLAYER_ID_RE.test(trimmed) ? trimmed : '';
}

function sanitizeEntityId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  return ENTITY_ID_RE.test(trimmed) ? trimmed : '';
}

function sanitizeGameMode(raw: unknown): GameMode | null {
  return typeof raw === 'string' && VALID_MODES.has(raw as GameMode) ? (raw as GameMode) : null;
}

function sanitizeBrTeamSize(raw: unknown): BrTeamSize | null {
  return typeof raw === 'string' && VALID_TEAM_SIZES.has(raw as BrTeamSize)
    ? (raw as BrTeamSize)
    : null;
}

function sanitizePartyTeamSize(raw: unknown): 'duo' | 'squad' | null {
  return raw === 'duo' || raw === 'squad' ? raw : null;
}

function getPartyMaxMembers(teamSize: 'duo' | 'squad'): 2 | 4 {
  return teamSize === 'squad' ? 4 : 2;
}

function makePairKey(idA: string, idB: string): [string, string, string] {
  return idA < idB ? [`${idA}:${idB}`, idA, idB] : [`${idB}:${idA}`, idB, idA];
}

function emptyState(): SocialStoreState {
  return {
    friendships: [],
    friendRequests: [],
    matchInvites: [],
    parties: [],
  };
}

function parseJsonObject(raw: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid social store structure');
  }
  return parsed as Record<string, unknown>;
}

function normalizeState(raw: unknown, now = Date.now()): SocialStoreState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return emptyState();
  }
  const obj = raw as Record<string, unknown>;

  const seenPairs = new Set<string>();
  const friendships: StoredFriendship[] = [];
  if (Array.isArray(obj['friendships'])) {
    for (const item of obj['friendships']) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const a = sanitizeSocialPlayerId(rec['a']);
      const b = sanitizeSocialPlayerId(rec['b']);
      if (!a || !b || a === b) continue;
      const [pairKey, first, second] = makePairKey(a, b);
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);
      const since =
        typeof rec['since'] === 'number' && Number.isFinite(rec['since']) ? rec['since'] : now;
      friendships.push({ pairKey, a: first, b: second, since });
    }
  }

  const seenReqPairs = new Set<string>();
  const friendRequests: StoredFriendRequest[] = [];
  if (Array.isArray(obj['friendRequests'])) {
    for (const item of obj['friendRequests']) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const id = sanitizeEntityId(rec['id']);
      const fromPlayerId = sanitizeSocialPlayerId(rec['fromPlayerId']);
      const toPlayerId = sanitizeSocialPlayerId(rec['toPlayerId']);
      const createdAt =
        typeof rec['createdAt'] === 'number' && Number.isFinite(rec['createdAt'])
          ? rec['createdAt']
          : now;
      if (!id || !fromPlayerId || !toPlayerId || fromPlayerId === toPlayerId) continue;
      if (now - createdAt > FRIEND_REQUEST_TTL_MS) continue;
      const [pairKey] = makePairKey(fromPlayerId, toPlayerId);
      if (seenPairs.has(pairKey)) continue;
      const dirKey = `${fromPlayerId}->${toPlayerId}`;
      if (seenReqPairs.has(dirKey)) continue;
      seenReqPairs.add(dirKey);
      friendRequests.push({ id, fromPlayerId, toPlayerId, createdAt });
    }
  }

  const seenInvPairs = new Set<string>();
  const matchInvites: StoredMatchInvite[] = [];
  if (Array.isArray(obj['matchInvites'])) {
    for (const item of obj['matchInvites']) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const id = sanitizeEntityId(rec['id']);
      const fromPlayerId = sanitizeSocialPlayerId(rec['fromPlayerId']);
      const toPlayerId = sanitizeSocialPlayerId(rec['toPlayerId']);
      const mode = sanitizeGameMode(rec['mode']);
      const createdAt =
        typeof rec['createdAt'] === 'number' && Number.isFinite(rec['createdAt'])
          ? rec['createdAt']
          : now;
      const expiresAt =
        typeof rec['expiresAt'] === 'number' && Number.isFinite(rec['expiresAt'])
          ? rec['expiresAt']
          : createdAt + MATCH_INVITE_TTL_MS;
      if (!id || !fromPlayerId || !toPlayerId || fromPlayerId === toPlayerId || !mode) continue;
      if (expiresAt <= now) continue;
      const dirKey = `${fromPlayerId}->${toPlayerId}`;
      if (seenInvPairs.has(dirKey)) continue;
      seenInvPairs.add(dirKey);
      const teamSize = mode === 'br_bermuda' ? sanitizePartyTeamSize(rec['teamSize']) : null;
      matchInvites.push({
        id,
        fromPlayerId,
        toPlayerId,
        mode,
        ...(teamSize ? { teamSize } : {}),
        createdAt,
        expiresAt,
      });
    }
  }

  const seenPartyIds = new Set<string>();
  const seenPartyMembers = new Set<string>();
  const parties: StoredParty[] = [];
  if (Array.isArray(obj['parties'])) {
    for (const item of obj['parties']) {
      if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
      const rec = item as Record<string, unknown>;
      const id = sanitizeEntityId(rec['id']);
      const rawLeaderId = sanitizeSocialPlayerId(rec['leaderId']);
      const teamSize = sanitizePartyTeamSize(rec['teamSize']) ?? 'duo';
      const createdAt =
        typeof rec['createdAt'] === 'number' && Number.isFinite(rec['createdAt'])
          ? rec['createdAt']
          : now;
      const updatedAt =
        typeof rec['updatedAt'] === 'number' && Number.isFinite(rec['updatedAt'])
          ? rec['updatedAt']
          : createdAt;
      if (!id || seenPartyIds.has(id)) continue;
      if (now - updatedAt > PARTY_IDLE_TTL_MS) continue;
      if (!Array.isArray(rec['memberIds'])) continue;

      const maxMembers = getPartyMaxMembers(teamSize);
      const memberIds: string[] = [];
      for (const rawMember of rec['memberIds']) {
        const mid = sanitizeSocialPlayerId(rawMember);
        if (!mid || seenPartyMembers.has(mid) || memberIds.includes(mid)) continue;
        memberIds.push(mid);
        if (memberIds.length >= maxMembers) break;
      }
      if (memberIds.length <= 1) continue;

      const leaderId = rawLeaderId && memberIds.includes(rawLeaderId) ? rawLeaderId : memberIds[0];
      const orderedMembers = [leaderId, ...memberIds.filter((mid) => mid !== leaderId)];
      for (const mid of orderedMembers) seenPartyMembers.add(mid);
      seenPartyIds.add(id);

      let activeMatch: SquadPartyActiveMatch | null = null;
      if (rec['activeMatch'] && typeof rec['activeMatch'] === 'object' && !Array.isArray(rec['activeMatch'])) {
        const am = rec['activeMatch'] as Record<string, unknown>;
        const matchId = sanitizeEntityId(am['matchId']);
        const mode = sanitizeGameMode(am['mode']);
        const matchTeamSize = sanitizeBrTeamSize(am['teamSize']);
        const startedAt =
          typeof am['startedAt'] === 'number' && Number.isFinite(am['startedAt'])
            ? am['startedAt']
            : 0;
        if (
          matchId &&
          mode &&
          matchTeamSize &&
          startedAt > 0 &&
          now - startedAt <= PARTY_ACTIVE_MATCH_TTL_MS
        ) {
          activeMatch = { matchId, mode, teamSize: matchTeamSize, startedAt };
        }
      }

      parties.push({
        id,
        leaderId,
        teamSize,
        memberIds: orderedMembers,
        createdAt,
        updatedAt,
        ...(activeMatch ? { activeMatch } : {}),
      });
    }
  }

  return { friendships, friendRequests, matchInvites, parties };
}

function saveStateToDisk(state: SocialStoreState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const suffix = crypto.randomBytes(6).toString('hex');
  const tempFile = path.join(DATA_DIR, `social-data.${process.pid}.${Date.now()}.${suffix}.tmp`);
  const serialized = JSON.stringify(state, null, 2);

  let fd: number | null = null;
  try {
    fd = fs.openSync(tempFile, 'w', 0o600);
    fs.writeFileSync(fd, serialized, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;

    fs.renameSync(tempFile, SOCIAL_FILE);

    const backupTemp = path.join(
      DATA_DIR,
      `social-data.${process.pid}.${Date.now()}.${suffix}.bak.tmp`
    );
    try {
      fs.writeFileSync(backupTemp, serialized, { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(backupTemp, BACKUP_FILE);
    } catch (backupErr) {
      console.warn('Could not refresh social store backup:', backupErr);
      try {
        if (fs.existsSync(backupTemp)) fs.unlinkSync(backupTemp);
      } catch {
        // ignore
      }
    }
  } catch (err) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
    try {
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    } catch {
      // ignore
    }
    throw err;
  }
}

function tryReadStateFile(filePath: string): SocialStoreState | null {
  if (!fs.existsSync(filePath)) return null;
  return normalizeState(parseJsonObject(fs.readFileSync(filePath, 'utf8')));
}

function loadStateFromDisk(
  options: { forceReload?: boolean; allowPersist?: boolean } = {}
): SocialStoreState {
  const { forceReload = false, allowPersist = false } = options;
  const sig = getFileSignature(SOCIAL_FILE);
  if (!forceReload && cachedState && sig !== null && sig === cachedSignature) {
    return normalizeState(cachedState);
  }

  if (fs.existsSync(SOCIAL_FILE)) {
    try {
      const loaded = tryReadStateFile(SOCIAL_FILE);
      if (loaded) {
        cachedState = loaded;
        cachedSignature = getFileSignature(SOCIAL_FILE);
        return loaded;
      }
    } catch (err) {
      console.error('Social store unreadable; attempting backup recovery:', err);
      try {
        const recovered = tryReadStateFile(BACKUP_FILE);
        if (recovered) {
          if (allowPersist) saveStateToDisk(recovered);
          cachedState = recovered;
          cachedSignature = getFileSignature(SOCIAL_FILE);
          return recovered;
        }
      } catch (bakErr) {
        console.error('Social backup recovery failed:', bakErr);
      }
      throw new Error('No se pudo leer el registro de amigos y solicitudes.');
    }
  }

  if (fs.existsSync(BACKUP_FILE)) {
    try {
      const recovered = tryReadStateFile(BACKUP_FILE);
      if (recovered) {
        if (allowPersist) saveStateToDisk(recovered);
        cachedState = recovered;
        cachedSignature = getFileSignature(SOCIAL_FILE);
        return recovered;
      }
    } catch (bakErr) {
      console.error('Social backup corrupt:', bakErr);
      throw new Error('No se pudo recuperar el respaldo social.');
    }
  }

  const initial = emptyState();
  if (allowPersist) {
    saveStateToDisk(initial);
    cachedState = initial;
    cachedSignature = getFileSignature(SOCIAL_FILE);
  }
  return initial;
}

async function withFileLock<T>(task: () => T): Promise<T> {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const deadline = Date.now() + LOCK_TIMEOUT_MS;
  let acquired = false;

  while (!acquired) {
    try {
      const fd = fs.openSync(LOCK_FILE, 'wx', 0o600);
      try {
        fs.writeFileSync(fd, `${process.pid}:${Date.now()}\n`, 'utf8');
      } finally {
        fs.closeSync(fd);
      }
      acquired = true;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'EEXIST') throw err;
      try {
        const st = fs.statSync(LOCK_FILE);
        if (Date.now() - st.mtimeMs > LOCK_STALE_MS) {
          fs.unlinkSync(LOCK_FILE);
          continue;
        }
      } catch {
        continue;
      }
      if (Date.now() >= deadline) {
        throw new Error('Tiempo de espera agotado al actualizar amigos.');
      }
      await sleep(LOCK_RETRY_MS);
    }
  }

  try {
    return task();
  } finally {
    try {
      fs.unlinkSync(LOCK_FILE);
    } catch {
      // ignore
    }
  }
}

function runSerialized<T>(task: () => Promise<T> | T): Promise<T> {
  const next = operationQueue.then(() => task());
  operationQueue = next.catch(() => {});
  return next;
}

function toCompactPlayer(rec: PublicPlayerBaseRecord | null, fallbackId: string) {
  if (!rec) {
    return {
      playerId: fallbackId,
      nickname: 'Sobreviviente',
      level: 1,
      rankPoints: 0,
      selectedCharacter: 'kelly' as const,
      badges: { verified: false, moderator: false, owner: false },
      isOnline: false,
    };
  }
  return {
    playerId: rec.playerId,
    nickname: rec.nickname,
    level: rec.level,
    rankPoints: rec.rankPoints,
    selectedCharacter: rec.selectedCharacter,
    ...(rec.avatarId ? { avatarId: rec.avatarId } : {}),
    ...(rec.avatarUrl ? { avatarUrl: rec.avatarUrl } : {}),
    badges: { ...rec.badges },
    isOnline: rec.isOnline,
  };
}

function countFriends(state: SocialStoreState, playerId: string): number {
  let count = 0;
  for (const f of state.friendships) {
    if (f.a === playerId || f.b === playerId) count += 1;
  }
  return count;
}

function commitState(next: SocialStoreState): void {
  saveStateToDisk(next);
  cachedState = next;
  cachedSignature = getFileSignature(SOCIAL_FILE);
}

export function ensureSocialStoreInitialized(): Promise<void> {
  return runSerialized(() =>
    withFileLock(() => {
      loadStateFromDisk({ forceReload: true, allowPersist: true });
    })
  );
}

export function getPlayerLookupProfile(
  rawTargetId: unknown,
  rawViewerId?: unknown
): PlayerLookupResponse {
  const targetId = sanitizeSocialPlayerId(rawTargetId);
  if (!targetId) {
    return { ok: false, error: 'Ingresa un ID numérico válido (4 a 16 dígitos).' };
  }

  const base = getPublicPlayerBaseSync(targetId);
  if (!base) {
    return { ok: false, error: `No se encontró ningún jugador con el ID ${targetId}.` };
  }

  const state = loadStateFromDisk();
  const viewerId = sanitizeSocialPlayerId(rawViewerId);
  const friendCount = countFriends(state, targetId);

  let relation: FriendshipRelation = 'none';
  let friendRequestId: string | undefined;
  let outgoingInvite: MatchInviteItem | null = null;
  let incomingInvite: MatchInviteItem | null = null;

  if (viewerId) {
    if (viewerId === targetId) {
      relation = 'self';
    } else {
      const [pairKey] = makePairKey(viewerId, targetId);
      const isFriend = state.friendships.some((f) => f.pairKey === pairKey);
      if (isFriend) {
        relation = 'friends';
      } else {
        const outReq = state.friendRequests.find(
          (r) => r.fromPlayerId === viewerId && r.toPlayerId === targetId
        );
        const inReq = state.friendRequests.find(
          (r) => r.fromPlayerId === targetId && r.toPlayerId === viewerId
        );
        if (outReq) {
          relation = 'outgoing_pending';
          friendRequestId = outReq.id;
        } else if (inReq) {
          relation = 'incoming_pending';
          friendRequestId = inReq.id;
        }
      }

      const outInv = state.matchInvites.find(
        (i) => i.fromPlayerId === viewerId && i.toPlayerId === targetId
      );
      if (outInv) {
        outgoingInvite = {
          id: outInv.id,
          fromPlayerId: outInv.fromPlayerId,
          toPlayerId: outInv.toPlayerId,
          mode: outInv.mode,
          ...(outInv.teamSize ? { teamSize: outInv.teamSize } : {}),
          otherPlayer: toCompactPlayer(base, targetId),
          createdAt: outInv.createdAt,
          expiresAt: outInv.expiresAt,
        };
      }

      const inInv = state.matchInvites.find(
        (i) => i.fromPlayerId === targetId && i.toPlayerId === viewerId
      );
      if (inInv) {
        incomingInvite = {
          id: inInv.id,
          fromPlayerId: inInv.fromPlayerId,
          toPlayerId: inInv.toPlayerId,
          mode: inInv.mode,
          ...(inInv.teamSize ? { teamSize: inInv.teamSize } : {}),
          otherPlayer: toCompactPlayer(base, targetId),
          createdAt: inInv.createdAt,
          expiresAt: inInv.expiresAt,
        };
      }
    }
  }

  return {
    ok: true,
    player: {
      ...base,
      friendCount,
    },
    relation,
    ...(friendRequestId ? { friendRequestId } : {}),
    outgoingInvite,
    incomingInvite,
  };
}

export function getSocialStateForPlayer(rawPlayerId: unknown): SocialStateResponse | null {
  const playerId = sanitizeSocialPlayerId(rawPlayerId);
  if (!playerId || !doesPlayerExistSync(playerId)) return null;

  const state = loadStateFromDisk();
  const profileCache = new Map<string, PublicPlayerBaseRecord | null>();
  const getProfile = (id: string): PublicPlayerBaseRecord | null => {
    if (!profileCache.has(id)) {
      profileCache.set(id, getPublicPlayerBaseSync(id));
    }
    return profileCache.get(id) ?? null;
  };

  const friends: FriendSummary[] = [];
  for (const f of state.friendships) {
    if (f.a !== playerId && f.b !== playerId) continue;
    const otherId = f.a === playerId ? f.b : f.a;
    const rec = getProfile(otherId);
    friends.push({
      playerId: otherId,
      nickname: rec?.nickname ?? 'Sobreviviente',
      level: rec?.level ?? 1,
      rankPoints: rec?.rankPoints ?? 0,
      clashStars: rec?.clashStars ?? 0,
      selectedCharacter: rec?.selectedCharacter ?? 'kelly',
      ...(rec?.avatarId ? { avatarId: rec.avatarId } : {}),
      ...(rec?.avatarUrl ? { avatarUrl: rec.avatarUrl } : {}),
      badges: rec?.badges ? { ...rec.badges } : { verified: false, moderator: false, owner: false },
      isOnline: Boolean(rec?.isOnline),
      lastSeenAt: rec?.lastSeenAt ?? f.since,
      since: f.since,
    });
  }
  friends.sort((x, y) => {
    if (x.isOnline !== y.isOnline) return x.isOnline ? -1 : 1;
    return x.nickname.localeCompare(y.nickname, 'es');
  });

  const incomingFriendRequests: FriendRequestItem[] = [];
  const outgoingFriendRequests: FriendRequestItem[] = [];
  for (const r of state.friendRequests) {
    if (r.toPlayerId === playerId) {
      incomingFriendRequests.push({
        id: r.id,
        fromPlayerId: r.fromPlayerId,
        toPlayerId: r.toPlayerId,
        otherPlayer: toCompactPlayer(getProfile(r.fromPlayerId), r.fromPlayerId),
        createdAt: r.createdAt,
      });
    } else if (r.fromPlayerId === playerId) {
      outgoingFriendRequests.push({
        id: r.id,
        fromPlayerId: r.fromPlayerId,
        toPlayerId: r.toPlayerId,
        otherPlayer: toCompactPlayer(getProfile(r.toPlayerId), r.toPlayerId),
        createdAt: r.createdAt,
      });
    }
  }
  incomingFriendRequests.sort((a, b) => b.createdAt - a.createdAt);
  outgoingFriendRequests.sort((a, b) => b.createdAt - a.createdAt);

  const incomingMatchInvites: MatchInviteItem[] = [];
  const outgoingMatchInvites: MatchInviteItem[] = [];
  for (const inv of state.matchInvites) {
    if (inv.toPlayerId === playerId) {
      incomingMatchInvites.push({
        id: inv.id,
        fromPlayerId: inv.fromPlayerId,
        toPlayerId: inv.toPlayerId,
        mode: inv.mode,
        ...(inv.teamSize ? { teamSize: inv.teamSize } : {}),
        otherPlayer: toCompactPlayer(getProfile(inv.fromPlayerId), inv.fromPlayerId),
        createdAt: inv.createdAt,
        expiresAt: inv.expiresAt,
      });
    } else if (inv.fromPlayerId === playerId) {
      outgoingMatchInvites.push({
        id: inv.id,
        fromPlayerId: inv.fromPlayerId,
        toPlayerId: inv.toPlayerId,
        mode: inv.mode,
        ...(inv.teamSize ? { teamSize: inv.teamSize } : {}),
        otherPlayer: toCompactPlayer(getProfile(inv.toPlayerId), inv.toPlayerId),
        createdAt: inv.createdAt,
        expiresAt: inv.expiresAt,
      });
    }
  }
  incomingMatchInvites.sort((a, b) => b.createdAt - a.createdAt);
  outgoingMatchInvites.sort((a, b) => b.createdAt - a.createdAt);

  let party: SquadPartyState | null = null;
  const rawParty = state.parties.find((p) => p.memberIds.includes(playerId));
  if (rawParty) {
    const members: SquadPartyMember[] = [];
    for (const mid of rawParty.memberIds) {
      const rec = getProfile(mid);
      if (!rec || rec.banned) continue;
      members.push({
        playerId: rec.playerId,
        nickname: rec.nickname,
        level: rec.level,
        rankPoints: rec.rankPoints,
        selectedCharacter: rec.selectedCharacter,
        favoriteWeapon: rec.favoriteWeapon,
        equippedCosmetics: { ...rec.equippedCosmetics },
        equippedWeaponSkins: { ...rec.equippedWeaponSkins },
        ...(rec.avatarId ? { avatarId: rec.avatarId } : {}),
        ...(rec.avatarUrl ? { avatarUrl: rec.avatarUrl } : {}),
        badges: { ...rec.badges },
        isOnline: rec.isOnline,
        isLeader: mid === rawParty.leaderId,
      });
    }
    if (members.length > 1 && members.some((m) => m.playerId === playerId)) {
      const effectiveLeader = members.some((m) => m.isLeader)
        ? rawParty.leaderId
        : members[0].playerId;
      for (const m of members) {
        m.isLeader = m.playerId === effectiveLeader;
      }
      party = {
        id: rawParty.id,
        leaderId: effectiveLeader,
        teamSize: rawParty.teamSize,
        maxMembers: getPartyMaxMembers(rawParty.teamSize),
        members,
        activeMatch: rawParty.activeMatch ?? null,
      };
    }
  }

  return {
    playerId,
    friends,
    incomingFriendRequests,
    outgoingFriendRequests,
    incomingMatchInvites,
    outgoingMatchInvites,
    party,
  };
}

export function sendFriendRequest(
  rawActorId: unknown,
  rawTargetId: unknown
): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      const targetId = sanitizeSocialPlayerId(rawTargetId);
      if (!actorId || !targetId) {
        return { ok: false, status: 400, error: 'ID de jugador no válido.' };
      }
      if (actorId === targetId) {
        return { ok: false, status: 400, error: 'No puedes agregarte a ti mismo como amigo.' };
      }
      const actor = getPublicPlayerBaseSync(actorId);
      const target = getPublicPlayerBaseSync(targetId);
      if (!actor || !target) {
        return { ok: false, status: 404, error: 'El jugador indicado no existe.' };
      }
      if (actor.banned || target.banned) {
        return { ok: false, status: 403, error: 'No se puede enviar solicitud a esta cuenta.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const [pairKey, first, second] = makePairKey(actorId, targetId);

      if (state.friendships.some((f) => f.pairKey === pairKey)) {
        return {
          ok: true,
          relation: 'friends',
          message: `Ya eres amigo de ${target.nickname}.`,
        };
      }

      const existingOutgoing = state.friendRequests.find(
        (r) => r.fromPlayerId === actorId && r.toPlayerId === targetId
      );
      if (existingOutgoing) {
        return {
          ok: true,
          relation: 'outgoing_pending',
          requestId: existingOutgoing.id,
          message: 'Ya enviaste una solicitud de amistad a este jugador.',
        };
      }

      if (
        countFriends(state, actorId) >= MAX_FRIENDS_PER_PLAYER ||
        countFriends(state, targetId) >= MAX_FRIENDS_PER_PLAYER
      ) {
        return {
          ok: false,
          status: 400,
          error: 'Se alcanzó el límite máximo de amigos permitidos.',
        };
      }

      // If the target already sent a pending request to the actor, accept it mutually.
      const existingIncoming = state.friendRequests.find(
        (r) => r.fromPlayerId === targetId && r.toPlayerId === actorId
      );
      if (existingIncoming) {
        const next: SocialStoreState = {
          ...state,
          friendships: [...state.friendships, { pairKey, a: first, b: second, since: Date.now() }],
          friendRequests: state.friendRequests.filter((r) => r.id !== existingIncoming.id),
          matchInvites: state.matchInvites,
        };
        commitState(next);
        return {
          ok: true,
          relation: 'friends',
          message: `¡Ahora tú y ${target.nickname} son amigos!`,
        };
      }

      const outgoingCount = state.friendRequests.filter((r) => r.fromPlayerId === actorId).length;
      if (outgoingCount >= MAX_OUTGOING_REQUESTS) {
        return {
          ok: false,
          status: 400,
          error: 'Tienes demasiadas solicitudes de amistad pendientes.',
        };
      }

      const id = `fr_${crypto.randomBytes(8).toString('hex')}`;
      const next: SocialStoreState = {
        ...state,
        friendships: state.friendships,
        friendRequests: [
          ...state.friendRequests,
          { id, fromPlayerId: actorId, toPlayerId: targetId, createdAt: Date.now() },
        ],
        matchInvites: state.matchInvites,
      };
      commitState(next);
      return {
        ok: true,
        status: 201,
        relation: 'outgoing_pending',
        requestId: id,
        message: `Solicitud de amistad enviada a ${target.nickname}.`,
      };
    })
  );
}

export function respondFriendRequest(
  rawActorId: unknown,
  rawRequestId: unknown,
  rawAction: unknown
): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      const requestId = sanitizeEntityId(rawRequestId);
      const action =
        rawAction === 'accept' || rawAction === 'decline' || rawAction === 'cancel'
          ? rawAction
          : null;
      if (!actorId || !requestId || !action) {
        return { ok: false, status: 400, error: 'Datos de solicitud no válidos.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const reqItem = state.friendRequests.find((r) => r.id === requestId);
      if (!reqItem) {
        return { ok: false, status: 404, error: 'La solicitud ya no está disponible.' };
      }

      if (action === 'cancel') {
        if (reqItem.fromPlayerId !== actorId) {
          return { ok: false, status: 403, error: 'Solo quien envió la solicitud puede cancelarla.' };
        }
        commitState({
          ...state,
          friendRequests: state.friendRequests.filter((r) => r.id !== requestId),
        });
        return { ok: true, relation: 'none', message: 'Solicitud de amistad cancelada.' };
      }

      if (reqItem.toPlayerId !== actorId) {
        return { ok: false, status: 403, error: 'No tienes permiso para responder esta solicitud.' };
      }

      if (action === 'decline') {
        commitState({
          ...state,
          friendRequests: state.friendRequests.filter((r) => r.id !== requestId),
        });
        return { ok: true, relation: 'none', message: 'Solicitud de amistad rechazada.' };
      }

      // Accept
      if (
        countFriends(state, reqItem.fromPlayerId) >= MAX_FRIENDS_PER_PLAYER ||
        countFriends(state, reqItem.toPlayerId) >= MAX_FRIENDS_PER_PLAYER
      ) {
        return { ok: false, status: 400, error: 'Uno de los jugadores alcanzó el límite de amigos.' };
      }

      const [pairKey, first, second] = makePairKey(reqItem.fromPlayerId, reqItem.toPlayerId);
      const alreadyFriends = state.friendships.some((f) => f.pairKey === pairKey);
      const next: SocialStoreState = {
        ...state,
        friendships: alreadyFriends
          ? state.friendships
          : [...state.friendships, { pairKey, a: first, b: second, since: Date.now() }],
        friendRequests: state.friendRequests.filter(
          (r) =>
            !(
              (r.fromPlayerId === reqItem.fromPlayerId && r.toPlayerId === reqItem.toPlayerId) ||
              (r.fromPlayerId === reqItem.toPlayerId && r.toPlayerId === reqItem.fromPlayerId)
            )
        ),
        matchInvites: state.matchInvites,
      };
      commitState(next);
      const sender = getPublicPlayerBaseSync(reqItem.fromPlayerId);
      return {
        ok: true,
        relation: 'friends',
        message: `Ahora ${sender?.nickname ?? 'el jugador'} está en tu lista de amigos.`,
      };
    })
  );
}

export function removeFriend(
  rawActorId: unknown,
  rawTargetId: unknown
): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      const targetId = sanitizeSocialPlayerId(rawTargetId);
      if (!actorId || !targetId || actorId === targetId) {
        return { ok: false, status: 400, error: 'ID de jugador no válido.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const [pairKey] = makePairKey(actorId, targetId);
      const existed = state.friendships.some((f) => f.pairKey === pairKey);
      if (!existed) {
        return { ok: false, status: 404, error: 'Ese jugador no está en tu lista de amigos.' };
      }

      commitState({
        ...state,
        friendships: state.friendships.filter((f) => f.pairKey !== pairKey),
      });
      return { ok: true, relation: 'none', message: 'Jugador eliminado de tu lista de amigos.' };
    })
  );
}

function removePlayerFromParties(
  parties: StoredParty[],
  playerId: string,
  now: number
): StoredParty[] {
  const next: StoredParty[] = [];
  for (const party of parties) {
    if (!party.memberIds.includes(playerId)) {
      next.push(party);
      continue;
    }
    const remaining = party.memberIds.filter((mid) => mid !== playerId);
    if (remaining.length <= 1) {
      // Single-player state is implicit; dissolve 1-member parties automatically
      continue;
    }
    const nextLeader = party.leaderId === playerId ? remaining[0] : party.leaderId;
    next.push({
      ...party,
      leaderId: nextLeader,
      memberIds: remaining,
      updatedAt: now,
    });
  }
  return next;
}

export function sendMatchInvite(
  rawActorId: unknown,
  rawTargetId: unknown,
  rawMode: unknown,
  rawTeamSize?: unknown
): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      const targetId = sanitizeSocialPlayerId(rawTargetId);
      const mode = sanitizeGameMode(rawMode);
      const requestedBrSize = sanitizeBrTeamSize(rawTeamSize);
      if (!actorId || !targetId) {
        return { ok: false, status: 400, error: 'ID de jugador no válido.' };
      }
      if (!mode) {
        return { ok: false, status: 400, error: 'Modo de juego no válido.' };
      }
      if (actorId === targetId) {
        return { ok: false, status: 400, error: 'No puedes enviarte una solicitud de partida a ti mismo.' };
      }

      const actor = getPublicPlayerBaseSync(actorId);
      const target = getPublicPlayerBaseSync(targetId);
      if (!actor || !target) {
        return { ok: false, status: 404, error: 'El jugador indicado no existe.' };
      }
      if (actor.banned || target.banned) {
        return { ok: false, status: 403, error: 'No se puede invitar a esta cuenta.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const now = Date.now();
      let inviteTeamSize: 'duo' | 'squad' | undefined;

      if (mode === 'br_bermuda') {
        const actorParty = state.parties.find((p) => p.memberIds.includes(actorId));
        if (actorParty) {
          if (actorParty.leaderId !== actorId) {
            return {
              ok: false,
              status: 403,
              error: 'Solo el líder del equipo puede invitar jugadores.',
            };
          }
          if (actorParty.memberIds.includes(targetId)) {
            return {
              ok: false,
              status: 400,
              error: `${target.nickname} ya está en tu equipo.`,
            };
          }
          const maxMembers = getPartyMaxMembers(actorParty.teamSize);
          if (actorParty.memberIds.length >= maxMembers) {
            return {
              ok: false,
              status: 400,
              error:
                actorParty.teamSize === 'duo'
                  ? 'Tu Dúo ya está completo (2/2). Cambia a Escuadra para invitar más amigos.'
                  : 'Tu Escuadra ya está completa (4/4).',
            };
          }
          inviteTeamSize = actorParty.teamSize;
        } else {
          // Promote 'solo' (or omitted) BR invites to 'duo' so friends can join
          inviteTeamSize = requestedBrSize === 'squad' ? 'squad' : 'duo';
        }
      }

      const existing = state.matchInvites.find(
        (i) => i.fromPlayerId === actorId && i.toPlayerId === targetId
      );
      if (existing) {
        const updated: StoredMatchInvite = {
          id: existing.id,
          fromPlayerId: existing.fromPlayerId,
          toPlayerId: existing.toPlayerId,
          mode,
          ...(inviteTeamSize ? { teamSize: inviteTeamSize } : {}),
          createdAt: now,
          expiresAt: now + MATCH_INVITE_TTL_MS,
        };
        commitState({
          ...state,
          matchInvites: state.matchInvites.map((i) => (i.id === existing.id ? updated : i)),
        });
        return {
          ok: true,
          inviteId: updated.id,
          mode,
          ...(inviteTeamSize ? { teamSize: inviteTeamSize } : {}),
          message:
            inviteTeamSize === 'squad'
              ? `Invitación a Escuadra actualizada para ${target.nickname}.`
              : inviteTeamSize === 'duo'
                ? `Invitación a Dúo actualizada para ${target.nickname}.`
                : `Solicitud de partida actualizada para ${target.nickname}.`,
        };
      }

      const outgoingCount = state.matchInvites.filter((i) => i.fromPlayerId === actorId).length;
      if (outgoingCount >= MAX_OUTGOING_INVITES) {
        return {
          ok: false,
          status: 400,
          error: 'Tienes demasiadas invitaciones de partida activas.',
        };
      }

      const id = `mi_${crypto.randomBytes(8).toString('hex')}`;
      commitState({
        ...state,
        matchInvites: [
          ...state.matchInvites,
          {
            id,
            fromPlayerId: actorId,
            toPlayerId: targetId,
            mode,
            ...(inviteTeamSize ? { teamSize: inviteTeamSize } : {}),
            createdAt: now,
            expiresAt: now + MATCH_INVITE_TTL_MS,
          },
        ],
      });
      return {
        ok: true,
        status: 201,
        inviteId: id,
        mode,
        ...(inviteTeamSize ? { teamSize: inviteTeamSize } : {}),
        message:
          inviteTeamSize === 'squad'
            ? `Invitación a Escuadra enviada a ${target.nickname}.`
            : inviteTeamSize === 'duo'
              ? `Invitación a Dúo enviada a ${target.nickname}.`
              : `Solicitud de partida enviada a ${target.nickname}.`,
      };
    })
  );
}

export function respondMatchInvite(
  rawActorId: unknown,
  rawInviteId: unknown,
  rawAction: unknown
): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      const inviteId = sanitizeEntityId(rawInviteId);
      const action =
        rawAction === 'accept' || rawAction === 'decline' || rawAction === 'cancel'
          ? rawAction
          : null;
      if (!actorId || !inviteId || !action) {
        return { ok: false, status: 400, error: 'Datos de invitación no válidos.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const invite = state.matchInvites.find((i) => i.id === inviteId);
      if (!invite) {
        return { ok: false, status: 404, error: 'La invitación ya expiró o fue cancelada.' };
      }

      if (action === 'cancel') {
        if (invite.fromPlayerId !== actorId) {
          return { ok: false, status: 403, error: 'Solo quien envió la invitación puede cancelarla.' };
        }
        commitState({
          ...state,
          matchInvites: state.matchInvites.filter((i) => i.id !== inviteId),
        });
        return { ok: true, message: 'Invitación de partida cancelada.' };
      }

      if (invite.toPlayerId !== actorId) {
        return { ok: false, status: 403, error: 'No tienes permiso para responder esta invitación.' };
      }

      if (action === 'decline') {
        commitState({
          ...state,
          matchInvites: state.matchInvites.filter((i) => i.id !== inviteId),
        });
        return { ok: true, message: 'Invitación de partida rechazada.' };
      }

      const actor = getPublicPlayerBaseSync(actorId);
      const sender = getPublicPlayerBaseSync(invite.fromPlayerId);
      if (!actor || actor.banned) {
        return { ok: false, status: 403, error: 'Tu cuenta no puede aceptar esta invitación.' };
      }
      if (!sender || sender.banned) {
        commitState({
          ...state,
          matchInvites: state.matchInvites.filter((i) => i.id !== inviteId),
        });
        return { ok: false, status: 404, error: 'El jugador que te invitó ya no está disponible.' };
      }

      const remainingInvites = state.matchInvites.filter(
        (i) =>
          i.id !== inviteId &&
          !(i.fromPlayerId === actorId && i.toPlayerId === invite.fromPlayerId)
      );

      if (invite.mode === 'br_bermuda') {
        const now = Date.now();
        const inviteTeamSize: 'duo' | 'squad' = invite.teamSize === 'squad' ? 'squad' : 'duo';
        const senderParty = state.parties.find((p) => p.memberIds.includes(invite.fromPlayerId));

        if (senderParty && senderParty.leaderId !== invite.fromPlayerId) {
          return {
            ok: false,
            status: 409,
            error: `${sender.nickname} ahora está en el equipo de otro jugador.`,
          };
        }

        const effectiveTeamSize: 'duo' | 'squad' =
          senderParty?.teamSize === 'squad' || inviteTeamSize === 'squad' ? 'squad' : 'duo';
        const maxMembers = getPartyMaxMembers(effectiveTeamSize);

        if (
          senderParty &&
          !senderParty.memberIds.includes(actorId) &&
          senderParty.memberIds.length >= maxMembers
        ) {
          return {
            ok: false,
            status: 409,
            error: `El equipo de ${sender.nickname} ya está completo.`,
          };
        }

        // Remove actor from any other party first (if not already inside senderParty)
        const baseParties =
          senderParty && senderParty.memberIds.includes(actorId)
            ? [...state.parties]
            : removePlayerFromParties(state.parties, actorId, now);

        const refreshedSenderParty = baseParties.find((p) =>
          p.memberIds.includes(invite.fromPlayerId)
        );
        let nextParties: StoredParty[];
        let partyId: string;

        if (refreshedSenderParty) {
          partyId = refreshedSenderParty.id;
          const nextMembers = refreshedSenderParty.memberIds.includes(actorId)
            ? refreshedSenderParty.memberIds
            : [...refreshedSenderParty.memberIds, actorId];
          nextParties = baseParties.map((p) =>
            p.id === refreshedSenderParty.id
              ? {
                  ...p,
                  teamSize: effectiveTeamSize,
                  memberIds: nextMembers,
                  updatedAt: now,
                  activeMatch: null,
                }
              : p
          );
        } else {
          partyId = `pt_${crypto.randomBytes(8).toString('hex')}`;
          nextParties = [
            ...baseParties,
            {
              id: partyId,
              leaderId: invite.fromPlayerId,
              teamSize: effectiveTeamSize,
              memberIds: [invite.fromPlayerId, actorId],
              createdAt: now,
              updatedAt: now,
            },
          ];
        }

        commitState({
          ...state,
          matchInvites: remainingInvites,
          parties: nextParties,
        });

        return {
          ok: true,
          mode: 'br_bermuda',
          teamSize: effectiveTeamSize,
          partyId,
          joinedParty: true,
          fromNickname: sender.nickname,
          message: `Te uniste al equipo de ${sender.nickname}.`,
        };
      }

      commitState({
        ...state,
        matchInvites: remainingInvites,
      });

      return {
        ok: true,
        mode: invite.mode,
        joinedParty: false,
        fromNickname: sender.nickname,
        message: `Invitación aceptada. Preparando partida con ${sender.nickname}.`,
      };
    })
  );
}

export function updatePartyTeamSize(
  rawActorId: unknown,
  rawTeamSize: unknown
): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      const teamSize = sanitizeBrTeamSize(rawTeamSize);
      if (!actorId || !teamSize) {
        return { ok: false, status: 400, error: 'Tamaño de equipo no válido.' };
      }
      const actor = getPublicPlayerBaseSync(actorId);
      if (!actor || actor.banned) {
        return { ok: false, status: 403, error: 'Cuenta no disponible.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const now = Date.now();
      const party = state.parties.find((p) => p.memberIds.includes(actorId));
      if (!party) {
        return { ok: true, teamSize, message: 'Modo de equipo actualizado.' };
      }

      if (teamSize === 'solo') {
        const nextParties = removePlayerFromParties(state.parties, actorId, now);
        commitState({ ...state, parties: nextParties });
        return { ok: true, teamSize: 'solo', message: 'Saliste del equipo para jugar Solo.' };
      }

      if (party.leaderId !== actorId) {
        return {
          ok: false,
          status: 403,
          error: 'Solo el líder puede cambiar entre Dúo y Escuadra.',
        };
      }

      const maxMembers = getPartyMaxMembers(teamSize);
      if (party.memberIds.length > maxMembers) {
        return {
          ok: false,
          status: 400,
          error: 'Expulsa compañeros primero para cambiar a Dúo (máx. 2).',
        };
      }

      const nextParties = state.parties.map((p) =>
        p.id === party.id ? { ...p, teamSize, updatedAt: now } : p
      );
      commitState({ ...state, parties: nextParties });
      return {
        ok: true,
        partyId: party.id,
        teamSize,
        message: teamSize === 'squad' ? 'Equipo cambiado a Escuadra.' : 'Equipo cambiado a Dúo.',
      };
    })
  );
}

export function leaveParty(rawActorId: unknown): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      if (!actorId) {
        return { ok: false, status: 400, error: 'ID de jugador no válido.' };
      }
      const actor = getPublicPlayerBaseSync(actorId);
      if (!actor) {
        return { ok: false, status: 404, error: 'Jugador no encontrado.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const inParty = state.parties.some((p) => p.memberIds.includes(actorId));
      if (!inParty) {
        return { ok: true, message: 'No estás en ningún equipo.' };
      }

      const nextParties = removePlayerFromParties(state.parties, actorId, Date.now());
      commitState({ ...state, parties: nextParties });
      return { ok: true, message: 'Saliste del equipo.' };
    })
  );
}

export function kickPartyMember(
  rawActorId: unknown,
  rawTargetId: unknown
): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      const targetId = sanitizeSocialPlayerId(rawTargetId);
      if (!actorId || !targetId) {
        return { ok: false, status: 400, error: 'ID de jugador no válido.' };
      }
      if (actorId === targetId) {
        return { ok: false, status: 400, error: 'Usa el botón Salir para abandonar tu equipo.' };
      }
      const actor = getPublicPlayerBaseSync(actorId);
      if (!actor || actor.banned) {
        return { ok: false, status: 403, error: 'Cuenta no disponible.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const party = state.parties.find((p) => p.memberIds.includes(actorId));
      if (!party) {
        return { ok: false, status: 404, error: 'No estás en un equipo.' };
      }
      if (party.leaderId !== actorId) {
        return { ok: false, status: 403, error: 'Solo el líder puede expulsar jugadores.' };
      }
      if (!party.memberIds.includes(targetId)) {
        return { ok: false, status: 404, error: 'Ese jugador no está en tu equipo.' };
      }

      const nextParties = removePlayerFromParties(state.parties, targetId, Date.now());
      commitState({ ...state, parties: nextParties });
      const target = getPublicPlayerBaseSync(targetId);
      return {
        ok: true,
        message: `${target?.nickname ?? 'El jugador'} fue retirado del equipo.`,
      };
    })
  );
}

export function startPartyMatch(
  rawActorId: unknown,
  rawMode: unknown,
  rawTeamSize: unknown
): Promise<SocialActionResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const actorId = sanitizeSocialPlayerId(rawActorId);
      const mode = sanitizeGameMode(rawMode);
      const teamSize = sanitizeBrTeamSize(rawTeamSize);
      if (!actorId || !mode || !teamSize) {
        return { ok: false, status: 400, error: 'Datos de inicio de partida no válidos.' };
      }
      if (mode !== 'br_bermuda') {
        return { ok: false, status: 400, error: 'Los equipos solo aplican al modo BR Clasificatoria.' };
      }
      const actor = getPublicPlayerBaseSync(actorId);
      if (!actor || actor.banned) {
        return { ok: false, status: 403, error: 'Cuenta no disponible.' };
      }

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const party = state.parties.find((p) => p.memberIds.includes(actorId));
      if (!party) {
        return { ok: true, mode, teamSize };
      }
      if (party.leaderId !== actorId) {
        return {
          ok: false,
          status: 403,
          error: 'Solo el líder puede iniciar la partida del equipo.',
        };
      }

      const effectiveTeamSize: 'duo' | 'squad' =
        teamSize === 'squad' || party.memberIds.length > 2 ? 'squad' : 'duo';
      const now = Date.now();
      const matchId = `pm_${crypto.randomBytes(6).toString('hex')}`;
      const nextParties = state.parties.map((p) =>
        p.id === party.id
          ? {
              ...p,
              teamSize: mode === 'br_bermuda' ? effectiveTeamSize : p.teamSize,
              updatedAt: now,
              activeMatch: {
                matchId,
                mode,
                teamSize: mode === 'br_bermuda' ? effectiveTeamSize : teamSize,
                startedAt: now,
              },
            }
          : p
      );
      commitState({ ...state, parties: nextParties });
      return {
        ok: true,
        partyId: party.id,
        matchId,
        mode,
        teamSize: mode === 'br_bermuda' ? effectiveTeamSize : teamSize,
      };
    })
  );
}
