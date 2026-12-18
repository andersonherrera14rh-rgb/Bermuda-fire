import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Coins,
  Crown,
  Crosshair,
  Diamond,
  GripHorizontal,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Shirt,
  Smile,
  Trophy,
  Unlock,
  X,
} from 'lucide-react';
import {
  CLASH_RANK_TIERS,
  COSMETIC_ITEMS,
  EMOTE_DEFS,
  RANK_TIERS,
  WEAPON_SKINS,
  WEAPONS,
  getClashRankInfo,
  getRankInfo,
} from '../game/constants';
import type { EmoteId, OwnerPlayerSnapshot, PlayerProfile } from '../game/types';
import {
  fetchOwnerPanelPlayers,
  ownerAdjustCurrencyOnServer,
  ownerModifyItemOnServer,
  ownerSetBanOnServer,
  ownerSetRankOnServer,
  ownerUpdateBadgesOnServer,
} from '../lib/ownerClient';
import { PlayerBadges } from './PlayerBadges';

interface OwnerFloatingPanelProps {
  profile: PlayerProfile;
  onSyncAfterAction: () => Promise<void>;
  onOpen?: () => void;
  externalOpen?: boolean;
  onExternalClose?: () => void;
  hideFloatingButton?: boolean;
}

type PanelTab = 'badges' | 'economy' | 'items';
type ItemSubTab = 'skin' | 'cosmetic' | 'emote';

export function OwnerFloatingPanel({
  profile,
  onSyncAfterAction,
  onOpen,
  externalOpen,
  onExternalClose,
  hideFloatingButton = false,
}: OwnerFloatingPanelProps) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = externalOpen !== undefined ? externalOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (externalOpen !== undefined) {
      if (!next) onExternalClose?.();
    } else {
      setInternalOpen(next);
    }
  };
  const [players, setPlayers] = useState<OwnerPlayerSnapshot[]>([]);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>(profile.playerId || '1000000002');
  const [tab, setTab] = useState<PanelTab>('badges');
  const [itemSubTab, setItemSubTab] = useState<ItemSubTab>('skin');
  const [itemFilter, setItemFilter] = useState('');
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Action draft states
  const [diamondAmount, setDiamondAmount] = useState('1000');
  const [goldAmount, setGoldAmount] = useState('5000');
  const [specialAmount, setSpecialAmount] = useState('50');
  const [brRankPointsDraft, setBrRankPointsDraft] = useState('1000');
  const [clashStarsDraft, setClashStarsDraft] = useState('0');
  const [levelDraft, setLevelDraft] = useState('1');
  const [banReasonDraft, setBanReasonDraft] = useState('Violación de las normas del servidor');
  const [directVerifiedId, setDirectVerifiedId] = useState('');

  // Draggable trigger button position
  const [btnPos, setBtnPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(12, window.innerWidth - 156) : 24,
    y: typeof window !== 'undefined' ? Math.max(64, window.innerHeight - 134) : 80,
  }));
  const btnDragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  // Draggable panel position
  const [panelPos, setPanelPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(16, Math.round((window.innerWidth - 720) / 2)) : 40,
    y: typeof window !== 'undefined' ? Math.max(24, Math.round((window.innerHeight - 540) / 2)) : 40,
  }));
  const panelDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const loadPlayers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchOwnerPanelPlayers(profile.playerId);
      if (res.ok) {
        setPlayers(res.players);
      } else if (res.error) {
        setFeedback({ ok: false, text: res.error });
      }
    } finally {
      setLoading(false);
    }
  }, [profile.playerId]);

  useEffect(() => {
    if (open) {
      void loadPlayers();
    }
  }, [open, loadPlayers]);

  const selectedPlayer = useMemo(
    () => players.find((p) => p.playerId === selectedPlayerId) ?? players[0] ?? null,
    [players, selectedPlayerId]
  );

  useEffect(() => {
    if (!selectedPlayer) return;
    setBrRankPointsDraft(String(selectedPlayer.rankPoints));
    setClashStarsDraft(String(selectedPlayer.clashStars));
    setLevelDraft(String(selectedPlayer.level));
    if (selectedPlayer.ban.reason) {
      setBanReasonDraft(selectedPlayer.ban.reason);
    }
  }, [selectedPlayer]);

  const filteredPlayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return players;
    return players.filter(
      (p) => p.playerId.includes(q) || p.nickname.toLowerCase().includes(q)
    );
  }, [players, searchQuery]);

  // Global drag listeners for button & panel
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (btnDragRef.current.active) {
        const dx = e.clientX - btnDragRef.current.startX;
        const dy = e.clientY - btnDragRef.current.startY;
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
          btnDragRef.current.moved = true;
        }
        setBtnPos({
          x: Math.max(8, Math.min(window.innerWidth - 136, btnDragRef.current.origX + dx)),
          y: Math.max(8, Math.min(window.innerHeight - 44, btnDragRef.current.origY + dy)),
        });
      }
      if (panelDragRef.current.active) {
        const dx = e.clientX - panelDragRef.current.startX;
        const dy = e.clientY - panelDragRef.current.startY;
        setPanelPos({
          x: Math.max(8, Math.min(window.innerWidth - 260, panelDragRef.current.origX + dx)),
          y: Math.max(8, Math.min(window.innerHeight - 120, panelDragRef.current.origY + dy)),
        });
      }
    };
    const onUp = () => {
      btnDragRef.current.active = false;
      panelDragRef.current.active = false;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  const applyServerPlayerUpdate = async (
    result: { ok: boolean; error?: string; player?: OwnerPlayerSnapshot },
    successMsg: string
  ) => {
    if (!result.ok || !result.player) {
      setFeedback({ ok: false, text: result.error || 'No se pudo completar la acción.' });
      return;
    }
    const updated = result.player;
    setPlayers((prev) => {
      const idx = prev.findIndex((p) => p.playerId === updated.playerId);
      if (idx === -1) return [...prev, updated];
      const next = [...prev];
      next[idx] = updated;
      return next;
    });
    setFeedback({ ok: true, text: successMsg });
    await onSyncAfterAction();
  };

  const handleToggleBadge = async (key: 'verified' | 'moderator' | 'owner') => {
    if (!selectedPlayer) return;
    setBusy(true);
    setFeedback(null);
    try {
      const nextVal = !selectedPlayer.badges[key];
      const res = await ownerUpdateBadgesOnServer({
        actorPlayerId: profile.playerId,
        targetPlayerId: selectedPlayer.playerId,
        [key]: nextVal,
      });
      const label = key === 'verified' ? '✅ Verificado' : key === 'moderator' ? 'M Moderador' : 'D Dueño';
      await applyServerPlayerUpdate(
        res,
        `${label} ${nextVal ? 'otorgado a' : 'retirado de'} ${selectedPlayer.nickname}.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDirectVerifiedById = async (rawTargetId: string, grant: boolean) => {
    const cleanId = rawTargetId.trim();
    if (!/^\d{4,16}$/.test(cleanId)) {
      setFeedback({ ok: false, text: 'Ingresa un ID numérico válido (ej: 1000000002).' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await ownerUpdateBadgesOnServer({
        actorPlayerId: profile.playerId,
        targetPlayerId: cleanId,
        verified: grant,
      });
      if (res.ok && res.player) {
        setSelectedPlayerId(res.player.playerId);
      }
      await applyServerPlayerUpdate(
        res,
        grant
          ? `✅ Verificado otorgado al ID ${cleanId}.`
          : `✅ Verificado retirado del ID ${cleanId}.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCurrencyAction = async (
    currency: 'diamonds' | 'gold' | 'evo_tokens' | 'christmas_crates' | 'luck_tickets',
    action: 'grant' | 'remove',
    rawAmount: number
  ) => {
    if (!selectedPlayer) return;
    const amount = Math.floor(rawAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      setFeedback({ ok: false, text: 'Ingresa una cantidad válida mayor a 0.' });
      return;
    }
    setBusy(true);
    setFeedback(null);
    try {
      const res = await ownerAdjustCurrencyOnServer({
        actorPlayerId: profile.playerId,
        targetPlayerId: selectedPlayer.playerId,
        currency,
        action,
        amount,
      });
      const curName =
        currency === 'diamonds'
          ? 'diamantes'
          : currency === 'gold'
            ? 'oro'
            : currency === 'evo_tokens'
              ? 'tokens evolutivos'
              : currency === 'christmas_crates'
                ? 'cajas navideñas'
                : 'tickets Luck';
      await applyServerPlayerUpdate(
        res,
        `${action === 'grant' ? 'Regalados' : 'Quitados'} ${amount.toLocaleString('es-ES')} ${curName} a ${selectedPlayer.nickname}.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleApplyRanks = async (fields: {
    rankPoints?: number;
    clashStars?: number;
    level?: number;
  }) => {
    if (!selectedPlayer) return;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await ownerSetRankOnServer({
        actorPlayerId: profile.playerId,
        targetPlayerId: selectedPlayer.playerId,
        ...fields,
      });
      await applyServerPlayerUpdate(res, `Rango actualizado para ${selectedPlayer.nickname}.`);
    } finally {
      setBusy(false);
    }
  };

  const handleItemToggle = async (
    itemType: ItemSubTab,
    itemId: string | EmoteId,
    currentlyOwned: boolean,
    label: string
  ) => {
    if (!selectedPlayer) return;
    setBusy(true);
    setFeedback(null);
    try {
      const action = currentlyOwned ? 'remove' : 'grant';
      const res = await ownerModifyItemOnServer({
        actorPlayerId: profile.playerId,
        targetPlayerId: selectedPlayer.playerId,
        itemType,
        itemId,
        action,
      });
      await applyServerPlayerUpdate(
        res,
        `${label} ${action === 'grant' ? 'regalado a' : 'quitado de'} ${selectedPlayer.nickname}.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBan = async () => {
    if (!selectedPlayer) return;
    const nextBanned = !selectedPlayer.ban.banned;
    setBusy(true);
    setFeedback(null);
    try {
      const res = await ownerSetBanOnServer({
        actorPlayerId: profile.playerId,
        targetPlayerId: selectedPlayer.playerId,
        banned: nextBanned,
        reason: banReasonDraft.trim(),
      });
      await applyServerPlayerUpdate(
        res,
        nextBanned
          ? `Cuenta ${selectedPlayer.playerId} baneada.`
          : `Cuenta ${selectedPlayer.playerId} desbaneada.`
      );
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    if (hideFloatingButton) return null;
    return (
      <button
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          btnDragRef.current = {
            active: true,
            moved: false,
            startX: e.clientX,
            startY: e.clientY,
            origX: btnPos.x,
            origY: btnPos.y,
          };
        }}
        onClick={(e) => {
          e.stopPropagation();
          if (btnDragRef.current.moved) return;
          onOpen?.();
          setOpen(true);
        }}
        style={{ left: btnPos.x, top: btnPos.y }}
        className="fixed z-[70] pointer-events-auto touch-none px-3 py-2 rounded-sm bg-gradient-to-r from-[#1f1308]/95 via-[#2a180a]/95 to-[#160e19]/95 hover:brightness-115 border border-amber-400/75 text-amber-300 shadow-[0_6px_22px_rgba(245,158,11,0.35)] flex items-center gap-1.5 text-xs font-display font-bold tracking-wide select-none cursor-grab active:cursor-grabbing"
        title="Panel Privado del Dueño (arrastra para mover)"
      >
        <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />
        <span>Panel Dueño</span>
      </button>
    );
  }

  const targetBrRank = selectedPlayer ? getRankInfo(selectedPlayer.rankPoints) : null;
  const targetClashRank = selectedPlayer ? getClashRankInfo(selectedPlayer.clashStars) : null;
  const queryLower = itemFilter.trim().toLowerCase();

  return (
    <div
      onClick={() => setOpen(false)}
      className="absolute inset-0 z-[70] pointer-events-auto flex items-center justify-center bg-black/70 p-4 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        className="w-[600px] max-w-[92%] h-[440px] max-h-[82%] min-h-0 shrink-0 rounded-sm bg-[#090d18]/98 border border-amber-400/60 shadow-[0_18px_50px_rgba(0,0,0,0.8)] flex flex-col overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5 bg-gradient-to-r from-[#1c1309] via-[#121726] to-[#1a0f18] border-b border-amber-400/35 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-display font-black text-sm tracking-wide text-amber-300 truncate">
              PANEL DEL DUEÑO
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadPlayers()}
              className="w-8 h-8 rounded-sm bg-white/8 hover:bg-white/15 border border-white/12 flex items-center justify-center text-slate-200"
              title="Actualizar jugadores"
              aria-label="Actualizar jugadores"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="h-8 px-2.5 rounded-sm bg-red-600/85 hover:bg-red-500 border border-red-300/60 flex items-center gap-1 text-white font-display font-bold text-xs shrink-0 transition-colors"
              aria-label="Cerrar panel del dueño"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Body Split: Players List + Controls */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          {/* Left Column: Registered Players */}
          <aside className="w-full sm:w-[190px] max-h-[120px] sm:max-h-none min-h-0 border-b sm:border-b-0 sm:border-r border-white/10 bg-[#070b14] p-2 flex flex-col gap-2 shrink-0 overflow-hidden">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar ID o nombre..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="flex-1 overflow-y-auto space-y-1.5 pr-0.5">
            {filteredPlayers.map((p) => {
              const active = p.playerId === selectedPlayer?.playerId;
              return (
                <button
                  key={p.playerId}
                  type="button"
                  onClick={() => {
                    setSelectedPlayerId(p.playerId);
                    setFeedback(null);
                  }}
                  className={`w-full text-left px-2.5 py-2 rounded-sm border transition-colors ${
                    active
                      ? 'bg-amber-500/18 border-amber-400 text-white'
                      : 'bg-[#0e1525] border-white/8 hover:bg-[#131d32] text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <span className="font-display font-bold text-xs truncate">{p.nickname}</span>
                      <PlayerBadges badges={p.badges} size="xs" />
                    </span>
                    {p.ban.banned && (
                      <span className="text-[9px] font-mono-hud font-bold text-red-400 shrink-0">
                        BAN
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10px] font-mono-hud text-slate-400 tabular-nums">
                    <span>ID {p.playerId}</span>
                    {p.playerId === profile.playerId && (
                      <span className="text-amber-300 font-semibold">Tú</span>
                    )}
                  </div>
                </button>
              );
            })}
            {filteredPlayers.length === 0 && (
              <div className="p-2.5 text-center text-xs text-slate-400 space-y-2">
                <div>Sin jugadores coincidentes.</div>
                {/^\d{4,16}$/.test(searchQuery.trim()) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDirectVerifiedById(searchQuery.trim(), true)}
                    className="w-full py-1.5 px-2 rounded-sm bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px]"
                  >
                    Dar ✅ al ID {searchQuery.trim()}
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Right Column: Target Controls */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#0b101d]">
          {!selectedPlayer ? (
            <div className="flex-1 flex items-center justify-center p-6 text-xs text-slate-400">
              Selecciona un jugador de la lista.
            </div>
          ) : (
            <>
              {/* Target Summary & Tabs */}
              <div className="px-4 py-3 border-b border-white/10 space-y-2.5 shrink-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display font-black text-base text-white">
                        {selectedPlayer.nickname}
                      </span>
                      <PlayerBadges badges={selectedPlayer.badges} size="md" />
                      {selectedPlayer.ban.banned && (
                        <span className="text-[11px] font-mono-hud font-bold text-red-400">
                          · CUENTA BANEADA
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono-hud text-slate-400 tabular-nums mt-0.5">
                      ID {selectedPlayer.playerId} · Nv.{selectedPlayer.level} ·{' '}
                      <span className="text-sky-300">
                        {selectedPlayer.diamonds.toLocaleString('es-ES')} 💎
                      </span>{' '}
                      ·{' '}
                      <span className="text-amber-300">
                        {selectedPlayer.gold.toLocaleString('es-ES')} Oro
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-black/40 p-1 rounded-sm border border-white/10">
                  <button
                    type="button"
                    onClick={() => setTab('badges')}
                    className={`flex-1 py-1.5 px-2.5 rounded-sm text-xs font-semibold transition-colors ${
                      tab === 'badges'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Insignias y Ban
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('economy')}
                    className={`flex-1 py-1.5 px-2.5 rounded-sm text-xs font-semibold transition-colors ${
                      tab === 'economy'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Diamantes y Rangos
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('items')}
                    className={`flex-1 py-1.5 px-2.5 rounded-sm text-xs font-semibold transition-colors ${
                      tab === 'items'
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Skins, Ropa y Emotes
                  </button>
                </div>
              </div>

              {/* Tab Content */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {feedback && (
                  <div
                    className={`p-2.5 rounded-sm border text-xs ${
                      feedback.ok
                        ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                        : 'bg-red-500/15 border-red-400/45 text-red-200'
                    }`}
                  >
                    {feedback.text}
                  </div>
                )}

                {tab === 'badges' && (
                  <div className="space-y-4">
                    {/* Quick Grant ✅ by Any Player ID */}
                    <div className="p-3 rounded-sm bg-sky-500/10 border border-sky-400/35 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-display font-bold uppercase tracking-wider text-sky-300">
                          Dar ✅ Verificado por ID
                        </span>
                        {profile.playerId && (
                          <button
                            type="button"
                            onClick={() => setDirectVerifiedId(profile.playerId)}
                            className="text-[10px] font-mono-hud px-2 py-0.5 rounded-sm bg-white/10 hover:bg-white/15 text-amber-200"
                          >
                            Usar mi ID ({profile.playerId})
                          </button>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={directVerifiedId}
                          onChange={(e) => setDirectVerifiedId(e.target.value.replace(/[^\d]/g, '').slice(0, 16))}
                          placeholder="Escribe cualquier ID (ej: 1000000002)..."
                          className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs font-mono-hud text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                        />
                        <button
                          type="button"
                          disabled={busy || !directVerifiedId.trim()}
                          onClick={() => void handleDirectVerifiedById(directVerifiedId, true)}
                          className="px-3 py-1.5 rounded-sm bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-display font-bold text-xs shrink-0"
                        >
                          Dar ✅
                        </button>
                        <button
                          type="button"
                          disabled={busy || !directVerifiedId.trim()}
                          onClick={() => void handleDirectVerifiedById(directVerifiedId, false)}
                          className="px-2.5 py-1.5 rounded-sm bg-white/10 hover:bg-red-500/30 disabled:opacity-45 text-slate-200 font-semibold text-xs shrink-0"
                        >
                          Quitar ✅
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <h4 className="text-xs font-display font-bold uppercase tracking-wider text-amber-300">
                        Asignar o Quitar Marcas a {selectedPlayer.nickname} (✅ · M · D)
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {/* Verified */}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleBadge('verified')}
                          className={`p-3 rounded-sm border text-left transition-colors ${
                            selectedPlayer.badges.verified
                              ? 'bg-sky-500/20 border-sky-400 text-white'
                              : 'bg-[#0f1628] border-white/12 text-slate-300 hover:bg-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5">
                              <PlayerBadges
                                badges={{ verified: true, moderator: false, owner: false }}
                                size="md"
                              />
                              <span className="text-xs">✅</span>
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-sm ${
                                selectedPlayer.badges.verified
                                  ? 'bg-red-500/25 text-red-200 border border-red-400/40'
                                  : 'bg-sky-500 text-slate-950'
                              }`}
                            >
                              {selectedPlayer.badges.verified ? 'Quitar ✅' : 'Dar ✅'}
                            </span>
                          </div>
                          <div className="mt-2 font-display font-bold text-xs">Verificado (✅)</div>
                          <div className="text-[10px] text-slate-400">
                            {selectedPlayer.badges.verified
                              ? 'Activo en perfil, lobby y partida'
                              : 'Toca para otorgar la ✅ al jugador'}
                          </div>
                        </button>

                        {/* Moderator */}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleBadge('moderator')}
                          className={`p-3 rounded-sm border text-left transition-colors ${
                            selectedPlayer.badges.moderator
                              ? 'bg-amber-500/20 border-amber-400 text-white'
                              : 'bg-[#0f1628] border-white/12 text-slate-300 hover:bg-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <PlayerBadges
                              badges={{ verified: false, moderator: true, owner: false }}
                              size="md"
                            />
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-sm ${
                                selectedPlayer.badges.moderator
                                  ? 'bg-red-500/25 text-red-200 border border-red-400/40'
                                  : 'bg-amber-500 text-slate-950'
                              }`}
                            >
                              {selectedPlayer.badges.moderator ? 'Quitar M' : 'Dar M'}
                            </span>
                          </div>
                          <div className="mt-2 font-display font-bold text-xs">Moderador (M)</div>
                          <div className="text-[10px] text-slate-400">
                            Insignia M y acceso de moderación
                          </div>
                        </button>

                        {/* Owner */}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleToggleBadge('owner')}
                          className={`p-3 rounded-sm border text-left transition-colors ${
                            selectedPlayer.badges.owner
                              ? 'bg-rose-500/20 border-rose-400 text-white'
                              : 'bg-[#0f1628] border-white/12 text-slate-300 hover:bg-white/8'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <PlayerBadges
                              badges={{ verified: false, moderator: false, owner: true }}
                              size="md"
                            />
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-sm ${
                                selectedPlayer.badges.owner
                                  ? 'bg-red-500/25 text-red-200 border border-red-400/40'
                                  : 'bg-rose-500 text-white'
                              }`}
                            >
                              {selectedPlayer.badges.owner ? 'Quitar D' : 'Dar D'}
                            </span>
                          </div>
                          <div className="mt-2 font-display font-bold text-xs">Dueño (D)</div>
                          <div className="text-[10px] text-slate-400">
                            Insignia D y rango máximo de dueño
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Account Ban Controls */}
                    <div className="p-3.5 rounded-sm bg-[#0f1628] border border-red-500/30 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Shield className="w-4 h-4 text-red-400" />
                          <span className="font-display font-bold text-xs uppercase tracking-wider text-red-300">
                            Suspensión / Baneo de Cuenta
                          </span>
                        </div>
                        <span
                          className={`text-[11px] font-mono-hud font-bold ${
                            selectedPlayer.ban.banned ? 'text-red-400' : 'text-emerald-400'
                          }`}
                        >
                          {selectedPlayer.ban.banned ? 'BANEADA' : 'ACTIVA'}
                        </span>
                      </div>

                      <input
                        type="text"
                        maxLength={140}
                        value={banReasonDraft}
                        onChange={(e) => setBanReasonDraft(e.target.value)}
                        placeholder="Motivo del baneo..."
                        className="w-full px-3 py-2 rounded-sm bg-black/45 border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-red-400"
                      />

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleToggleBan()}
                        className={`w-full py-2 px-3 rounded-sm font-display font-bold text-xs flex items-center justify-center gap-2 transition-colors ${
                          selectedPlayer.ban.banned
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                            : 'bg-red-600 hover:bg-red-500 text-white'
                        }`}
                      >
                        {selectedPlayer.ban.banned ? (
                          <>
                            <Unlock className="w-4 h-4" />
                            <span>Desbanear Cuenta</span>
                          </>
                        ) : (
                          <>
                            <Ban className="w-4 h-4" />
                            <span>Banear Cuenta</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}

                {tab === 'economy' && (
                  <div className="space-y-4">
                    {/* Diamonds & Gold */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-sm bg-[#0f1628] border border-white/12 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-sky-300">
                            <Diamond className="w-4 h-4" />
                            Diamantes
                          </span>
                          <span className="font-mono-hud font-bold tabular-nums text-white">
                            {selectedPlayer.diamonds.toLocaleString('es-ES')}
                          </span>
                        </div>

                        <input
                          type="number"
                          min={1}
                          max={10000000}
                          value={diamondAmount}
                          onChange={(e) => setDiamondAmount(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-sm bg-black/45 border border-white/15 text-xs font-mono-hud text-white"
                        />

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleCurrencyAction('diamonds', 'grant', Number(diamondAmount))
                            }
                            className="flex-1 py-1.5 px-2 rounded-sm bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Regalar
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleCurrencyAction('diamonds', 'remove', Number(diamondAmount))
                            }
                            className="flex-1 py-1.5 px-2 rounded-sm bg-red-600/85 hover:bg-red-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1"
                          >
                            <Minus className="w-3.5 h-3.5" />
                            Quitar
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {[100, 1000, 10000].map((val) => (
                            <button
                              key={val}
                              type="button"
                              disabled={busy}
                              onClick={() => void handleCurrencyAction('diamonds', 'grant', val)}
                              className="px-2 py-1 rounded-sm bg-white/8 hover:bg-sky-500/25 text-[10px] font-mono-hud text-sky-200"
                            >
                              +{val.toLocaleString('es-ES')}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="p-3 rounded-sm bg-[#0f1628] border border-white/12 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                            <Coins className="w-4 h-4" />
                            Oro
                          </span>
                          <span className="font-mono-hud font-bold tabular-nums text-white">
                            {selectedPlayer.gold.toLocaleString('es-ES')}
                          </span>
                        </div>

                        <input
                          type="number"
                          min={1}
                          max={10000000}
                          value={goldAmount}
                          onChange={(e) => setGoldAmount(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-sm bg-black/45 border border-white/15 text-xs font-mono-hud text-white"
                        />

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleCurrencyAction('gold', 'grant', Number(goldAmount))
                            }
                            className="flex-1 py-1.5 px-2 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Regalar
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleCurrencyAction('gold', 'remove', Number(goldAmount))
                            }
                            className="flex-1 py-1.5 px-2 rounded-sm bg-red-600/85 hover:bg-red-500 text-white font-bold text-xs inline-flex items-center justify-center gap-1"
                          >
                            <Minus className="w-3.5 h-3.5" />
                            Quitar
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {[1000, 5000, 25000].map((val) => (
                            <button
                              key={val}
                              type="button"
                              disabled={busy}
                              onClick={() => void handleCurrencyAction('gold', 'grant', val)}
                              className="px-2 py-1 rounded-sm bg-white/8 hover:bg-amber-500/25 text-[10px] font-mono-hud text-amber-200"
                            >
                              +{val.toLocaleString('es-ES')}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Evo Tokens & Luck Tickets */}
                    <div className="p-3 rounded-sm bg-[#0f1628] border border-cyan-400/25 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-display font-bold uppercase tracking-wider text-cyan-300">
                          Tokens Evo y Tickets Luck
                        </span>
                        <div className="flex items-center gap-2 font-mono-hud text-[10px] text-slate-300">
                          <span>Tokens: {selectedPlayer.evoTokens ?? 0}</span>
                          <span>Tickets: {selectedPlayer.luckTickets ?? 0}</span>
                        </div>
                      </div>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        value={specialAmount}
                        onChange={(e) => setSpecialAmount(e.target.value)}
                        className="w-full px-2.5 py-1.5 rounded-sm bg-black/45 border border-white/15 text-xs font-mono-hud text-white"
                      />
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(
                          [
                            { id: 'evo_tokens', label: 'Tokens Evo' },
                            { id: 'luck_tickets', label: 'Tickets Luck' },
                          ] as const
                        ).map((item) => (
                          <div key={item.id} className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleCurrencyAction(item.id, 'grant', Number(specialAmount))
                              }
                              className="flex-1 py-1.5 px-2 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-[10px]"
                            >
                              + {item.label}
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleCurrencyAction(item.id, 'remove', Number(specialAmount))
                              }
                              className="py-1.5 px-2 rounded-sm bg-red-600/85 hover:bg-red-500 text-white font-bold text-[10px]"
                            >
                              -
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Rank Controls */}
                    <div className="p-3 rounded-sm bg-[#0f1628] border border-white/12 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-display font-bold uppercase tracking-wider text-amber-300">
                        <Trophy className="w-4 h-4" />
                        <span>Cambiar Rangos y Nivel</span>
                      </div>

                      {/* BR Rank */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300">BR Clasificatoria</span>
                          {targetBrRank && (
                            <span style={{ color: targetBrRank.color }} className="font-bold">
                              {targetBrRank.name} ({selectedPlayer.rankPoints} pts)
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={
                              RANK_TIERS.slice()
                                .reverse()
                                .find((t) => Number(brRankPointsDraft) >= t.minPoints)?.minPoints ??
                              1000
                            }
                            onChange={(e) => setBrRankPointsDraft(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs text-white"
                          >
                            {RANK_TIERS.map((tier) => (
                              <option key={tier.name} value={tier.minPoints}>
                                {tier.name} ({tier.minPoints} pts)
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            max={25000}
                            value={brRankPointsDraft}
                            onChange={(e) => setBrRankPointsDraft(e.target.value)}
                            className="w-24 px-2 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs font-mono-hud text-white"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleApplyRanks({ rankPoints: Number(brRankPointsDraft) })
                            }
                            className="px-3 py-1.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0"
                          >
                            Aplicar
                          </button>
                        </div>
                      </div>

                      {/* Clash Squad Rank */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300">Duelo de Escuadras</span>
                          {targetClashRank && (
                            <span style={{ color: targetClashRank.color }} className="font-bold">
                              {targetClashRank.name} (★ {selectedPlayer.clashStars})
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={
                              CLASH_RANK_TIERS.slice()
                                .reverse()
                                .find((t) => Number(clashStarsDraft) >= t.minStars)?.minStars ?? 0
                            }
                            onChange={(e) => setClashStarsDraft(e.target.value)}
                            className="flex-1 px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs text-white"
                          >
                            {CLASH_RANK_TIERS.map((tier) => (
                              <option key={tier.name} value={tier.minStars}>
                                {tier.name} (★ {tier.minStars})
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={0}
                            max={500}
                            value={clashStarsDraft}
                            onChange={(e) => setClashStarsDraft(e.target.value)}
                            className="w-24 px-2 py-1.5 rounded-sm bg-black/50 border border-white/15 text-xs font-mono-hud text-white"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleApplyRanks({ clashStars: Number(clashStarsDraft) })
                            }
                            className="px-3 py-1.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shrink-0"
                          >
                            Aplicar
                          </button>
                        </div>
                      </div>

                      {/* Player Level */}
                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10">
                        <span className="text-xs text-slate-300">Nivel de cuenta (1-100)</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={levelDraft}
                            onChange={(e) => setLevelDraft(e.target.value)}
                            className="w-20 px-2 py-1 rounded-sm bg-black/50 border border-white/15 text-xs font-mono-hud text-white"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleApplyRanks({ level: Number(levelDraft) })}
                            className="px-3 py-1 rounded-sm bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs"
                          >
                            Cambiar Nivel
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {tab === 'items' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1 bg-black/40 p-1 rounded-sm border border-white/10">
                        <button
                          type="button"
                          onClick={() => setItemSubTab('skin')}
                          className={`px-2.5 py-1 rounded-sm text-xs font-semibold inline-flex items-center gap-1 ${
                            itemSubTab === 'skin'
                              ? 'bg-sky-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Crosshair className="w-3.5 h-3.5" />
                          Skins
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemSubTab('cosmetic')}
                          className={`px-2.5 py-1 rounded-sm text-xs font-semibold inline-flex items-center gap-1 ${
                            itemSubTab === 'cosmetic'
                              ? 'bg-sky-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Shirt className="w-3.5 h-3.5" />
                          Ropa / Objetos
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemSubTab('emote')}
                          className={`px-2.5 py-1 rounded-sm text-xs font-semibold inline-flex items-center gap-1 ${
                            itemSubTab === 'emote'
                              ? 'bg-sky-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          <Smile className="w-3.5 h-3.5" />
                          Emotes
                        </button>
                      </div>

                      <input
                        type="text"
                        value={itemFilter}
                        onChange={(e) => setItemFilter(e.target.value)}
                        placeholder="Filtrar..."
                        className="w-40 px-2.5 py-1 rounded-sm bg-black/45 border border-white/15 text-xs text-white placeholder:text-slate-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {itemSubTab === 'skin' &&
                        WEAPON_SKINS.filter(
                          (s) =>
                            !queryLower ||
                            s.name.toLowerCase().includes(queryLower) ||
                            WEAPONS[s.weaponId].name.toLowerCase().includes(queryLower)
                        ).map((skin) => {
                          const owned = selectedPlayer.ownedWeaponSkinIds.includes(skin.id);
                          return (
                            <div
                              key={skin.id}
                              className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                                owned
                                  ? 'bg-emerald-500/10 border-emerald-400/40'
                                  : 'bg-[#0f1628] border-white/10'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  style={{
                                    backgroundColor: skin.primaryColor,
                                    borderColor: skin.accentColor,
                                  }}
                                  className="w-7 h-7 rounded-sm border-2 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-xs text-white truncate">
                                    {skin.name}
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {WEAPONS[skin.weaponId].name} · {owned ? 'En inventario' : 'No obtenida'}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleItemToggle('skin', skin.id, owned, skin.name)
                                }
                                className={`px-2.5 py-1 rounded-sm text-[11px] font-bold shrink-0 ${
                                  owned
                                    ? 'bg-red-600/85 hover:bg-red-500 text-white'
                                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                }`}
                              >
                                {owned ? 'Quitar' : 'Regalar'}
                              </button>
                            </div>
                          );
                        })}

                      {itemSubTab === 'cosmetic' &&
                        COSMETIC_ITEMS.filter(
                          (c) =>
                            !queryLower ||
                            c.name.toLowerCase().includes(queryLower) ||
                            c.slot.toLowerCase().includes(queryLower)
                        ).map((item) => {
                          const owned = selectedPlayer.ownedCosmeticIds.includes(item.id);
                          return (
                            <div
                              key={item.id}
                              className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                                owned
                                  ? 'bg-emerald-500/10 border-emerald-400/40'
                                  : 'bg-[#0f1628] border-white/10'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  style={{
                                    backgroundColor: item.color,
                                    borderColor: item.accentColor ?? '#ffffff',
                                  }}
                                  className="w-7 h-7 rounded-sm border-2 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-xs text-white truncate">
                                    {item.name}
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {item.slot.toUpperCase()} · {owned ? 'En inventario' : 'No obtenido'}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleItemToggle('cosmetic', item.id, owned, item.name)
                                }
                                className={`px-2.5 py-1 rounded-sm text-[11px] font-bold shrink-0 ${
                                  owned
                                    ? 'bg-red-600/85 hover:bg-red-500 text-white'
                                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                }`}
                              >
                                {owned ? 'Quitar' : 'Regalar'}
                              </button>
                            </div>
                          );
                        })}

                      {itemSubTab === 'emote' &&
                        EMOTE_DEFS.filter(
                          (em) => !queryLower || em.name.toLowerCase().includes(queryLower)
                        ).map((em) => {
                          const owned = selectedPlayer.ownedEmoteIds.includes(em.id);
                          return (
                            <div
                              key={em.id}
                              className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                                owned
                                  ? 'bg-emerald-500/10 border-emerald-400/40'
                                  : 'bg-[#0f1628] border-white/10'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-7 h-7 rounded-sm bg-purple-600/40 border border-purple-300/60 flex items-center justify-center shrink-0">
                                  {owned ? (
                                    <Check className="w-4 h-4 text-emerald-300" />
                                  ) : (
                                    <Smile className="w-4 h-4 text-purple-200" />
                                  )}
                                </span>
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-xs text-white truncate">
                                    {em.name}
                                  </div>
                                  <div className="text-[10px] text-slate-400 truncate">
                                    {owned ? 'En inventario' : 'No obtenido'}
                                  </div>
                                </div>
                              </div>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  void handleItemToggle('emote', em.id, owned, em.name)
                                }
                                className={`px-2.5 py-1 rounded-sm text-[11px] font-bold shrink-0 ${
                                  owned
                                    ? 'bg-red-600/85 hover:bg-red-500 text-white'
                                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                }`}
                              >
                                {owned ? 'Quitar' : 'Regalar'}
                              </button>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
