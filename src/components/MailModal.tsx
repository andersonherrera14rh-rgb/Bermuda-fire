import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Coins,
  Crosshair,
  Diamond,
  Gift,
  Inbox,
  Mail,
  Megaphone,
  Package,
  Plus,
  Send,
  Shield,
  Smile,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { COSMETIC_ITEMS, EMOTE_DEFS, WEAPON_SKINS, WEAPONS } from '../game/constants';
import type {
  EmoteId,
  GameMailMessage,
  MailAttachment,
  MailCategory,
  PlayerProfile,
} from '../game/types';
import type { InboxStateResponse } from '../lib/mailClient';

interface MailModalProps {
  profile: PlayerProfile;
  inbox: InboxStateResponse | null;
  loading: boolean;
  onSelectMessage: (msg: GameMailMessage) => void;
  onClaimOne: (mailId: string) => Promise<void>;
  onClaimAll: () => Promise<void>;
  onDeleteOne: (mailId: string) => Promise<void>;
  onClearRead: () => Promise<void>;
  onSendMail: (payload: {
    title: string;
    body: string;
    category: MailCategory;
    targetPlayerId: string;
    attachments: MailAttachment[];
  }) => Promise<{ ok: boolean; error?: string }>;
  onToggleModerator: (targetPlayerId: string, isModerator: boolean) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

type MailTab = 'all' | 'update' | 'gift' | 'compose';

function formatMailDate(ts: number): string {
  const diffMs = Date.now() - ts;
  if (diffMs < 60_000) return 'Ahora';
  if (diffMs < 3_600_000) return `Hace ${Math.floor(diffMs / 60_000)}m`;
  if (diffMs < 86_400_000) return `Hace ${Math.floor(diffMs / 3_600_000)}h`;
  return new Date(ts).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
}

function getAttachmentVisual(att: MailAttachment): {
  subtitle: string;
  swatch?: string;
  accent?: string;
} {
  if (att.kind === 'diamonds') return { subtitle: 'Moneda Premium', swatch: '#0ea5e9' };
  if (att.kind === 'gold') return { subtitle: 'Moneda de Juego', swatch: '#f59e0b' };
  if (att.kind === 'weapon_skin') {
    const skin = WEAPON_SKINS.find((s) => s.id === att.weaponSkinId);
    const wep = WEAPONS[att.weaponId];
    return {
      subtitle: wep ? `Skin · ${wep.name}` : 'Skin de Arma',
      swatch: skin?.primaryColor ?? '#64748b',
      accent: skin?.accentColor ?? '#f59e0b',
    };
  }
  if (att.kind === 'cosmetic') {
    const item = COSMETIC_ITEMS.find((c) => c.id === att.cosmeticId);
    return {
      subtitle: item ? `Objeto · ${item.slot.toUpperCase()}` : 'Objeto Cosmético',
      swatch: item?.color ?? '#334155',
      accent: item?.accentColor ?? '#f59e0b',
    };
  }
  return { subtitle: 'Emote Exclusivo', swatch: '#7c3aed' };
}

export function MailModal({
  profile,
  inbox,
  loading,
  onSelectMessage,
  onClaimOne,
  onClaimAll,
  onDeleteOne,
  onClearRead,
  onSendMail,
  onToggleModerator,
  onClose,
}: MailModalProps) {
  const [tab, setTab] = useState<MailTab>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);

  // Moderator / Admin composer state
  const [compCategory, setCompCategory] = useState<MailCategory>('gift');
  const [compTargetMode, setCompTargetMode] = useState<'ALL' | 'SPECIFIC'>('ALL');
  const [compTargetId, setCompTargetId] = useState('');
  const [compTitle, setCompTitle] = useState('');
  const [compBody, setCompBody] = useState('');
  const [compAttachments, setCompAttachments] = useState<MailAttachment[]>([]);
  const [diamondDraft, setDiamondDraft] = useState('500');
  const [goldDraft, setGoldDraft] = useState('2000');
  const [skinDraft, setSkinDraft] = useState(WEAPON_SKINS[0]?.id ?? '');
  const [cosmeticDraft, setCosmeticDraft] = useState(COSMETIC_ITEMS[0]?.id ?? '');
  const [emoteDraft, setEmoteDraft] = useState<EmoteId>('cromatico_mp40');
  const [modTargetId, setModTargetId] = useState('');
  const [sendFeedback, setSendFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [modFeedback, setModFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const messages = inbox?.messages ?? [];
  const isModerator = Boolean(inbox?.isModerator);
  const isAdmin = Boolean(inbox?.isAdmin);
  const moderators = inbox?.moderators ?? [];
  const registeredPlayers = inbox?.registeredPlayers ?? [];

  const filteredMessages = useMemo(() => {
    if (tab === 'update') return messages.filter((m) => m.category === 'update');
    if (tab === 'gift') return messages.filter((m) => m.category === 'gift' || m.attachments.length > 0);
    return messages;
  }, [messages, tab]);

  useEffect(() => {
    if (tab === 'compose') return;
    if (filteredMessages.length === 0) {
      setSelectedId(null);
      return;
    }
    const stillVisible = filteredMessages.some((m) => m.id === selectedId);
    if (!stillVisible) {
      const first = filteredMessages[0];
      setSelectedId(first.id);
      if (!first.read) {
        onSelectMessage(first);
      }
    }
  }, [filteredMessages, selectedId, tab, onSelectMessage]);

  const activeMsg = useMemo(
    () => filteredMessages.find((m) => m.id === selectedId) ?? null,
    [filteredMessages, selectedId]
  );

  const unclaimedCount = inbox?.unclaimedCount ?? 0;
  const hasClearable = messages.some((m) => m.read && (m.attachments.length === 0 || m.claimed));

  const handleRowClick = (msg: GameMailMessage) => {
    setSelectedId(msg.id);
    onSelectMessage(msg);
  };

  const handleClaimSingle = async () => {
    if (!activeMsg || activeMsg.claimed || activeMsg.attachments.length === 0) return;
    setBusyAction(true);
    try {
      await onClaimOne(activeMsg.id);
    } finally {
      setBusyAction(false);
    }
  };

  const handleClaimAll = async () => {
    if (unclaimedCount === 0) return;
    setBusyAction(true);
    try {
      await onClaimAll();
    } finally {
      setBusyAction(false);
    }
  };

  const handleDeleteCurrent = async () => {
    if (!activeMsg) return;
    if (activeMsg.attachments.length > 0 && !activeMsg.claimed) return;
    setBusyAction(true);
    try {
      await onDeleteOne(activeMsg.id);
    } finally {
      setBusyAction(false);
    }
  };

  const handleClearRead = async () => {
    if (!hasClearable) return;
    setBusyAction(true);
    try {
      await onClearRead();
    } finally {
      setBusyAction(false);
    }
  };

  const addDiamondsAttachment = (amountVal: number) => {
    const amt = Math.max(1, Math.min(100000, Math.floor(amountVal)));
    if (!Number.isFinite(amt)) return;
    setCompAttachments((prev) => {
      const existingIdx = prev.findIndex((a) => a.kind === 'diamonds');
      if (existingIdx >= 0) {
        const next = [...prev];
        const prevAmt = (next[existingIdx] as Extract<MailAttachment, { kind: 'diamonds' }>).amount;
        const sum = Math.min(100000, prevAmt + amt);
        next[existingIdx] = { kind: 'diamonds', amount: sum, label: `${sum.toLocaleString('es-ES')} Diamantes` };
        return next;
      }
      return [...prev, { kind: 'diamonds', amount: amt, label: `${amt.toLocaleString('es-ES')} Diamantes` }];
    });
  };

  const addGoldAttachment = (amountVal: number) => {
    const amt = Math.max(1, Math.min(500000, Math.floor(amountVal)));
    if (!Number.isFinite(amt)) return;
    setCompAttachments((prev) => {
      const existingIdx = prev.findIndex((a) => a.kind === 'gold');
      if (existingIdx >= 0) {
        const next = [...prev];
        const prevAmt = (next[existingIdx] as Extract<MailAttachment, { kind: 'gold' }>).amount;
        const sum = Math.min(500000, prevAmt + amt);
        next[existingIdx] = { kind: 'gold', amount: sum, label: `${sum.toLocaleString('es-ES')} Oro` };
        return next;
      }
      return [...prev, { kind: 'gold', amount: amt, label: `${amt.toLocaleString('es-ES')} Oro` }];
    });
  };

  const addSkinAttachment = () => {
    const skin = WEAPON_SKINS.find((s) => s.id === skinDraft);
    if (!skin) return;
    setCompAttachments((prev) => {
      if (prev.some((a) => a.kind === 'weapon_skin' && a.weaponSkinId === skin.id)) return prev;
      return [
        ...prev,
        {
          kind: 'weapon_skin',
          weaponSkinId: skin.id,
          weaponId: skin.weaponId,
          label: skin.name,
        },
      ];
    });
  };

  const addCosmeticAttachment = () => {
    const item = COSMETIC_ITEMS.find((c) => c.id === cosmeticDraft);
    if (!item) return;
    setCompAttachments((prev) => {
      if (prev.some((a) => a.kind === 'cosmetic' && a.cosmeticId === item.id)) return prev;
      return [...prev, { kind: 'cosmetic', cosmeticId: item.id, label: item.name }];
    });
  };

  const addEmoteAttachment = () => {
    const em = EMOTE_DEFS.find((e) => e.id === emoteDraft);
    if (!em) return;
    setCompAttachments((prev) => {
      if (prev.some((a) => a.kind === 'emote' && a.emoteId === em.id)) return prev;
      return [...prev, { kind: 'emote', emoteId: em.id, label: em.name }];
    });
  };

  const handleSubmitCompose = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendFeedback(null);
    const target = compTargetMode === 'ALL' ? 'ALL' : compTargetId.trim();
    if (!compTitle.trim() || !compBody.trim()) {
      setSendFeedback({ ok: false, text: 'Escribe el asunto y el mensaje.' });
      return;
    }
    if (compTargetMode === 'SPECIFIC' && !/^\d{4,16}$/.test(target)) {
      setSendFeedback({ ok: false, text: 'Ingresa un ID de jugador numérico válido.' });
      return;
    }

    setBusyAction(true);
    try {
      const res = await onSendMail({
        title: compTitle.trim(),
        body: compBody.trim(),
        category: compAttachments.length > 0 ? 'gift' : compCategory,
        targetPlayerId: target,
        attachments: compAttachments,
      });
      if (res.ok) {
        setSendFeedback({
          ok: true,
          text:
            target === 'ALL'
              ? 'Correo enviado a todos los jugadores.'
              : `Correo enviado al jugador ID ${target}.`,
        });
        setCompTitle('');
        setCompBody('');
        setCompAttachments([]);
      } else {
        setSendFeedback({ ok: false, text: res.error || 'No se pudo enviar el correo.' });
      }
    } finally {
      setBusyAction(false);
    }
  };

  const handleGrantModerator = async (targetId: string, grant: boolean) => {
    setModFeedback(null);
    const clean = targetId.trim();
    if (!/^\d{4,16}$/.test(clean)) {
      setModFeedback({ ok: false, text: 'Ingresa un ID de jugador numérico válido.' });
      return;
    }
    setBusyAction(true);
    try {
      const res = await onToggleModerator(clean, grant);
      if (res.ok) {
        setModFeedback({
          ok: true,
          text: grant
            ? `ID ${clean} ahora tiene rango de Moderador.`
            : `Se quitó el rol de Moderador al ID ${clean}.`,
        });
        if (grant) setModTargetId('');
      } else {
        setModFeedback({ ok: false, text: res.error || 'No se pudo actualizar el rol.' });
      }
    } finally {
      setBusyAction(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 pointer-events-auto bg-[#070a12]/96 flex flex-col overflow-hidden select-none">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-white/10 bg-[#0b101d] shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <Mail className="w-5 h-5 text-amber-400 shrink-0" />
          <h2 className="font-display font-black text-lg sm:text-xl tracking-wide text-white whitespace-nowrap shrink-0">
            CORREO
          </h2>
          <span className="hidden sm:inline text-xs font-mono-hud text-slate-400 tabular-nums whitespace-nowrap">
            ID {profile.playerId} · {messages.length} mensajes
          </span>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-black/40 border border-white/10 rounded-sm overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('all')}
            className={`px-3 py-1.5 rounded-sm text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === 'all' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Todos
          </button>
          <button
            type="button"
            onClick={() => setTab('update')}
            className={`px-3 py-1.5 rounded-sm text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === 'update' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Actualizaciones
          </button>
          <button
            type="button"
            onClick={() => setTab('gift')}
            className={`px-3 py-1.5 rounded-sm text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === 'gift' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Regalos
          </button>
          {isModerator && (
            <button
              type="button"
              onClick={() => setTab('compose')}
              className={`px-3 py-1.5 rounded-sm text-xs font-semibold whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors ${
                tab === 'compose' ? 'bg-sky-500 text-slate-950' : 'text-sky-300 hover:text-white'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Enviar / Moderación</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {tab !== 'compose' && (
            <>
              <button
                type="button"
                disabled={busyAction || unclaimedCount === 0}
                onClick={handleClaimAll}
                className={`px-3.5 py-2 rounded-sm text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors ${
                  unclaimedCount > 0
                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    : 'bg-white/8 text-slate-500 cursor-not-allowed'
                }`}
              >
                Reclamar Todo {unclaimedCount > 0 ? `(${unclaimedCount})` : ''}
              </button>

              <button
                type="button"
                disabled={busyAction || !hasClearable}
                onClick={handleClearRead}
                className={`hidden sm:flex px-3 py-2 rounded-sm text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  hasClearable
                    ? 'bg-white/6 hover:bg-white/12 border-white/15 text-slate-200'
                    : 'bg-white/4 border-white/8 text-slate-500 cursor-not-allowed'
                }`}
              >
                Borrar Leídos
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 flex items-center justify-center text-white shrink-0"
            aria-label="Cerrar correo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      {tab !== 'compose' ? (
        <div className="flex-1 flex flex-col sm:flex-row overflow-hidden">
          {/* Left Message List */}
          <aside className="w-full sm:w-[36%] max-h-[38%] sm:max-h-none border-b sm:border-b-0 sm:border-r border-white/10 bg-[#090e1a] overflow-y-auto p-3 space-y-2">
            {loading && messages.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">Cargando bandeja de correo...</div>
            ) : filteredMessages.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <Inbox className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="text-sm font-semibold text-slate-300">Bandeja vacía</div>
                <div className="text-xs text-slate-500">
                  Aquí aparecerán los anuncios de actualizaciones y regalos enviados por moderadores.
                </div>
              </div>
            ) : (
              filteredMessages.map((msg) => {
                const selected = msg.id === activeMsg?.id;
                const hasUnclaimed = msg.attachments.length > 0 && !msg.claimed;
                return (
                  <button
                    key={msg.id}
                    type="button"
                    onClick={() => handleRowClick(msg)}
                    className={`w-full text-left p-3 rounded-sm border transition-colors ${
                      selected
                        ? 'bg-[#152038] border-amber-400/75 text-white'
                        : 'bg-[#0e1525] border-white/10 hover:bg-[#131d32] text-slate-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {msg.category === 'gift' || msg.attachments.length > 0 ? (
                          <Gift
                            className={`w-4 h-4 shrink-0 ${
                              hasUnclaimed ? 'text-amber-400' : 'text-slate-400'
                            }`}
                          />
                        ) : (
                          <Megaphone
                            className={`w-4 h-4 shrink-0 ${
                              !msg.read ? 'text-sky-400' : 'text-slate-400'
                            }`}
                          />
                        )}
                        <span className="font-display font-bold text-xs sm:text-sm truncate">
                          {msg.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono-hud text-slate-400 tabular-nums whitespace-nowrap shrink-0">
                        {formatMailDate(msg.createdAt)}
                      </span>
                    </div>

                    <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                      <span className="truncate">
                        {msg.senderName} · {msg.senderRole}
                      </span>
                      <span
                        className={`font-semibold whitespace-nowrap shrink-0 ${
                          hasUnclaimed
                            ? 'text-amber-300'
                            : !msg.read
                              ? 'text-sky-300'
                              : 'text-slate-500'
                        }`}
                      >
                        {hasUnclaimed
                          ? 'Regalo pendiente'
                          : !msg.read
                            ? 'Sin leer'
                            : msg.attachments.length > 0
                              ? 'Reclamado'
                              : 'Leído'}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </aside>

          {/* Right Detail Pane */}
          <main className="flex-1 bg-[#0b101d] overflow-y-auto p-4 sm:p-6">
            {!activeMsg ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-2 text-slate-400">
                <Mail className="w-10 h-10 text-slate-600" />
                <div className="text-sm font-semibold text-slate-300">Selecciona un correo</div>
                <div className="text-xs text-slate-500 max-w-sm">
                  Revisa avisos de nuevas versiones, notas del parche o reclama diamantes, skins y objetos enviados por moderadores.
                </div>
              </div>
            ) : (
              <div className="max-w-3xl space-y-5">
                <div className="border-b border-white/10 pb-4 space-y-2">
                  <h3 className="font-display font-black text-xl sm:text-2xl text-white">
                    {activeMsg.title}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                    <span className="text-slate-200 font-semibold">{activeMsg.senderName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activeMsg.senderRole}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {activeMsg.targetPlayerId === 'ALL'
                        ? 'Para: Todos los jugadores'
                        : `Para: ID ${activeMsg.targetPlayerId}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-hud tabular-nums">
                      {new Date(activeMsg.createdAt).toLocaleString('es-ES', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                </div>

                <div className="text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                  {activeMsg.body}
                </div>

                {/* Attachments Grid */}
                {activeMsg.attachments.length > 0 && (
                  <div className="pt-2 space-y-3 border-t border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-display font-bold uppercase tracking-wider text-amber-300">
                        Recompensas Adjuntas ({activeMsg.attachments.length})
                      </span>
                      <span className="text-xs text-slate-400">
                        {activeMsg.claimed ? 'Recompensa entregada en tu cuenta' : 'Listo para reclamar'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {activeMsg.attachments.map((att, idx) => {
                        const vis = getAttachmentVisual(att);
                        return (
                          <div
                            key={`${att.kind}_${idx}`}
                            className={`p-3 rounded-sm border flex items-center gap-3 ${
                              activeMsg.claimed
                                ? 'bg-white/4 border-white/10 opacity-75'
                                : 'bg-[#121a2d] border-amber-400/40'
                            }`}
                          >
                            <div
                              style={{
                                backgroundColor: vis.swatch,
                                borderColor: vis.accent ?? 'rgba(255,255,255,0.2)',
                              }}
                              className="w-10 h-10 rounded-sm border flex items-center justify-center shrink-0 text-white shadow"
                            >
                              {att.kind === 'diamonds' ? (
                                <Diamond className="w-5 h-5 fill-white" />
                              ) : att.kind === 'gold' ? (
                                <Coins className="w-5 h-5 text-slate-950" />
                              ) : att.kind === 'weapon_skin' ? (
                                <Crosshair className="w-5 h-5" />
                              ) : att.kind === 'emote' ? (
                                <Smile className="w-5 h-5" />
                              ) : (
                                <Package className="w-5 h-5" />
                              )}
                            </div>

                            <div className="min-w-0">
                              <div className="font-display font-bold text-xs sm:text-sm text-white truncate">
                                {att.label}
                              </div>
                              <div className="text-[11px] text-slate-400 truncate">{vis.subtitle}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Bottom Actions */}
                <div className="pt-3 flex flex-wrap items-center gap-3">
                  {activeMsg.attachments.length > 0 && (
                    <button
                      type="button"
                      disabled={busyAction || activeMsg.claimed}
                      onClick={handleClaimSingle}
                      className={`px-5 py-2.5 rounded-sm font-display font-bold text-sm flex items-center gap-2 transition-colors ${
                        activeMsg.claimed
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 cursor-default'
                          : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                      }`}
                    >
                      {activeMsg.claimed ? (
                        <>
                          <Check className="w-4 h-4" />
                          <span>Reclamado</span>
                        </>
                      ) : (
                        <>
                          <Gift className="w-4 h-4" />
                          <span>Reclamar Regalo</span>
                        </>
                      )}
                    </button>
                  )}

                  {(activeMsg.attachments.length === 0 || activeMsg.claimed) && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleDeleteCurrent}
                      className="px-4 py-2.5 rounded-sm bg-white/8 hover:bg-red-500/25 border border-white/12 hover:border-red-400/40 text-xs font-semibold text-slate-200 hover:text-red-200 flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Eliminar Correo</span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
      ) : (
        /* MODERATOR / ADMIN DISPATCH PANEL */
        <div className="flex-1 overflow-y-auto bg-[#090e1a] p-4 sm:p-6">
          <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
            <form
              onSubmit={handleSubmitCompose}
              className="lg:col-span-7 bg-[#0e1525] border border-white/12 rounded-sm p-4 sm:p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <h3 className="font-display font-bold text-base text-white">
                    Enviar Anuncio o Regalo a Jugadores
                  </h3>
                  <p className="text-xs text-slate-400">
                    Autorizado como {isAdmin ? 'Administrador Principal' : 'Moderador'} · ID {profile.playerId}
                  </p>
                </div>
                <Shield className="w-5 h-5 text-sky-400 shrink-0" />
              </div>

              {/* Category + Target */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 block">Tipo de correo</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCompCategory('update')}
                      className={`py-2 px-3 rounded-sm text-xs font-semibold border transition-colors ${
                        compCategory === 'update'
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-black/30 text-slate-300 border-white/12 hover:bg-white/8'
                      }`}
                    >
                      Actualización
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompCategory('gift')}
                      className={`py-2 px-3 rounded-sm text-xs font-semibold border transition-colors ${
                        compCategory === 'gift'
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-black/30 text-slate-300 border-white/12 hover:bg-white/8'
                      }`}
                    >
                      Regalo / Premios
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 block">Destinatario</label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setCompTargetMode('ALL')}
                      className={`py-2 px-3 rounded-sm text-xs font-semibold border transition-colors ${
                        compTargetMode === 'ALL'
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-black/30 text-slate-300 border-white/12 hover:bg-white/8'
                      }`}
                    >
                      Todos
                    </button>
                    <button
                      type="button"
                      onClick={() => setCompTargetMode('SPECIFIC')}
                      className={`py-2 px-3 rounded-sm text-xs font-semibold border transition-colors ${
                        compTargetMode === 'SPECIFIC'
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-black/30 text-slate-300 border-white/12 hover:bg-white/8'
                      }`}
                    >
                      Por ID
                    </button>
                  </div>
                </div>
              </div>

              {compTargetMode === 'SPECIFIC' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-300 block">
                    ID del Jugador Destinatario
                  </label>
                  <input
                    type="text"
                    value={compTargetId}
                    onChange={(e) => setCompTargetId(e.target.value)}
                    placeholder="Ej: 1000000002"
                    className="w-full px-3 py-2 rounded-sm bg-black/40 border border-white/15 text-sm font-mono-hud text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                  {registeredPlayers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {registeredPlayers.slice(0, 8).map((p) => (
                        <button
                          key={p.playerId}
                          type="button"
                          onClick={() => setCompTargetId(p.playerId)}
                          className="px-2 py-1 rounded-sm bg-white/8 hover:bg-sky-500/25 border border-white/12 text-[11px] font-mono-hud text-slate-200"
                        >
                          {p.nickname} · {p.playerId}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 block">Asunto</label>
                <input
                  type="text"
                  maxLength={90}
                  value={compTitle}
                  onChange={(e) => setCompTitle(e.target.value)}
                  placeholder="Ej: Notas del Parche · Regalo de Temporada"
                  className="w-full px-3 py-2 rounded-sm bg-black/40 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-300 block">Mensaje</label>
                <textarea
                  rows={4}
                  maxLength={1500}
                  value={compBody}
                  onChange={(e) => setCompBody(e.target.value)}
                  placeholder="Describe las novedades de la actualización o el mensaje de regalo..."
                  className="w-full px-3 py-2 rounded-sm bg-black/40 border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400 resize-none"
                />
              </div>

              {/* Queued Attachments */}
              <div className="space-y-2 border-t border-white/10 pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-300">
                    Regalos adjuntos ({compAttachments.length}/8)
                  </span>
                  {compAttachments.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCompAttachments([])}
                      className="text-xs text-slate-400 hover:text-red-300"
                    >
                      Limpiar adjuntos
                    </button>
                  )}
                </div>

                {compAttachments.length === 0 ? (
                  <div className="text-xs text-slate-500">
                    Sin regalos adjuntos (se enviará como anuncio informativo). Usa el panel derecho para adjuntar diamantes, skins u objetos.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {compAttachments.map((att, idx) => (
                      <div
                        key={`${att.kind}_${idx}`}
                        className="flex items-center gap-2 px-2.5 py-1.5 rounded-sm bg-black/40 border border-amber-400/40 text-xs text-white"
                      >
                        <span>{att.label}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setCompAttachments((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-slate-400 hover:text-red-300"
                          aria-label="Quitar regalo"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {sendFeedback && (
                <div
                  className={`p-2.5 rounded-sm border text-xs ${
                    sendFeedback.ok
                      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                      : 'bg-red-500/15 border-red-400/40 text-red-200'
                  }`}
                >
                  {sendFeedback.text}
                </div>
              )}

              <button
                type="submit"
                disabled={busyAction}
                className="w-full py-2.5 px-4 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="w-4 h-4" />
                <span>Enviar Correo</span>
              </button>
            </form>

            {/* Right Builder Column: Attach Rewards + Moderator Access */}
            <div className="lg:col-span-5 space-y-4">
              <div className="bg-[#0e1525] border border-white/12 rounded-sm p-4 space-y-3">
                <h4 className="font-display font-bold text-sm text-amber-300">
                  Adjuntar Diamantes, Skins y Objetos
                </h4>

                {/* Diamonds */}
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-300 block">Diamantes</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={100000}
                      value={diamondDraft}
                      onChange={(e) => setDiamondDraft(e.target.value)}
                      className="w-28 px-2.5 py-1.5 rounded-sm bg-black/40 border border-white/15 text-xs font-mono-hud text-white"
                    />
                    <button
                      type="button"
                      onClick={() => addDiamondsAttachment(Number(diamondDraft))}
                      className="px-3 py-1.5 rounded-sm bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar</span>
                    </button>
                    {[500, 1000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => addDiamondsAttachment(preset)}
                        className="px-2 py-1.5 rounded-sm bg-white/8 hover:bg-white/15 text-xs font-mono-hud text-sky-300"
                      >
                        +{preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gold */}
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-300 block">Oro</label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={500000}
                      value={goldDraft}
                      onChange={(e) => setGoldDraft(e.target.value)}
                      className="w-28 px-2.5 py-1.5 rounded-sm bg-black/40 border border-white/15 text-xs font-mono-hud text-white"
                    />
                    <button
                      type="button"
                      onClick={() => addGoldAttachment(Number(goldDraft))}
                      className="px-3 py-1.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Agregar</span>
                    </button>
                  </div>
                </div>

                {/* Weapon Skins */}
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-300 block">Skin de Arma</label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={skinDraft}
                      onChange={(e) => setSkinDraft(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs text-white"
                    >
                      {WEAPON_SKINS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({WEAPONS[s.weaponId]?.name ?? s.weaponId})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addSkinAttachment}
                      className="px-3 py-1.5 rounded-sm bg-white/12 hover:bg-white/20 text-xs font-semibold text-white shrink-0"
                    >
                      Añadir
                    </button>
                  </div>
                </div>

                {/* Cosmetics / Objects */}
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-300 block">Ropa, Tabla, Paracaídas o Alas</label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={cosmeticDraft}
                      onChange={(e) => setCosmeticDraft(e.target.value)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs text-white"
                    >
                      {COSMETIC_ITEMS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.slot})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addCosmeticAttachment}
                      className="px-3 py-1.5 rounded-sm bg-white/12 hover:bg-white/20 text-xs font-semibold text-white shrink-0"
                    >
                      Añadir
                    </button>
                  </div>
                </div>

                {/* Emotes */}
                <div className="space-y-1.5">
                  <label className="text-xs text-slate-300 block">Emote</label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={emoteDraft}
                      onChange={(e) => setEmoteDraft(e.target.value as EmoteId)}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs text-white"
                    >
                      {EMOTE_DEFS.map((em) => (
                        <option key={em.id} value={em.id}>
                          {em.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addEmoteAttachment}
                      className="px-3 py-1.5 rounded-sm bg-white/12 hover:bg-white/20 text-xs font-semibold text-white shrink-0"
                    >
                      Añadir
                    </button>
                  </div>
                </div>
              </div>

              {/* Moderator Management (Admins only) */}
              {isAdmin && (
                <div className="bg-[#0e1525] border border-white/12 rounded-sm p-4 space-y-3">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-sky-400" />
                    <h4 className="font-display font-bold text-sm text-white">
                      Equipo de Moderadores
                    </h4>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={modTargetId}
                      onChange={(e) => setModTargetId(e.target.value)}
                      placeholder="ID del jugador (ej: 1000000003)"
                      className="flex-1 px-2.5 py-1.5 rounded-sm bg-black/40 border border-white/15 text-xs font-mono-hud text-white"
                    />
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleGrantModerator(modTargetId, true)}
                      className="px-3 py-1.5 rounded-sm bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shrink-0"
                    >
                      Hacer Mod
                    </button>
                  </div>

                  {modFeedback && (
                    <div
                      className={`p-2 rounded-sm border text-xs ${
                        modFeedback.ok
                          ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
                          : 'bg-red-500/15 border-red-400/40 text-red-200'
                      }`}
                    >
                      {modFeedback.text}
                    </div>
                  )}

                  <div className="space-y-1.5">
                    {moderators.map((mid) => {
                      const isBuiltin = mid === '100000001' || mid === '1000000002';
                      return (
                        <div
                          key={mid}
                          className="flex items-center justify-between px-2.5 py-1.5 rounded-sm bg-black/35 border border-white/10 text-xs"
                        >
                          <span className="font-mono-hud text-slate-200">
                            ID {mid} · {isBuiltin ? 'Admin' : 'Moderador'}
                          </span>
                          {!isBuiltin && (
                            <button
                              type="button"
                              onClick={() => handleGrantModerator(mid, false)}
                              className="text-red-300 hover:text-red-200 text-[11px] font-semibold"
                            >
                              Quitar
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
