import fs from 'node:fs';
import path from 'node:path';
import { COSMETIC_ITEMS, EMOTE_DEFS, WEAPON_SKINS } from '../src/game/constants.ts';
import type { GameMailMessage, MailAttachment, MailCategory } from '../src/game/types.ts';
import { getOwnerBadgeOverridesMapSync } from './ownerService.ts';
import { listRegisteredAccounts } from './playerIdRegistry.ts';

const DATA_DIR = path.resolve('.data');
const MAIL_FILE = path.join(DATA_DIR, 'mail-box.json');

const BUILTIN_ADMIN_IDS = new Set(['100000001', '1000000002']);

interface StoredMailRecord {
  id: string;
  title: string;
  body: string;
  category: MailCategory;
  senderName: string;
  senderRole: 'Admin' | 'Moderador' | 'Sistema';
  senderId?: string;
  targetPlayerId: 'ALL' | string;
  attachments: MailAttachment[];
  createdAt: number;
  readBy: string[];
  claimedBy: string[];
  deletedBy: string[];
}

interface MailStoreState {
  seedVersion: number;
  moderatorIds: string[];
  messages: StoredMailRecord[];
}

const DEFAULT_SEEDED_MESSAGES = (now: number): StoredMailRecord[] => [
  {
    id: 'mail_seed_update_drop',
    title: 'Actualización: Caída con Tabla, Paracaídas y Puños',
    body:
      'Sobreviviente, llega una nueva actualización a Bermuda Fire:\n\n' +
      '• Caída libre auténtica sobre tabla y despliegue de paracaídas en cada partida de Battle Royale.\n' +
      '• Todos los jugadores inician únicamente con los puños; explora edificios y zonas para equipar las 52 armas clásicas del arsenal.\n' +
      '• En BR Clasificatoria los puntos se ganan únicamente por desempeño en combate (kills, asistencias y daño).',
    category: 'update',
    senderName: 'Equipo Bermuda',
    senderRole: 'Sistema',
    targetPlayerId: 'ALL',
    attachments: [],
    createdAt: now - 1000 * 60 * 45,
    readBy: [],
    claimedBy: [],
    deletedBy: [],
  },
  {
    id: 'mail_seed_anticheat',
    title: 'Escudo Anti-Hacker y Correo Oficial Activos',
    body:
      'Nuestro sistema de protección activa bloquea en tiempo real speed hack, fly hack, wallhack, aimbot y alteración de disparos.\n\n' +
      'Además, desde ahora recibirás en este Correo todas las notas de actualización y los regalos enviados directamente por los administradores y moderadores.',
    category: 'update',
    senderName: 'Moderación Oficial',
    senderRole: 'Moderador',
    targetPlayerId: 'ALL',
    attachments: [],
    createdAt: now - 1000 * 60 * 20,
    readBy: [],
    claimedBy: [],
    deletedBy: [],
  },
  {
    id: 'mail_seed_welcome_gift',
    title: 'Regalo de Bienvenida del Administrador',
    body:
      'Gracias por jugar Bermuda Fire. Reclama este paquete especial enviado por la administración para personalizar tu inventario y lucir en la isla.',
    category: 'gift',
    senderName: 'moderador_lite',
    senderRole: 'Admin',
    senderId: '100000001',
    targetPlayerId: 'ALL',
    attachments: [
      { kind: 'diamonds', amount: 300, label: '300 Diamantes' },
      { kind: 'gold', amount: 2000, label: '2,000 Oro' },
      {
        kind: 'weapon_skin',
        weaponSkinId: 'skin_pan_dorado',
        weaponId: 'pan',
        label: 'Sartén Dorado Campeón',
      },
    ],
    createdAt: now - 1000 * 60 * 5,
    readBy: [],
    claimedBy: [],
    deletedBy: [],
  },
];

let cachedMailState: MailStoreState | null = null;
let mailQueue: Promise<unknown> = Promise.resolve();

function runMailSerialized<T>(task: () => T): Promise<T> {
  const next = mailQueue.then(() => task());
  mailQueue = next.catch(() => {});
  return next;
}

function sanitizePlayerId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!/^\d{4,16}$/.test(trimmed)) return '';
  return trimmed;
}

function sanitizeText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

function normalizeAttachments(raw: unknown): MailAttachment[] {
  if (!Array.isArray(raw)) return [];
  const clean: MailAttachment[] = [];

  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const kind = obj['kind'];

    if (kind === 'diamonds') {
      const amt = Math.floor(Number(obj['amount']));
      if (Number.isFinite(amt) && amt >= 1 && amt <= 100000) {
        clean.push({
          kind: 'diamonds',
          amount: amt,
          label: `${amt.toLocaleString('es-ES')} Diamantes`,
        });
      }
    } else if (kind === 'gold') {
      const amt = Math.floor(Number(obj['amount']));
      if (Number.isFinite(amt) && amt >= 1 && amt <= 500000) {
        clean.push({
          kind: 'gold',
          amount: amt,
          label: `${amt.toLocaleString('es-ES')} Oro`,
        });
      }
    } else if (kind === 'weapon_skin') {
      const skinId = typeof obj['weaponSkinId'] === 'string' ? obj['weaponSkinId'].trim() : '';
      const skin = WEAPON_SKINS.find((s) => s.id === skinId);
      if (skin) {
        clean.push({
          kind: 'weapon_skin',
          weaponSkinId: skin.id,
          weaponId: skin.weaponId,
          label: skin.name,
        });
      }
    } else if (kind === 'cosmetic') {
      const cosmeticId = typeof obj['cosmeticId'] === 'string' ? obj['cosmeticId'].trim() : '';
      const itemDef = COSMETIC_ITEMS.find((c) => c.id === cosmeticId);
      if (itemDef) {
        clean.push({
          kind: 'cosmetic',
          cosmeticId: itemDef.id,
          label: itemDef.name,
        });
      }
    } else if (kind === 'emote') {
      const emoteId = typeof obj['emoteId'] === 'string' ? obj['emoteId'].trim() : '';
      const emoteDef = EMOTE_DEFS.find((e) => e.id === emoteId);
      if (emoteDef) {
        clean.push({
          kind: 'emote',
          emoteId: emoteDef.id,
          label: emoteDef.name,
        });
      }
    }

    if (clean.length >= 8) break;
  }

  return clean;
}

function normalizeMailState(raw: unknown): MailStoreState {
  const now = Date.now();
  if (!raw || typeof raw !== 'object') {
    return {
      seedVersion: 1,
      moderatorIds: ['100000001'],
      messages: DEFAULT_SEEDED_MESSAGES(now),
    };
  }

  const obj = raw as Partial<MailStoreState>;
  const modSet = new Set<string>(['100000001']);
  if (Array.isArray(obj.moderatorIds)) {
    for (const id of obj.moderatorIds) {
      const clean = sanitizePlayerId(id);
      if (clean) modSet.add(clean);
    }
  }

  const messages: StoredMailRecord[] = [];
  if (Array.isArray(obj.messages)) {
    for (const m of obj.messages) {
      if (!m || typeof m !== 'object') continue;
      const rec = m as Partial<StoredMailRecord>;
      const id = typeof rec.id === 'string' && rec.id.trim() ? rec.id.trim() : '';
      const title = sanitizeText(rec.title, 90);
      const body = sanitizeText(rec.body, 1500);
      if (!id || !title || !body) continue;

      const target =
        rec.targetPlayerId === 'ALL'
          ? 'ALL'
          : sanitizePlayerId(rec.targetPlayerId) || 'ALL';

      messages.push({
        id,
        title,
        body,
        category: rec.category === 'gift' ? 'gift' : 'update',
        senderName: sanitizeText(rec.senderName, 24) || 'Sistema',
        senderRole:
          rec.senderRole === 'Admin' || rec.senderRole === 'Moderador'
            ? rec.senderRole
            : 'Sistema',
        senderId: sanitizePlayerId(rec.senderId) || undefined,
        targetPlayerId: target,
        attachments: normalizeAttachments(rec.attachments),
        createdAt:
          typeof rec.createdAt === 'number' && Number.isFinite(rec.createdAt)
            ? rec.createdAt
            : now,
        readBy: Array.isArray(rec.readBy)
          ? rec.readBy.filter((x): x is string => typeof x === 'string')
          : [],
        claimedBy: Array.isArray(rec.claimedBy)
          ? rec.claimedBy.filter((x): x is string => typeof x === 'string')
          : [],
        deletedBy: Array.isArray(rec.deletedBy)
          ? rec.deletedBy.filter((x): x is string => typeof x === 'string')
          : [],
      });
    }
  }

  return {
    seedVersion: typeof obj.seedVersion === 'number' ? obj.seedVersion : 1,
    moderatorIds: Array.from(modSet),
    messages: messages.length > 0 ? messages : DEFAULT_SEEDED_MESSAGES(now),
  };
}

function loadMailState(): MailStoreState {
  if (cachedMailState) return cachedMailState;
  try {
    if (!fs.existsSync(MAIL_FILE)) {
      cachedMailState = normalizeMailState(null);
      saveMailState(cachedMailState);
      return cachedMailState;
    }
    const raw = fs.readFileSync(MAIL_FILE, 'utf8');
    cachedMailState = normalizeMailState(JSON.parse(raw));
    return cachedMailState;
  } catch (err) {
    console.error('Failed to load mail store, initializing fresh:', err);
    cachedMailState = normalizeMailState(null);
    return cachedMailState;
  }
}

function saveMailState(state: MailStoreState): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tempFile = path.join(
    DATA_DIR,
    `mail-box.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`
  );
  fs.writeFileSync(tempFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tempFile, MAIL_FILE);
}

export function resolveMailAuthority(
  playerId: string,
  oauthEmail?: string | null
): { isAdmin: boolean; isModerator: boolean } {
  const cleanId = sanitizePlayerId(playerId);
  const state = loadMailState();
  const ownerEmail = (process.env['OWNER_EMAIL'] || 'OMACOBIS@gmail.com').trim().toLowerCase();
  const hasOwnerEmail = Boolean(oauthEmail && oauthEmail.trim().toLowerCase() === ownerEmail);
  const badgeOverrides = getOwnerBadgeOverridesMapSync();
  const isAdmin =
    hasOwnerEmail ||
    (Boolean(cleanId) && (BUILTIN_ADMIN_IDS.has(cleanId) || badgeOverrides.ownerIds.includes(cleanId)));
  const isModerator =
    isAdmin ||
    (Boolean(cleanId) &&
      (state.moderatorIds.includes(cleanId) || badgeOverrides.moderatorIds.includes(cleanId)));
  return { isAdmin, isModerator };
}

function toClientMessage(rec: StoredMailRecord, playerId: string): GameMailMessage {
  return {
    id: rec.id,
    title: rec.title,
    body: rec.body,
    category: rec.category,
    senderName: rec.senderName,
    senderRole: rec.senderRole,
    senderId: rec.senderId,
    targetPlayerId: rec.targetPlayerId,
    attachments: rec.attachments,
    createdAt: rec.createdAt,
    read: rec.readBy.includes(playerId),
    claimed: rec.attachments.length === 0 ? true : rec.claimedBy.includes(playerId),
  };
}

export interface InboxResponsePayload {
  messages: GameMailMessage[];
  unreadCount: number;
  unclaimedCount: number;
  isAdmin: boolean;
  isModerator: boolean;
  moderators: string[];
  registeredPlayers: Array<{ playerId: string; nickname: string }>;
}

export function getPlayerInbox(
  rawPlayerId: unknown,
  oauthEmail?: string | null
): Promise<InboxResponsePayload> {
  return runMailSerialized(() => {
    const playerId = sanitizePlayerId(rawPlayerId) || 'guest';
    const state = loadMailState();
    const { isAdmin, isModerator } = resolveMailAuthority(playerId, oauthEmail);

    const visible = state.messages
      .filter(
        (m) =>
          (m.targetPlayerId === 'ALL' || m.targetPlayerId === playerId) &&
          !m.deletedBy.includes(playerId)
      )
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((m) => toClientMessage(m, playerId));

    const unreadCount = visible.filter((m) => !m.read).length;
    const unclaimedCount = visible.filter((m) => m.attachments.length > 0 && !m.claimed).length;

    const accounts = isModerator
      ? listRegisteredAccounts().map((a) => ({
          playerId: a.playerId,
          nickname: a.nickname,
        }))
      : [];

    return {
      messages: visible,
      unreadCount,
      unclaimedCount,
      isAdmin,
      isModerator,
      moderators: isModerator ? Array.from(new Set([...BUILTIN_ADMIN_IDS, ...state.moderatorIds])) : [],
      registeredPlayers: accounts,
    };
  });
}

export function markMailAsRead(rawPlayerId: unknown, rawMailId: unknown): Promise<{ ok: boolean }> {
  return runMailSerialized(() => {
    const playerId = sanitizePlayerId(rawPlayerId);
    const mailId = typeof rawMailId === 'string' ? rawMailId.trim() : '';
    if (!playerId || !mailId) return { ok: false };

    const state = loadMailState();
    const msg = state.messages.find((m) => m.id === mailId);
    if (!msg) return { ok: false };
    if (msg.targetPlayerId !== 'ALL' && msg.targetPlayerId !== playerId) return { ok: false };

    if (!msg.readBy.includes(playerId)) {
      msg.readBy.push(playerId);
      saveMailState(state);
    }
    return { ok: true };
  });
}

export function claimMailAttachments(
  rawPlayerId: unknown,
  rawMailId: unknown
): Promise<{ ok: boolean; alreadyClaimed: boolean; attachments: MailAttachment[] }> {
  return runMailSerialized(() => {
    const playerId = sanitizePlayerId(rawPlayerId);
    const mailId = typeof rawMailId === 'string' ? rawMailId.trim() : '';
    if (!playerId || !mailId) {
      return { ok: false, alreadyClaimed: false, attachments: [] };
    }

    const state = loadMailState();
    const msg = state.messages.find((m) => m.id === mailId);
    if (!msg) return { ok: false, alreadyClaimed: false, attachments: [] };
    if (msg.targetPlayerId !== 'ALL' && msg.targetPlayerId !== playerId) {
      return { ok: false, alreadyClaimed: false, attachments: [] };
    }
    if (!msg.readBy.includes(playerId)) {
      msg.readBy.push(playerId);
    }
    if (msg.attachments.length === 0) {
      saveMailState(state);
      return { ok: true, alreadyClaimed: true, attachments: [] };
    }
    if (msg.claimedBy.includes(playerId)) {
      saveMailState(state);
      return { ok: true, alreadyClaimed: true, attachments: [] };
    }

    msg.claimedBy.push(playerId);
    saveMailState(state);
    return {
      ok: true,
      alreadyClaimed: false,
      attachments: msg.attachments,
    };
  });
}

export function claimAllMailAttachments(rawPlayerId: unknown): Promise<{
  ok: boolean;
  claimedIds: string[];
  attachments: MailAttachment[];
}> {
  return runMailSerialized(() => {
    const playerId = sanitizePlayerId(rawPlayerId);
    if (!playerId) return { ok: false, claimedIds: [], attachments: [] };

    const state = loadMailState();
    const claimedIds: string[] = [];
    const attachments: MailAttachment[] = [];
    let dirty = false;

    for (const msg of state.messages) {
      if (msg.targetPlayerId !== 'ALL' && msg.targetPlayerId !== playerId) continue;
      if (msg.deletedBy.includes(playerId)) continue;
      if (!msg.readBy.includes(playerId)) {
        msg.readBy.push(playerId);
        dirty = true;
      }
      if (msg.attachments.length > 0 && !msg.claimedBy.includes(playerId)) {
        msg.claimedBy.push(playerId);
        claimedIds.push(msg.id);
        attachments.push(...msg.attachments);
        dirty = true;
      }
    }

    if (dirty) saveMailState(state);
    return { ok: true, claimedIds, attachments };
  });
}

export function deleteMailForPlayer(rawPlayerId: unknown, rawMailId: unknown): Promise<{ ok: boolean }> {
  return runMailSerialized(() => {
    const playerId = sanitizePlayerId(rawPlayerId);
    const mailId = typeof rawMailId === 'string' ? rawMailId.trim() : '';
    if (!playerId || !mailId) return { ok: false };

    const state = loadMailState();
    const msg = state.messages.find((m) => m.id === mailId);
    if (!msg) return { ok: false };
    if (msg.attachments.length > 0 && !msg.claimedBy.includes(playerId)) {
      return { ok: false };
    }
    if (!msg.deletedBy.includes(playerId)) {
      msg.deletedBy.push(playerId);
      saveMailState(state);
    }
    return { ok: true };
  });
}

export function clearReadMailForPlayer(rawPlayerId: unknown): Promise<{ ok: boolean; removed: number }> {
  return runMailSerialized(() => {
    const playerId = sanitizePlayerId(rawPlayerId);
    if (!playerId) return { ok: false, removed: 0 };

    const state = loadMailState();
    let removed = 0;
    for (const msg of state.messages) {
      if (msg.targetPlayerId !== 'ALL' && msg.targetPlayerId !== playerId) continue;
      if (msg.deletedBy.includes(playerId)) continue;
      const isRead = msg.readBy.includes(playerId);
      const isClaimed = msg.attachments.length === 0 || msg.claimedBy.includes(playerId);
      if (isRead && isClaimed) {
        msg.deletedBy.push(playerId);
        removed++;
      }
    }
    if (removed > 0) saveMailState(state);
    return { ok: true, removed };
  });
}

export interface SendMailInput {
  actorPlayerId: unknown;
  actorNickname?: unknown;
  oauthEmail?: string | null;
  title: unknown;
  body: unknown;
  category: unknown;
  targetPlayerId: unknown;
  attachments: unknown;
}

export function sendModeratorMail(input: SendMailInput): Promise<{
  ok: boolean;
  error?: string;
  mailId?: string;
}> {
  return runMailSerialized(() => {
    const actorId = sanitizePlayerId(input.actorPlayerId);
    const { isAdmin, isModerator } = resolveMailAuthority(actorId, input.oauthEmail);
    if (!isModerator) {
      return { ok: false, error: 'Solo los administradores o moderadores pueden enviar correos.' };
    }

    const title = sanitizeText(input.title, 90);
    const body = sanitizeText(input.body, 1500);
    if (!title || !body) {
      return { ok: false, error: 'Ingresa asunto y mensaje antes de enviar.' };
    }

    const rawTarget = typeof input.targetPlayerId === 'string' ? input.targetPlayerId.trim() : 'ALL';
    const targetPlayerId =
      rawTarget.toUpperCase() === 'ALL' ? 'ALL' : sanitizePlayerId(rawTarget);
    if (!targetPlayerId) {
      return { ok: false, error: 'ID de jugador destinatario no válido.' };
    }

    const attachments = normalizeAttachments(input.attachments);
    const category: MailCategory =
      input.category === 'gift' || attachments.length > 0 ? 'gift' : 'update';

    const state = loadMailState();
    const mailId = `mail_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const senderName =
      sanitizeText(input.actorNickname, 24) || (isAdmin ? 'moderador_lite' : `Mod_${actorId}`);

    state.messages.unshift({
      id: mailId,
      title,
      body,
      category,
      senderName,
      senderRole: isAdmin ? 'Admin' : 'Moderador',
      senderId: actorId || undefined,
      targetPlayerId,
      attachments,
      createdAt: Date.now(),
      readBy: [],
      claimedBy: [],
      deletedBy: [],
    });

    if (state.messages.length > 150) {
      state.messages = state.messages.slice(0, 150);
    }

    saveMailState(state);
    return { ok: true, mailId };
  });
}

export function setModeratorRole(input: {
  actorPlayerId: unknown;
  oauthEmail?: string | null;
  targetPlayerId: unknown;
  isModerator: unknown;
}): Promise<{ ok: boolean; error?: string; moderators?: string[] }> {
  return runMailSerialized(() => {
    const actorId = sanitizePlayerId(input.actorPlayerId);
    const { isAdmin } = resolveMailAuthority(actorId, input.oauthEmail);
    if (!isAdmin) {
      return { ok: false, error: 'Solo el administrador puede asignar o quitar moderadores.' };
    }

    const targetId = sanitizePlayerId(input.targetPlayerId);
    if (!targetId) {
      return { ok: false, error: 'ID de jugador no válido.' };
    }
    if (BUILTIN_ADMIN_IDS.has(targetId) && input.isModerator !== true) {
      return { ok: false, error: 'No se puede revocar el rol del administrador principal.' };
    }

    const state = loadMailState();
    const set = new Set(state.moderatorIds);
    if (input.isModerator === true) {
      set.add(targetId);
    } else {
      set.delete(targetId);
    }
    state.moderatorIds = Array.from(set);
    saveMailState(state);

    return {
      ok: true,
      moderators: Array.from(new Set([...BUILTIN_ADMIN_IDS, ...state.moderatorIds])),
    };
  });
}
