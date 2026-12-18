import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const START_PLAYER_ID = 1000000002;

const DATA_DIR = path.resolve('.data');
const REGISTRY_FILE = path.join(DATA_DIR, 'player-ids.json');
const BACKUP_FILE = path.join(DATA_DIR, 'player-ids.json.bak');
const LOCK_FILE = path.join(DATA_DIR, 'player-ids.lock');
const OWNER_FILE = path.join(DATA_DIR, 'owner-controls.json');
const MAIL_FILE = path.join(DATA_DIR, 'mail-box.json');

const LOCK_RETRY_MS = 12;
const LOCK_TIMEOUT_MS = 5000;
const LOCK_STALE_MS = 10000;
const NUMERIC_ID_RE = /^\d{4,16}$/;

export type PlayerExperienceLevel = 'novice' | 'intermediate' | 'veteran';

export interface RegisteredAccountRecord {
  playerId: string;
  sequence: number;
  nickname: string;
  providerKey?: string;
  experienceLevel?: PlayerExperienceLevel;
  createdAt: number;
}

interface PlayerIdRegistryState {
  nextId: number;
  assignedIds: string[];
  accountsById: Record<string, RegisteredAccountRecord>;
  providerToPlayerId: Record<string, string>;
}

let cachedState: PlayerIdRegistryState | null = null;
let cachedSignature: string | null = null;
let operationQueue: Promise<unknown> = Promise.resolve();

function hasOwn(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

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

export function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return 'Sobreviviente';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 18);
  return cleaned.length > 0 ? cleaned : 'Sobreviviente';
}

export function sanitizeExperienceLevel(raw: unknown): PlayerExperienceLevel | undefined {
  if (raw === 'novice' || raw === 'intermediate' || raw === 'veteran') {
    return raw;
  }
  return undefined;
}

function sanitizeProviderKey(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!/^(google|facebook):[a-zA-Z0-9._:-]{1,128}$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

function parseRegistryJsonObject(raw: string): Record<string, unknown> {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Invalid player ID registry structure');
  }
  return parsed as Record<string, unknown>;
}

function normalizeState(raw: unknown): PlayerIdRegistryState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      nextId: START_PLAYER_ID,
      assignedIds: [],
      accountsById: {},
      providerToPlayerId: {},
    };
  }

  const obj = raw as Partial<PlayerIdRegistryState>;
  const assignedSet = new Set<string>();
  const accountsById: Record<string, RegisteredAccountRecord> = {};
  const providerToPlayerId: Record<string, string> = {};

  let maxNumericId = START_PLAYER_ID - 1;

  if (Array.isArray(obj.assignedIds)) {
    for (const id of obj.assignedIds) {
      if (typeof id === 'string' && NUMERIC_ID_RE.test(id)) {
        assignedSet.add(id);
        const num = Number(id);
        if (Number.isSafeInteger(num) && num > maxNumericId) {
          maxNumericId = num;
        }
      }
    }
  }

  if (obj.accountsById && typeof obj.accountsById === 'object' && !Array.isArray(obj.accountsById)) {
    for (const [id, rec] of Object.entries(obj.accountsById)) {
      if (!NUMERIC_ID_RE.test(id) || !rec || typeof rec !== 'object' || Array.isArray(rec)) continue;
      assignedSet.add(id);
      const num = Number(id);
      if (Number.isSafeInteger(num) && num > maxNumericId) {
        maxNumericId = num;
      }
      const typed = rec as Partial<RegisteredAccountRecord>;
      const cleanLevel = sanitizeExperienceLevel(typed.experienceLevel);
      accountsById[id] = {
        playerId: id,
        sequence:
          typeof typed.sequence === 'number' &&
          Number.isSafeInteger(typed.sequence) &&
          typed.sequence >= 1
            ? typed.sequence
            : Math.max(1, num - START_PLAYER_ID + 1),
        nickname: sanitizeNickname(typed.nickname),
        providerKey: sanitizeProviderKey(typed.providerKey),
        ...(cleanLevel ? { experienceLevel: cleanLevel } : {}),
        createdAt:
          typeof typed.createdAt === 'number' && Number.isFinite(typed.createdAt)
            ? typed.createdAt
            : Date.now(),
      };
    }
  }

  if (
    obj.providerToPlayerId &&
    typeof obj.providerToPlayerId === 'object' &&
    !Array.isArray(obj.providerToPlayerId)
  ) {
    for (const [provKey, pid] of Object.entries(obj.providerToPlayerId)) {
      const cleanKey = sanitizeProviderKey(provKey);
      if (cleanKey && typeof pid === 'string' && assignedSet.has(pid)) {
        providerToPlayerId[cleanKey] = pid;
      }
    }
  }

  const rawNext =
    typeof obj.nextId === 'number' && Number.isSafeInteger(obj.nextId)
      ? obj.nextId
      : START_PLAYER_ID;

  const computedNext = Math.max(START_PLAYER_ID, rawNext, maxNumericId + 1);
  if (!Number.isSafeInteger(computedNext)) {
    throw new Error('Player ID counter exceeded safe integer bounds');
  }

  return {
    nextId: computedNext,
    assignedIds: Array.from(assignedSet),
    accountsById,
    providerToPlayerId,
  };
}

function collectReservedSequentialIds(candidate: unknown, out: Set<string>): void {
  if (typeof candidate !== 'string') return;
  const trimmed = candidate.trim();
  if (!NUMERIC_ID_RE.test(trimmed)) return;
  const num = Number(trimmed);
  if (Number.isSafeInteger(num) && num >= START_PLAYER_ID) {
    out.add(String(num));
  }
}

function buildInitialState(): PlayerIdRegistryState {
  const reservedIds = new Set<string>();
  const accountsById: Record<string, RegisteredAccountRecord> = {};

  // Inspect existing companion stores once when bootstrapping a missing registry
  // so no previously created sequential player ID (>= START_PLAYER_ID) can ever collide.
  try {
    if (fs.existsSync(OWNER_FILE)) {
      const ownerData = parseRegistryJsonObject(fs.readFileSync(OWNER_FILE, 'utf8'));
      const players = ownerData['players'];
      if (players && typeof players === 'object' && !Array.isArray(players)) {
        for (const [pid, rec] of Object.entries(players as Record<string, unknown>)) {
          collectReservedSequentialIds(pid, reservedIds);
          if (reservedIds.has(pid) && rec && typeof rec === 'object' && !Array.isArray(rec)) {
            const num = Number(pid);
            const typed = rec as { nickname?: unknown; updatedAt?: unknown };
            accountsById[pid] = {
              playerId: pid,
              sequence: Math.max(1, num - START_PLAYER_ID + 1),
              nickname: sanitizeNickname(typed.nickname),
              createdAt:
                typeof typed.updatedAt === 'number' && Number.isFinite(typed.updatedAt)
                  ? typed.updatedAt
                  : Date.now(),
            };
          }
        }
      }
    }
  } catch (err) {
    console.warn('Could not scan owner controls while initializing player ID registry:', err);
  }

  try {
    if (fs.existsSync(MAIL_FILE)) {
      const mailData = parseRegistryJsonObject(fs.readFileSync(MAIL_FILE, 'utf8'));
      if (Array.isArray(mailData['moderatorIds'])) {
        for (const id of mailData['moderatorIds']) {
          collectReservedSequentialIds(id, reservedIds);
        }
      }
      if (Array.isArray(mailData['messages'])) {
        for (const msg of mailData['messages']) {
          if (!msg || typeof msg !== 'object' || Array.isArray(msg)) continue;
          const m = msg as Record<string, unknown>;
          collectReservedSequentialIds(m['targetPlayerId'], reservedIds);
          collectReservedSequentialIds(m['senderId'], reservedIds);
          for (const listKey of ['readBy', 'claimedBy', 'deletedBy'] as const) {
            const list = m[listKey];
            if (Array.isArray(list)) {
              for (const id of list) {
                collectReservedSequentialIds(id, reservedIds);
              }
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('Could not scan mail store while initializing player ID registry:', err);
  }

  return normalizeState({
    nextId: START_PLAYER_ID,
    assignedIds: Array.from(reservedIds),
    accountsById,
    providerToPlayerId: {},
  });
}

function saveStateToDisk(state: PlayerIdRegistryState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const suffix = crypto.randomBytes(6).toString('hex');
  const tempFile = path.join(DATA_DIR, `player-ids.${process.pid}.${Date.now()}.${suffix}.tmp`);
  const serialized = JSON.stringify(state, null, 2);

  let fd: number | null = null;
  try {
    fd = fs.openSync(tempFile, 'w', 0o600);
    fs.writeFileSync(fd, serialized, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;

    fs.renameSync(tempFile, REGISTRY_FILE);

    const backupTemp = path.join(DATA_DIR, `player-ids.${process.pid}.${Date.now()}.${suffix}.bak.tmp`);
    try {
      fs.writeFileSync(backupTemp, serialized, { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(backupTemp, BACKUP_FILE);
    } catch (backupErr) {
      console.warn('Could not refresh player ID backup after atomic rename:', backupErr);
      try {
        if (fs.existsSync(backupTemp)) fs.unlinkSync(backupTemp);
      } catch {
        // ignore backup temp cleanup failure
      }
    }
  } catch (err) {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore close failure
      }
    }
    try {
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    } catch {
      // ignore temp cleanup failure
    }
    throw err;
  }
}

function tryReadStateFile(filePath: string): PlayerIdRegistryState | null {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf8');
  return normalizeState(parseRegistryJsonObject(raw));
}

function loadStateFromDisk(options: { forceReload?: boolean; allowPersist?: boolean } = {}): PlayerIdRegistryState {
  const { forceReload = false, allowPersist = false } = options;
  const currentSig = getFileSignature(REGISTRY_FILE);

  if (!forceReload && cachedState && currentSig !== null && currentSig === cachedSignature) {
    return cachedState;
  }

  if (fs.existsSync(REGISTRY_FILE)) {
    try {
      const loaded = tryReadStateFile(REGISTRY_FILE);
      if (loaded) {
        cachedState = loaded;
        cachedSignature = getFileSignature(REGISTRY_FILE);
        return loaded;
      }
    } catch (primaryErr) {
      console.error('Player ID registry file is unreadable or corrupt; attempting backup recovery:', primaryErr);
      try {
        const recovered = tryReadStateFile(BACKUP_FILE);
        if (recovered) {
          try {
            const quarantine = path.join(DATA_DIR, `player-ids.corrupt.${Date.now()}.json`);
            fs.copyFileSync(REGISTRY_FILE, quarantine);
          } catch {
            // ignore quarantine copy failure
          }
          if (allowPersist) {
            saveStateToDisk(recovered);
          }
          cachedState = recovered;
          cachedSignature = getFileSignature(REGISTRY_FILE);
          return recovered;
        }
      } catch (backupErr) {
        console.error('Player ID backup recovery also failed:', backupErr);
      }

      // Fail closed rather than resetting nextId to START_PLAYER_ID and issuing duplicates.
      throw new Error('No se pudo leer el registro de IDs de jugadores de forma segura.');
    }
  }

  // Primary file does not exist yet: try backup first, otherwise bootstrap cleanly at START_PLAYER_ID.
  if (fs.existsSync(BACKUP_FILE)) {
    try {
      const recovered = tryReadStateFile(BACKUP_FILE);
      if (recovered) {
        if (allowPersist) {
          saveStateToDisk(recovered);
        }
        cachedState = recovered;
        cachedSignature = getFileSignature(REGISTRY_FILE);
        return recovered;
      }
    } catch (backupErr) {
      console.error('Player ID backup exists but could not be parsed:', backupErr);
      throw new Error('No se pudo recuperar el respaldo del registro de IDs de jugadores.');
    }
  }

  const initial = buildInitialState();
  if (allowPersist) {
    saveStateToDisk(initial);
    cachedState = initial;
    cachedSignature = getFileSignature(REGISTRY_FILE);
  }
  return initial;
}

async function withFileLock<T>(task: () => T): Promise<T> {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const deadline = Date.now() + LOCK_TIMEOUT_MS;
  let lockAcquired = false;

  while (!lockAcquired) {
    try {
      const fd = fs.openSync(LOCK_FILE, 'wx', 0o600);
      try {
        fs.writeFileSync(fd, `${process.pid}:${Date.now()}\n`, 'utf8');
      } finally {
        fs.closeSync(fd);
      }
      lockAcquired = true;
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code !== 'EEXIST') {
        throw err;
      }

      try {
        const st = fs.statSync(LOCK_FILE);
        if (Date.now() - st.mtimeMs > LOCK_STALE_MS) {
          fs.unlinkSync(LOCK_FILE);
          continue;
        }
      } catch {
        // Lock was released concurrently; retry immediately.
        continue;
      }

      if (Date.now() >= deadline) {
        throw new Error('Tiempo de espera agotado al asignar un ID único. Intenta de nuevo.');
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
      // ignore if already removed
    }
  }
}

function runSerialized<T>(task: () => Promise<T> | T): Promise<T> {
  const next = operationQueue.then(() => task());
  operationQueue = next.catch(() => {});
  return next;
}

export function ensurePlayerIdRegistryInitialized(): Promise<void> {
  return runSerialized(() =>
    withFileLock(() => {
      loadStateFromDisk({ forceReload: true, allowPersist: true });
    })
  );
}

export interface RegisterPlayerAccountInput {
  nickname?: unknown;
  providerKey?: unknown;
  experienceLevel?: unknown;
  forceNew?: boolean;
}

export interface RegisterPlayerAccountResult {
  playerId: string;
  sequence: number;
  isNew: boolean;
  nickname: string;
  experienceLevel?: PlayerExperienceLevel;
}

export function registerPlayerAccount(
  input: RegisterPlayerAccountInput = {}
): Promise<RegisterPlayerAccountResult> {
  return runSerialized(() =>
    withFileLock(() => {
      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      const cleanNickname = sanitizeNickname(input.nickname);
      const cleanProviderKey = sanitizeProviderKey(input.providerKey);
      const cleanExperienceLevel = sanitizeExperienceLevel(input.experienceLevel);
      const forceNew = Boolean(input.forceNew);

      if (cleanProviderKey && !forceNew && hasOwn(state.providerToPlayerId, cleanProviderKey)) {
        const existingId = state.providerToPlayerId[cleanProviderKey];
        if (existingId && hasOwn(state.accountsById, existingId)) {
          const existingRecord = state.accountsById[existingId];
          return {
            playerId: existingRecord.playerId,
            sequence: existingRecord.sequence,
            isNew: false,
            nickname: existingRecord.nickname,
            ...(existingRecord.experienceLevel
              ? { experienceLevel: existingRecord.experienceLevel }
              : {}),
          };
        }
      }

      const assignedSet = new Set(state.assignedIds);
      let candidate = Math.max(START_PLAYER_ID, state.nextId);
      while (
        assignedSet.has(String(candidate)) ||
        hasOwn(state.accountsById, String(candidate))
      ) {
        candidate += 1;
        if (!Number.isSafeInteger(candidate)) {
          throw new Error('No hay más IDs de jugador disponibles.');
        }
      }

      if (
        !Number.isSafeInteger(candidate) ||
        !Number.isSafeInteger(candidate + 1) ||
        candidate < START_PLAYER_ID
      ) {
        throw new Error('ID de jugador fuera de rango permitido.');
      }

      const playerId = String(candidate);
      const sequence = candidate - START_PLAYER_ID + 1;
      const record: RegisteredAccountRecord = {
        playerId,
        sequence,
        nickname: cleanNickname,
        ...(cleanProviderKey ? { providerKey: cleanProviderKey } : {}),
        ...(cleanExperienceLevel ? { experienceLevel: cleanExperienceLevel } : {}),
        createdAt: Date.now(),
      };

      const nextProviderMap: Record<string, string> = { ...state.providerToPlayerId };
      if (cleanProviderKey && !hasOwn(nextProviderMap, cleanProviderKey)) {
        nextProviderMap[cleanProviderKey] = playerId;
      }

      const nextState: PlayerIdRegistryState = {
        nextId: candidate + 1,
        assignedIds: [...state.assignedIds, playerId],
        accountsById: {
          ...state.accountsById,
          [playerId]: record,
        },
        providerToPlayerId: nextProviderMap,
      };

      // Persist before updating the in-memory cache so failed disk writes never drift state.
      saveStateToDisk(nextState);
      cachedState = nextState;
      cachedSignature = getFileSignature(REGISTRY_FILE);

      return {
        playerId,
        sequence,
        isNew: true,
        nickname: record.nickname,
        ...(record.experienceLevel ? { experienceLevel: record.experienceLevel } : {}),
      };
    })
  );
}

export interface UpdateAccountOnboardingInput {
  playerId: string;
  allowedProviderKeys: string[];
  nickname?: unknown;
  experienceLevel?: unknown;
}

export function updateRegisteredAccountOnboarding(
  input: UpdateAccountOnboardingInput
): Promise<RegisteredAccountRecord | null> {
  return runSerialized(() =>
    withFileLock(() => {
      if (!NUMERIC_ID_RE.test(input.playerId)) return null;
      const allowedSet = new Set(
        input.allowedProviderKeys
          .map((key) => sanitizeProviderKey(key))
          .filter((key): key is string => Boolean(key))
      );
      if (allowedSet.size === 0) return null;

      const state = loadStateFromDisk({ forceReload: true, allowPersist: true });
      if (!hasOwn(state.accountsById, input.playerId)) return null;

      const existing = state.accountsById[input.playerId];
      if (!existing.providerKey || !allowedSet.has(existing.providerKey)) {
        return null;
      }

      const nextNickname =
        typeof input.nickname === 'string'
          ? sanitizeNickname(input.nickname)
          : existing.nickname;
      const nextLevel =
        input.experienceLevel !== undefined
          ? sanitizeExperienceLevel(input.experienceLevel) ?? existing.experienceLevel
          : existing.experienceLevel;

      const updated: RegisteredAccountRecord = {
        ...existing,
        nickname: nextNickname,
        ...(nextLevel ? { experienceLevel: nextLevel } : {}),
      };

      const nextState: PlayerIdRegistryState = {
        ...state,
        accountsById: {
          ...state.accountsById,
          [input.playerId]: updated,
        },
      };

      saveStateToDisk(nextState);
      cachedState = nextState;
      cachedSignature = getFileSignature(REGISTRY_FILE);
      return updated;
    })
  );
}

export function getRegisteredAccount(playerId: string): RegisteredAccountRecord | null {
  if (!NUMERIC_ID_RE.test(playerId)) return null;
  const state = loadStateFromDisk();
  return hasOwn(state.accountsById, playerId) ? state.accountsById[playerId] : null;
}

export function listRegisteredAccounts(): RegisteredAccountRecord[] {
  const state = loadStateFromDisk();
  return Object.values(state.accountsById).sort((a, b) => a.sequence - b.sequence);
}

export function getPlayerIdRegistryStats(): {
  startId: number;
  nextId: number;
  totalAssigned: number;
} {
  const state = loadStateFromDisk();
  return {
    startId: START_PLAYER_ID,
    nextId: state.nextId,
    totalAssigned: state.assignedIds.length,
  };
}
