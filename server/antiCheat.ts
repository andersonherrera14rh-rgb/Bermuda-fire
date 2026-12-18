import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isPlayerBannedSync } from './ownerService.ts';

const DATA_DIR = path.resolve('.data');
const ANTICHEAT_FILE = path.join(DATA_DIR, 'anticheat.json');

// Server-side ephemeral fallback secret (override via process.env.ANTICHEAT_SECRET if desired)
const SIGNING_SECRET =
  process.env['ANTICHEAT_SECRET'] || crypto.randomBytes(32).toString('hex');

export type VerifiedGameMode = 'br_bermuda' | 'clash_squad' | 'training';

export interface AntiCheatRecord {
  playerId: string;
  strikes: number;
  blockedMatches: number;
  lastViolation: string;
  lastUpdatedAt: number;
}

interface AntiCheatStore {
  records: Record<string, AntiCheatRecord>;
}

const DEFAULT_STORE: AntiCheatStore = { records: {} };
let cachedStore: AntiCheatStore | null = null;
let writeQueue: Promise<unknown> = Promise.resolve();

function loadStore(): AntiCheatStore {
  if (cachedStore) return cachedStore;
  try {
    if (!fs.existsSync(ANTICHEAT_FILE)) {
      cachedStore = { records: {} };
      return cachedStore;
    }
    const raw = fs.readFileSync(ANTICHEAT_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<AntiCheatStore>;
    const records: Record<string, AntiCheatRecord> = {};
    if (parsed && parsed.records && typeof parsed.records === 'object') {
      for (const [pid, rec] of Object.entries(parsed.records)) {
        if (!/^\d{1,18}$/.test(pid) || !rec || typeof rec !== 'object') continue;
        records[pid] = {
          playerId: pid,
          strikes: typeof rec.strikes === 'number' && Number.isFinite(rec.strikes) ? rec.strikes : 0,
          blockedMatches:
            typeof rec.blockedMatches === 'number' && Number.isFinite(rec.blockedMatches)
              ? rec.blockedMatches
              : 0,
          lastViolation: typeof rec.lastViolation === 'string' ? rec.lastViolation.slice(0, 120) : '',
          lastUpdatedAt:
            typeof rec.lastUpdatedAt === 'number' && Number.isFinite(rec.lastUpdatedAt)
              ? rec.lastUpdatedAt
              : Date.now(),
        };
      }
    }
    cachedStore = { records };
    return cachedStore;
  } catch {
    cachedStore = { ...DEFAULT_STORE };
    return cachedStore;
  }
}

function saveStore(store: AntiCheatStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = path.join(
    DATA_DIR,
    `anticheat.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
  );
  fs.writeFileSync(tempFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempFile, ANTICHEAT_FILE);
}

function runSerialized<T>(task: () => T): Promise<T> {
  const next = writeQueue.then(() => task());
  writeQueue = next.catch(() => {});
  return next;
}

interface MatchTokenPayload {
  nonce: string;
  playerId: string;
  mode: VerifiedGameMode;
  startedAt: number;
}

function signPayload(encoded: string): string {
  return crypto.createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
}

export function createMatchSessionToken(
  playerId: string,
  mode: VerifiedGameMode
): { matchToken: string; startedAt: number } {
  const cleanId = /^\d{1,18}$/.test(playerId) ? playerId : 'guest';
  const payload: MatchTokenPayload = {
    nonce: crypto.randomBytes(12).toString('hex'),
    playerId: cleanId,
    mode,
    startedAt: Date.now(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signPayload(encoded);
  return {
    matchToken: `${encoded}.${sig}`,
    startedAt: payload.startedAt,
  };
}

function parseAndVerifyMatchToken(token: unknown): MatchTokenPayload | null {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as Partial<MatchTokenPayload>;
    if (
      typeof parsed.nonce !== 'string' ||
      typeof parsed.playerId !== 'string' ||
      (parsed.mode !== 'br_bermuda' && parsed.mode !== 'clash_squad' && parsed.mode !== 'training') ||
      typeof parsed.startedAt !== 'number' ||
      !Number.isFinite(parsed.startedAt)
    ) {
      return null;
    }
    return parsed as MatchTokenPayload;
  } catch {
    return null;
  }
}

export interface VerifyMatchInput {
  matchToken?: unknown;
  playerId?: unknown;
  mode?: unknown;
  victory?: unknown;
  kills?: unknown;
  assists?: unknown;
  damageDealt?: unknown;
  headshots?: unknown;
  survivalTimeSec?: unknown;
  rankDelta?: unknown;
  starsDelta?: unknown;
  antiCheatBlocked?: unknown;
  antiCheatReason?: unknown;
  violationCount?: unknown;
}

export interface VerifyMatchOutput {
  verified: boolean;
  blocked: boolean;
  reason: string | null;
  sanctionedRankDelta: number;
  sanctionedStarsDelta: number;
  sanctionedGold: number;
  sanctionedDiamonds: number;
}

function getMaxBrKillRankPoints(kills: number): number {
  let total = 0;
  for (let k = 1; k <= kills; k++) {
    if (k <= 1) total += 20;
    else if (k === 2) total += 30;
    else if (k === 3) total += 45;
    else if (k <= 5) total += 60;
    else total += 60 + (k - 5) * 10;
    total += 5; // max headshot performance bonus per kill
  }
  return total;
}

export async function verifyMatchResultOnServer(
  input: VerifyMatchInput
): Promise<VerifyMatchOutput> {
  const playerId = typeof input.playerId === 'string' && /^\d{1,18}$/.test(input.playerId)
    ? input.playerId
    : 'guest';
  const mode: VerifiedGameMode =
    input.mode === 'clash_squad' || input.mode === 'training' ? input.mode : 'br_bermuda';

  const kills = typeof input.kills === 'number' && Number.isFinite(input.kills) ? Math.floor(input.kills) : -1;
  const assists =
    typeof input.assists === 'number' && Number.isFinite(input.assists) ? Math.floor(input.assists) : 0;
  const damageDealt =
    typeof input.damageDealt === 'number' && Number.isFinite(input.damageDealt)
      ? Math.floor(input.damageDealt)
      : -1;
  const headshots =
    typeof input.headshots === 'number' && Number.isFinite(input.headshots)
      ? Math.floor(input.headshots)
      : -1;
  const survivalTimeSec =
    typeof input.survivalTimeSec === 'number' && Number.isFinite(input.survivalTimeSec)
      ? Math.floor(input.survivalTimeSec)
      : -1;
  const rankDelta =
    typeof input.rankDelta === 'number' && Number.isFinite(input.rankDelta)
      ? Math.floor(input.rankDelta)
      : 0;
  const starsDelta =
    typeof input.starsDelta === 'number' && Number.isFinite(input.starsDelta)
      ? Math.floor(input.starsDelta)
      : 0;
  const victory = input.victory === true;
  const clientBlocked = input.antiCheatBlocked === true;
  const violationCount =
    typeof input.violationCount === 'number' && Number.isFinite(input.violationCount)
      ? Math.floor(input.violationCount)
      : 0;

  let blockReason: string | null =
    typeof input.antiCheatReason === 'string' && input.antiCheatReason.trim().length > 0
      ? input.antiCheatReason.trim().slice(0, 100)
      : null;

  let isCheating = clientBlocked || violationCount >= 4;

  const banInfo = isPlayerBannedSync(playerId);
  if (banInfo.banned) {
    isCheating = true;
    blockReason = `Cuenta suspendida: ${banInfo.reason || 'Ban activo'}`;
  }

  // Validate token & real-world elapsed time
  const tokenPayload = parseAndVerifyMatchToken(input.matchToken);
  if (input.matchToken && !tokenPayload) {
    isCheating = true;
    blockReason = blockReason || 'Token de partida manipulado';
  } else if (tokenPayload) {
    if (tokenPayload.mode !== mode) {
      isCheating = true;
      blockReason = blockReason || 'Modo de partida alterado';
    }
    const realElapsedSec = Math.max(1, (Date.now() - tokenPayload.startedAt) / 1000);
    if (survivalTimeSec > realElapsedSec + 18) {
      isCheating = true;
      blockReason = blockReason || 'Manipulación de tiempo de partida (Speed Hack)';
    }
  }

  // Validate plausible match statistics
  if (kills < 0 || assists < 0 || damageDealt < 0 || headshots < 0 || survivalTimeSec < 0) {
    isCheating = true;
    blockReason = blockReason || 'Estadísticas inválidas o manipuladas';
  } else if (mode === 'br_bermuda') {
    if (kills > 29 || assists > 29 || damageDealt > 24000) {
      isCheating = true;
      blockReason = blockReason || 'Límites de partida excedidos (Alteración de Datos)';
    } else {
      const maxAllowedRank =
        getMaxBrKillRankPoints(kills) + kills * 10 + assists * 15 + Math.floor(damageDealt / 10);
      if (rankDelta > maxAllowedRank + 5 || rankDelta < 0) {
        isCheating = true;
        blockReason = blockReason || 'Puntos de clasificatoria manipulados';
      }
      if (damageDealt > 0 && survivalTimeSec < 5 && kills > 3) {
        isCheating = true;
        blockReason = blockReason || 'Velocidad de eliminación imposible';
      }
    }
  } else if (mode === 'clash_squad') {
    if (kills > 28 || assists > 28 || damageDealt > 18000 || starsDelta > 1 || starsDelta < 0) {
      isCheating = true;
      blockReason = blockReason || 'Estadísticas de Duelo de Escuadras manipuladas';
    }
  }

  if (isCheating) {
    const finalReason = blockReason || 'Actividad sospechosa detectada por Anti-Trampas';
    await runSerialized(() => {
      const store = loadStore();
      const existing = store.records[playerId] || {
        playerId,
        strikes: 0,
        blockedMatches: 0,
        lastViolation: '',
        lastUpdatedAt: Date.now(),
      };
      existing.strikes += Math.max(1, violationCount);
      existing.blockedMatches += 1;
      existing.lastViolation = finalReason;
      existing.lastUpdatedAt = Date.now();
      store.records[playerId] = existing;
      saveStore(store);
    });

    return {
      verified: false,
      blocked: true,
      reason: finalReason,
      sanctionedRankDelta: 0,
      sanctionedStarsDelta: 0,
      sanctionedGold: 0,
      sanctionedDiamonds: 0,
    };
  }

  const safeGold = mode === 'training' ? 15 : (victory ? 180 : 45) + kills * 20;
  const safeDiamonds = mode === 'training' ? 2 : victory ? 25 : 5;
  const safeRankDelta = mode === 'br_bermuda' ? Math.max(0, rankDelta) : 0;
  const safeStarsDelta = mode === 'clash_squad' ? Math.max(0, Math.min(1, starsDelta)) : 0;

  return {
    verified: true,
    blocked: false,
    reason: null,
    sanctionedRankDelta: safeRankDelta,
    sanctionedStarsDelta: safeStarsDelta,
    sanctionedGold: safeGold,
    sanctionedDiamonds: safeDiamonds,
  };
}
