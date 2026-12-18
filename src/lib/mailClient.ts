import type { GameMailMessage, MailAttachment, MailCategory } from '../game/types';

export interface InboxStateResponse {
  messages: GameMailMessage[];
  unreadCount: number;
  unclaimedCount: number;
  isAdmin: boolean;
  isModerator: boolean;
  moderators: string[];
  registeredPlayers: Array<{ playerId: string; nickname: string }>;
}

export async function fetchMailInbox(playerId: string): Promise<InboxStateResponse | null> {
  try {
    const res = await fetch(`/api/mail/inbox?playerId=${encodeURIComponent(playerId || 'guest')}`, {
      credentials: 'include',
    });
    if (!res.ok) return null;
    return (await res.json()) as InboxStateResponse;
  } catch {
    return null;
  }
}

export async function markMailReadOnServer(playerId: string, mailId: string): Promise<boolean> {
  try {
    const res = await fetch('/api/mail/read', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, mailId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function claimMailGiftOnServer(
  playerId: string,
  mailId: string
): Promise<{ ok: boolean; alreadyClaimed: boolean; attachments: MailAttachment[] } | null> {
  try {
    const res = await fetch('/api/mail/claim', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, mailId }),
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      ok: boolean;
      alreadyClaimed: boolean;
      attachments: MailAttachment[];
    };
  } catch {
    return null;
  }
}

export async function claimAllMailGiftsOnServer(
  playerId: string
): Promise<{ ok: boolean; claimedIds: string[]; attachments: MailAttachment[] } | null> {
  try {
    const res = await fetch('/api/mail/claim-all', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId }),
    });
    if (!res.ok) return null;
    return (await res.json()) as {
      ok: boolean;
      claimedIds: string[];
      attachments: MailAttachment[];
    };
  } catch {
    return null;
  }
}

export async function deleteMailOnServer(playerId: string, mailId: string): Promise<boolean> {
  try {
    const res = await fetch('/api/mail/delete', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId, mailId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function clearReadMailOnServer(playerId: string): Promise<boolean> {
  try {
    const res = await fetch('/api/mail/clear-read', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function sendModeratorMailOnServer(payload: {
  actorPlayerId: string;
  actorNickname: string;
  title: string;
  body: string;
  category: MailCategory;
  targetPlayerId: string;
  attachments: MailAttachment[];
}): Promise<{ ok: boolean; error?: string; mailId?: string }> {
  try {
    const res = await fetch('/api/mail/send', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string; mailId?: string };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor' };
  }
}

export async function setModeratorRoleOnServer(payload: {
  actorPlayerId: string;
  targetPlayerId: string;
  isModerator: boolean;
}): Promise<{ ok: boolean; error?: string; moderators?: string[] }> {
  try {
    const res = await fetch('/api/mail/moderators', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    return (await res.json()) as { ok: boolean; error?: string; moderators?: string[] };
  } catch {
    return { ok: false, error: 'Error de conexión con el servidor' };
  }
}
