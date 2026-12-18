import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  Copy,
  RefreshCw,
  Search,
  Star,
  Swords,
  UserCheck,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import {
  CHARACTERS,
  COSMETIC_ITEMS,
  EMOTE_DEFS,
  SKILLS_CATALOG,
  WEAPON_SKINS,
  WEAPONS,
  getClashRankInfo,
  getRankInfo,
} from '../game/constants';
import type {
  BrTeamSize,
  CharacterId,
  CosmeticSlot,
  GameMode,
  PlayerLookupResponse,
  PlayerProfile,
  PublicPlayerProfile,
  SocialStateResponse,
  WeaponId,
} from '../game/types';
import { CHARACTER_AVATARS, resolvePublicAvatarUrl } from '../lib/avatars';
import {
  lookupPlayerById,
  removeFriendOnServer,
  respondFriendRequestOnServer,
  respondMatchInviteOnServer,
  sendFriendRequestOnServer,
  sendMatchInviteOnServer,
} from '../lib/socialClient';
import { PlayerBadges } from './PlayerBadges';

export type SocialModalTab = 'buscar' | 'amigos' | 'solicitudes';
type ProfileDetailTab = 'resumen' | 'equipamiento' | 'logros';

interface FriendsSearchModalProps {
  profile: PlayerProfile;
  selectedMode: GameMode;
  brTeamSize?: BrTeamSize;
  socialState: SocialStateResponse | null;
  socialLoading: boolean;
  initialTab?: SocialModalTab;
  initialSearchId?: string;
  onRefreshSocial: () => Promise<void> | void;
  onInvitedBrTeamSize?: (size: BrTeamSize) => void;
  onAcceptMatchInvite: (
    mode: GameMode,
    fromNickname: string,
    options?: { teamSize?: BrTeamSize; joinedParty?: boolean }
  ) => void;
  onOpenOwnProfile: () => void;
  onCancelEmote: () => void;
  onClose: () => void;
}

const MODE_LABELS: Record<GameMode, { short: string; full: string }> = {
  br_bermuda: { short: 'BR', full: 'BR Clasificatoria' },
  clash_squad: { short: 'Duelo', full: 'Duelo de Escuadras' },
  training: { short: 'Entren.', full: 'Entrenamiento' },
};

const SLOT_LABELS: Record<CosmeticSlot, string> = {
  mask: 'Máscara',
  shirt: 'Camisa',
  pants: 'Pantalón',
  shoes: 'Calzado',
  wings: 'Alas',
  board: 'Tabla',
  parachute: 'Paracaídas',
  backpack: 'Mochila',
  entrance: 'Entrada',
};

const RARITY_LABELS: Record<'rare' | 'epic' | 'legendary', { label: string; color: string }> = {
  rare: { label: 'Raro', color: 'text-sky-300' },
  epic: { label: 'Épico', color: 'text-purple-300' },
  legendary: { label: 'Legendario', color: 'text-amber-300' },
};

function formatRelativeTime(timestamp: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return 'sin actividad reciente';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'hace unos segundos';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin} min`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `hace ${diffHr} h`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return 'ayer';
  if (diffDays < 30) return `hace ${diffDays} días`;
  return new Date(timestamp).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatShortDate(timestamp?: number): string {
  if (!timestamp || !Number.isFinite(timestamp)) return '';
  return new Date(timestamp).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function PlayerAvatar({
  subject,
  nickname,
  sizeClass,
  borderClass = 'border-white/15',
}: {
  subject: {
    selectedCharacter: CharacterId;
    avatarId?: CharacterId | 'google' | 'facebook';
    avatarUrl?: string;
  };
  nickname: string;
  sizeClass: string;
  borderClass?: string;
}) {
  const [failed, setFailed] = useState(false);
  const url = resolvePublicAvatarUrl(subject);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  return (
    <div
      className={`relative ${sizeClass} rounded-sm overflow-hidden border ${borderClass} bg-[#141c30] flex items-center justify-center shrink-0`}
    >
      {!failed ? (
        <img
          src={url}
          alt={`Avatar de ${nickname}`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="font-display font-bold text-amber-300 text-sm">
          {nickname.slice(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );
}

function buildAchievements(player: PublicPlayerProfile) {
  const ownedSkins = player.ownedWeaponSkinIds ?? [];
  const hasChromatic = ownedSkins.includes('skin_mp40_cromatica');
  return [
    {
      id: 'first_booyah',
      title: 'Primer Booyah',
      description: 'Gana la primera partida en cualquier modo competitivo.',
      current: Math.min(1, player.booyahs),
      target: 1,
      unlocked: player.booyahs >= 1,
    },
    {
      id: 'veteran_10',
      title: 'Veterano de Bermuda',
      description: 'Completa 10 partidas en la isla.',
      current: Math.min(10, player.matches),
      target: 10,
      unlocked: player.matches >= 10,
    },
    {
      id: 'booyah_5',
      title: 'Campeón Imparable',
      description: 'Acumula 5 victorias Booyah.',
      current: Math.min(5, player.booyahs),
      target: 5,
      unlocked: player.booyahs >= 5,
    },
    {
      id: 'kills_25',
      title: 'Cazador de Élite',
      description: 'Consigue 25 eliminaciones totales en combate.',
      current: Math.min(25, player.totalKills),
      target: 25,
      unlocked: player.totalKills >= 25,
    },
    {
      id: 'kills_100',
      title: 'Leyenda Letal',
      description: 'Alcanza 100 eliminaciones totales.',
      current: Math.min(100, player.totalKills),
      target: 100,
      unlocked: player.totalKills >= 100,
    },
    {
      id: 'rank_gold',
      title: 'Ascenso a Oro',
      description: 'Alcanza 2,000 puntos en BR Clasificatoria.',
      current: Math.min(2000, player.rankPoints),
      target: 2000,
      unlocked: player.rankPoints >= 2000,
    },
    {
      id: 'skins_3',
      title: 'Coleccionista de Arsenal',
      description: 'Obtén 3 skins de armas diferentes.',
      current: Math.min(3, ownedSkins.length),
      target: 3,
      unlocked: ownedSkins.length >= 3,
    },
    {
      id: 'chromatic_evo',
      title: 'Furia Cromática',
      description: 'Consigue la MP40 Cromática en el arsenal.',
      current: hasChromatic ? 1 : 0,
      target: 1,
      unlocked: hasChromatic,
    },
  ];
}

export function FriendsSearchModal({
  profile,
  selectedMode,
  brTeamSize = 'duo',
  socialState,
  socialLoading,
  initialTab = 'buscar',
  initialSearchId = '',
  onRefreshSocial,
  onInvitedBrTeamSize,
  onAcceptMatchInvite,
  onOpenOwnProfile,
  onCancelEmote,
  onClose,
}: FriendsSearchModalProps) {
  const [tab, setTab] = useState<SocialModalTab>(initialTab);
  const [detailTab, setDetailTab] = useState<ProfileDetailTab>('resumen');
  const [queryId, setQueryId] = useState(initialSearchId);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [lookup, setLookup] = useState<PlayerLookupResponse | null>(null);
  const [inviteMode, setInviteMode] = useState<GameMode>(selectedMode);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [recentIds, setRecentIds] = useState<Array<{ playerId: string; nickname: string }>>([]);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const prevTabRef = useRef(tab);
  useEffect(() => {
    if (prevTabRef.current !== tab) {
      prevTabRef.current = tab;
      onCancelEmote();
      setConfirmRemoveId(null);
    }
  }, [tab, onCancelEmote]);

  useEffect(() => {
    setInviteMode(selectedMode);
  }, [selectedMode]);

  const runSearch = useCallback(
    async (rawId: string, opts: { switchToSearchTab?: boolean; keepFeedback?: boolean } = {}) => {
      const cleanId = rawId.replace(/\D+/g, '').slice(0, 16);
      setQueryId(cleanId);
      if (opts.switchToSearchTab) setTab('buscar');
      if (!opts.keepFeedback) setFeedback(null);
      setConfirmRemoveId(null);

      if (!/^\d{4,16}$/.test(cleanId)) {
        setLookup(null);
        setSearchError('Ingresa un ID numérico válido (4 a 16 dígitos).');
        return;
      }

      setSearching(true);
      setSearchError(null);
      const res = await lookupPlayerById(cleanId, profile.playerId);
      setSearching(false);

      if (!res.ok || !res.player) {
        setLookup(null);
        setSearchError(res.error || 'No se encontró ningún jugador con ese ID.');
        return;
      }

      setLookup(res);
      setDetailTab('resumen');
      if (res.outgoingInvite?.mode) {
        setInviteMode(res.outgoingInvite.mode);
      }
      setRecentIds((prev) => {
        const filtered = prev.filter((item) => item.playerId !== res.player!.playerId);
        return [{ playerId: res.player!.playerId, nickname: res.player!.nickname }, ...filtered].slice(
          0,
          5
        );
      });
    },
    [profile.playerId]
  );

  useEffect(() => {
    if (initialSearchId && /^\d{4,16}$/.test(initialSearchId.trim())) {
      void runSearch(initialSearchId, { switchToSearchTab: true });
    }
  }, [initialSearchId, runSearch]);

  const copyIdValue = (value: string, key: string) => {
    if (!value) return;
    void navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((curr) => (curr === key ? null : curr));
    }, 1600);
  };

  const refreshAfterMutation = useCallback(
    async (targetIdToReload?: string) => {
      await Promise.resolve(onRefreshSocial());
      const activeId = targetIdToReload ?? lookup?.player?.playerId;
      if (activeId && /^\d{4,16}$/.test(activeId)) {
        const updated = await lookupPlayerById(activeId, profile.playerId);
        if (updated.ok && updated.player) {
          setLookup(updated);
        }
      }
    },
    [lookup?.player?.playerId, onRefreshSocial, profile.playerId]
  );

  const handleSendFriendRequest = async (targetId: string) => {
    if (!profile.playerId || busyKey) return;
    setBusyKey(`fr:${targetId}`);
    setFeedback(null);
    const res = await sendFriendRequestOnServer(profile.playerId, targetId);
    setBusyKey(null);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'No se pudo enviar la solicitud.' });
      return;
    }
    setFeedback({ ok: true, text: res.message || 'Solicitud de amistad enviada.' });
    await refreshAfterMutation(targetId);
  };

  const handleRespondFriend = async (
    requestId: string,
    action: 'accept' | 'decline' | 'cancel',
    targetId?: string
  ) => {
    if (!profile.playerId || busyKey) return;
    setBusyKey(`fresp:${requestId}`);
    setFeedback(null);
    const res = await respondFriendRequestOnServer(profile.playerId, requestId, action);
    setBusyKey(null);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'No se pudo procesar la solicitud.' });
      return;
    }
    setFeedback({ ok: true, text: res.message || 'Solicitud actualizada.' });
    await refreshAfterMutation(targetId);
  };

  const handleRemoveFriend = async (targetId: string) => {
    if (!profile.playerId || busyKey) return;
    setBusyKey(`frem:${targetId}`);
    setFeedback(null);
    setConfirmRemoveId(null);
    const res = await removeFriendOnServer(profile.playerId, targetId);
    setBusyKey(null);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'No se pudo eliminar al amigo.' });
      return;
    }
    setFeedback({ ok: true, text: res.message || 'Amigo eliminado.' });
    await refreshAfterMutation(targetId);
  };

  const handleSendInvite = async (targetId: string, mode: GameMode) => {
    if (!profile.playerId || busyKey) return;
    setBusyKey(`inv:${targetId}`);
    setFeedback(null);
    const partySize = socialState?.party?.teamSize;
    const targetTeamSize: BrTeamSize | undefined =
      mode === 'br_bermuda'
        ? partySize ?? (brTeamSize === 'squad' ? 'squad' : 'duo')
        : undefined;
    const res = await sendMatchInviteOnServer(profile.playerId, targetId, mode, targetTeamSize);
    setBusyKey(null);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'No se pudo enviar la invitación.' });
      return;
    }
    if (mode === 'br_bermuda' && res.teamSize && res.teamSize !== 'solo') {
      onInvitedBrTeamSize?.(res.teamSize);
    }
    setFeedback({ ok: true, text: res.message || 'Solicitud de partida enviada.' });
    await refreshAfterMutation(targetId);
  };

  const handleRespondInvite = async (
    inviteId: string,
    action: 'accept' | 'decline' | 'cancel',
    fallbackMode?: GameMode,
    targetId?: string
  ) => {
    if (!profile.playerId || busyKey) return;
    setBusyKey(`iresp:${inviteId}`);
    setFeedback(null);
    const res = await respondMatchInviteOnServer(profile.playerId, inviteId, action);
    setBusyKey(null);
    if (!res.ok) {
      setFeedback({ ok: false, text: res.error || 'No se pudo responder la invitación.' });
      return;
    }
    if (action === 'accept') {
      await Promise.resolve(onRefreshSocial());
      onAcceptMatchInvite(res.mode ?? fallbackMode ?? selectedMode, res.fromNickname ?? 'Jugador', {
        teamSize: res.teamSize,
        joinedParty: res.joinedParty,
      });
      return;
    }
    setFeedback({ ok: true, text: res.message || 'Invitación actualizada.' });
    await refreshAfterMutation(targetId);
  };

  const friends = socialState?.friends ?? [];
  const incomingFriendRequests = socialState?.incomingFriendRequests ?? [];
  const outgoingFriendRequests = socialState?.outgoingFriendRequests ?? [];
  const incomingMatchInvites = socialState?.incomingMatchInvites ?? [];
  const outgoingMatchInvites = socialState?.outgoingMatchInvites ?? [];
  const partyMemberIds = useMemo(
    () => new Set((socialState?.party?.members ?? []).map((m) => m.playerId)),
    [socialState?.party]
  );
  const totalIncomingCount = incomingFriendRequests.length + incomingMatchInvites.length;

  const outgoingInviteByPlayer = useMemo(() => {
    const map = new Map<string, (typeof outgoingMatchInvites)[number]>();
    for (const inv of outgoingMatchInvites) {
      map.set(inv.toPlayerId, inv);
    }
    return map;
  }, [outgoingMatchInvites]);

  const foundPlayer = lookup?.player ?? null;
  const relation = lookup?.relation ?? 'none';

  const playerComputed = useMemo(() => {
    if (!foundPlayer) return null;
    const rank = getRankInfo(foundPlayer.rankPoints);
    const clashRank = getClashRankInfo(foundPlayer.clashStars ?? 0);
    const activeChar = CHARACTERS[foundPlayer.selectedCharacter] ?? CHARACTERS.kelly;
    const winRate =
      foundPlayer.matches > 0 ? Math.round((foundPlayer.booyahs / foundPlayer.matches) * 100) : 0;
    const deaths = Math.max(1, foundPlayer.matches - foundPlayer.booyahs);
    const kdRatio =
      foundPlayer.matches > 0 ? (foundPlayer.totalKills / deaths).toFixed(2) : '0.00';
    const xpProgress = Math.min(100, Math.max(4, (foundPlayer.xp / 1000) * 100));
    const ownedSkins = WEAPON_SKINS.filter((s) => foundPlayer.ownedWeaponSkinIds.includes(s.id));
    const ownedCosmetics = COSMETIC_ITEMS.filter((c) => foundPlayer.ownedCosmeticIds.includes(c.id));
    const unlockedEmotes = EMOTE_DEFS.filter(
      (e) => e.source === 'starter' || foundPlayer.ownedEmoteIds.includes(e.id)
    );
    const achievements = buildAchievements(foundPlayer);
    const unlockedAchievements = achievements.filter((a) => a.unlocked).length;
    return {
      rank,
      clashRank,
      activeChar,
      winRate,
      kdRatio,
      xpProgress,
      ownedSkins,
      ownedCosmetics,
      unlockedEmotes,
      achievements,
      unlockedAchievements,
    };
  }, [foundPlayer]);

  return (
    <div className="absolute inset-0 z-40 pointer-events-auto bg-[#070b14]/94 backdrop-blur-md flex flex-col overflow-hidden select-none text-slate-100">
      {/* TOP BAR */}
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 bg-[#0a0f1c]/95 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 text-xs font-display font-bold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-amber-400"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>
          <span className="font-display font-bold tracking-wide text-sm sm:text-base text-white whitespace-nowrap shrink-0">
            Jugadores y Amigos
          </span>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-white/5 p-1 rounded-sm border border-white/10 overflow-x-auto">
          {(
            [
              { id: 'buscar', label: 'Buscar por ID', count: 0 },
              { id: 'amigos', label: 'Amigos', count: friends.length },
              { id: 'solicitudes', label: 'Solicitudes', count: totalIncomingCount },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-amber-400 ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white hover:bg-white/8'
                }`}
              >
                <span>{item.label}</span>
                {item.count > 0 && (
                  <span
                    className={`font-mono-hud tabular-nums text-[11px] ${
                      active
                        ? 'text-slate-950/85'
                        : item.id === 'solicitudes'
                          ? 'text-amber-300'
                          : 'text-slate-400'
                    }`}
                  >
                    ({item.count})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Own ID + Refresh + Close */}
        <div className="flex items-center gap-2 shrink-0">
          {profile.playerId && (
            <button
              type="button"
              onClick={() => copyIdValue(profile.playerId, 'self')}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-white/5 hover:bg-white/12 border border-white/10 text-xs font-mono-hud tabular-nums text-slate-200 transition-colors"
              title="Copiar tu ID"
            >
              <span className="text-slate-400">Tu ID:</span>
              <span className="text-sky-300 font-semibold">{profile.playerId}</span>
              {copiedKey === 'self' ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => void refreshAfterMutation()}
            disabled={socialLoading}
            className="w-8 h-8 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 flex items-center justify-center text-slate-200 transition-colors shrink-0 disabled:opacity-50"
            aria-label="Actualizar"
            title="Actualizar"
          >
            <RefreshCw className={`w-4 h-4 ${socialLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 flex items-center justify-center text-slate-200 transition-colors shrink-0"
            aria-label="Cerrar panel de jugadores"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* BODY */}
      <div className="flex-1 flex flex-col overflow-hidden p-4 gap-4 max-w-[1360px] w-full mx-auto">
        {feedback && (
          <div
            role="status"
            className={`px-3.5 py-2 rounded-sm border text-xs font-medium flex items-center justify-between gap-3 shrink-0 ${
              feedback.ok
                ? 'bg-emerald-950/60 border-emerald-400/35 text-emerald-200'
                : 'bg-red-950/60 border-red-400/35 text-red-200'
            }`}
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              className="text-current opacity-70 hover:opacity-100"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* TAB 1: SEARCH BY ID */}
        {tab === 'buscar' && (
          <div className="flex-1 flex flex-col gap-4 overflow-hidden">
            {/* Search Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(queryId);
              }}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0"
            >
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={searchInputRef}
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={16}
                  value={queryId}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D+/g, '').slice(0, 16);
                    setQueryId(digits);
                    if (searchError) setSearchError(null);
                  }}
                  placeholder="Ingresa el ID del jugador (ej. 100000001 o 1000000002)"
                  className="w-full h-10 pl-9 pr-9 rounded-sm bg-[#0d1322] border border-white/15 focus:border-amber-400 text-sm font-mono-hud tabular-nums text-white placeholder:text-slate-500 outline-none select-text transition-colors"
                />
                {queryId && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryId('');
                      setSearchError(null);
                      searchInputRef.current?.focus();
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                    aria-label="Limpiar búsqueda"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={searching || queryId.length < 4}
                className="h-10 px-5 rounded-sm bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs tracking-wide inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
              >
                <Search className="w-4 h-4" />
                <span>{searching ? 'Buscando...' : 'Buscar'}</span>
              </button>
            </form>

            {searchError && (
              <div className="px-4 py-3 rounded-sm bg-[#0d1322] border border-red-400/35 text-xs text-red-200 shrink-0">
                {searchError}
              </div>
            )}

            {/* Empty / Initial State */}
            {!foundPlayer && !searching && (
              <div className="flex-1 rounded-sm bg-[#0d1322] border border-white/10 p-6 flex flex-col items-center justify-center text-center gap-4 overflow-y-auto">
                <div className="space-y-1.5 max-w-md">
                  <h2 className="font-display font-bold text-lg text-white">
                    Encuentra a cualquier jugador por su ID
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                    Escribe el número de identificación exacto para ver su perfil completo, rangos,
                    estadísticas, equipamiento y logros. Desde ahí podrás agregarlo como amigo o
                    invitarlo a jugar una partida.
                  </p>
                </div>

                {profile.playerId && (
                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-xs text-slate-300">
                    <span className="font-mono-hud tabular-nums">
                      Tu ID actual: <strong className="text-sky-300">{profile.playerId}</strong>
                    </span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => copyIdValue(profile.playerId, 'empty_self')}
                      className="text-amber-300 hover:text-amber-200 font-semibold underline underline-offset-2"
                    >
                      {copiedKey === 'empty_self' ? 'ID copiado' : 'Copiar para compartir'}
                    </button>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => void runSearch(profile.playerId)}
                      className="text-slate-200 hover:text-white font-semibold underline underline-offset-2"
                    >
                      Ver mi perfil público
                    </button>
                  </div>
                )}

                {recentIds.length > 0 && (
                  <div className="pt-4 mt-2 border-t border-white/10 w-full max-w-md space-y-2">
                    <div className="text-xs text-slate-400">Búsquedas recientes</div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {recentIds.map((item) => (
                        <button
                          key={item.playerId}
                          type="button"
                          onClick={() => void runSearch(item.playerId)}
                          className="px-3 py-1.5 rounded-sm bg-white/6 hover:bg-white/14 border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                        >
                          <span className="font-semibold text-white">{item.nickname}</span>
                          <span className="font-mono-hud tabular-nums text-sky-300">
                            {item.playerId}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Loading Skeleton */}
            {searching && !foundPlayer && (
              <div className="flex-1 rounded-sm bg-[#0d1322] border border-white/10 p-6 flex items-center justify-center text-xs font-mono-hud text-slate-400">
                Consultando perfil del jugador...
              </div>
            )}

            {/* FOUND PLAYER FULL PROFILE */}
            {foundPlayer && playerComputed && (
              <div className="flex-1 flex flex-row gap-4 overflow-hidden min-h-0">
                {/* LEFT COLUMN: Identity, Ranks & Social Action Buttons */}
                <aside className="w-[270px] sm:w-[310px] shrink-0 bg-[#0d1322] border border-white/10 rounded-sm p-4 flex flex-col justify-between overflow-y-auto gap-4">
                  <div className="space-y-4">
                    <div className="flex items-start gap-3">
                      <PlayerAvatar
                        subject={foundPlayer}
                        nickname={foundPlayer.nickname}
                        sizeClass="w-20 h-20"
                        borderClass="border-2 border-amber-400/80"
                      />
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h2 className="font-display font-bold text-base text-white truncate">
                            {foundPlayer.nickname}
                          </h2>
                          <PlayerBadges badges={foundPlayer.badges} size="md" />
                        </div>

                        <div className="text-xs font-mono-hud tabular-nums text-slate-300 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="text-amber-300 font-semibold">
                            Nivel {foundPlayer.level}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{playerComputed.activeChar.name}</span>
                        </div>

                        <div
                          className={`text-xs ${
                            foundPlayer.banned
                              ? 'text-red-400 font-semibold'
                              : foundPlayer.isOnline
                                ? 'text-emerald-300 font-semibold'
                                : 'text-slate-400'
                          }`}
                        >
                          {foundPlayer.banned
                            ? 'Cuenta suspendida'
                            : foundPlayer.isOnline
                              ? 'En línea ahora'
                              : `Activo ${formatRelativeTime(foundPlayer.lastSeenAt)}`}
                        </div>

                        {/* XP Bar */}
                        <div className="space-y-0.5 pt-0.5">
                          <div className="h-1.5 rounded-sm bg-white/10 overflow-hidden">
                            <div
                              style={{ width: `${playerComputed.xpProgress}%` }}
                              className="h-full bg-amber-400"
                            />
                          </div>
                          <div className="text-[11px] font-mono-hud tabular-nums text-slate-400">
                            {foundPlayer.xp} / 1000 XP
                          </div>
                        </div>

                        {/* ID + Copy */}
                        <div className="flex items-center gap-1.5 pt-0.5">
                          <span className="text-xs font-mono-hud tabular-nums text-slate-300">
                            ID: <strong className="text-sky-300">{foundPlayer.playerId}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => copyIdValue(foundPlayer.playerId, 'found')}
                            className="px-2 py-0.5 rounded-sm bg-white/8 hover:bg-white/16 text-[11px] font-mono-hud text-slate-200 inline-flex items-center gap-1 transition-colors"
                          >
                            {copiedKey === 'found' ? (
                              <Check className="w-3 h-3 text-emerald-400" />
                            ) : (
                              <Copy className="w-3 h-3" />
                            )}
                            <span>{copiedKey === 'found' ? 'Copiado' : 'Copiar'}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Signature */}
                    <div className="pt-3 border-t border-white/10 space-y-1">
                      <div className="text-[11px] text-slate-400">Firma de jugador</div>
                      <p className="text-xs text-slate-200 leading-relaxed break-words select-text">
                        {foundPlayer.signature}
                      </p>
                    </div>

                    {/* Ranks */}
                    <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-3">
                      <div>
                        <div className="text-[11px] text-slate-400">BR Clasificatoria</div>
                        <div
                          style={{ color: playerComputed.rank.color }}
                          className="font-display font-bold text-sm truncate"
                        >
                          {playerComputed.rank.name}
                        </div>
                        <div className="text-xs font-mono-hud tabular-nums text-slate-300">
                          {foundPlayer.rankPoints.toLocaleString('es-ES')} pts
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Duelo Escuadras</div>
                        <div
                          style={{ color: playerComputed.clashRank.color }}
                          className="font-display font-bold text-sm truncate"
                        >
                          {playerComputed.clashRank.name}
                        </div>
                        <div className="text-xs font-mono-hud tabular-nums text-amber-300 inline-flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{foundPlayer.clashStars}</span>
                        </div>
                      </div>
                    </div>

                    {/* Quiet Metadata */}
                    <div className="pt-3 border-t border-white/10 text-xs text-slate-400 font-mono-hud tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span>
                        {foundPlayer.friendCount}{' '}
                        {foundPlayer.friendCount === 1 ? 'amigo' : 'amigos'}
                      </span>
                      {foundPlayer.createdAt && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Desde {formatShortDate(foundPlayer.createdAt)}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* PRIMARY SOCIAL ACTIONS */}
                  <div className="pt-3 border-t border-white/10 space-y-3">
                    {relation === 'self' ? (
                      <div className="space-y-2">
                        <div className="text-xs text-slate-400 text-center">
                          Este es tu propio perfil público.
                        </div>
                        <button
                          type="button"
                          onClick={onOpenOwnProfile}
                          className="w-full py-2.5 px-4 rounded-sm bg-white/10 hover:bg-white/18 text-white font-display font-bold text-xs transition-colors"
                        >
                          Editar mi perfil
                        </button>
                      </div>
                    ) : !profile.playerId ? (
                      <div className="text-xs text-slate-400 text-center">
                        Crea una cuenta para agregar amigos o enviar invitaciones.
                      </div>
                    ) : foundPlayer.banned ? (
                      <div className="text-xs text-red-300 text-center">
                        Esta cuenta está suspendida y no puede recibir solicitudes.
                      </div>
                    ) : (
                      <>
                        {/* Friend Button Group */}
                        <div className="space-y-1.5">
                          {relation === 'none' && (
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => void handleSendFriendRequest(foundPlayer.playerId)}
                              className="w-full py-2.5 px-4 rounded-sm bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-amber-300"
                            >
                              <UserPlus className="w-4 h-4 shrink-0" />
                              <span>
                                {busyKey === `fr:${foundPlayer.playerId}`
                                  ? 'Enviando...'
                                  : 'Agregar como amigo'}
                              </span>
                            </button>
                          )}

                          {relation === 'outgoing_pending' && (
                            <div className="flex items-center gap-2">
                              <div className="flex-1 py-2 px-3 rounded-sm bg-white/6 border border-white/10 text-xs font-display font-semibold text-amber-300 text-center">
                                Solicitud enviada
                              </div>
                              {lookup?.friendRequestId && (
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() =>
                                    void handleRespondFriend(
                                      lookup.friendRequestId!,
                                      'cancel',
                                      foundPlayer.playerId
                                    )
                                  }
                                  className="py-2 px-3 rounded-sm bg-white/8 hover:bg-red-500/20 border border-white/12 text-xs font-semibold text-slate-200 hover:text-red-200 disabled:opacity-50 transition-colors"
                                >
                                  Cancelar
                                </button>
                              )}
                            </div>
                          )}

                          {relation === 'incoming_pending' && lookup?.friendRequestId && (
                            <div className="space-y-1.5">
                              <div className="text-[11px] text-amber-300">
                                Este jugador te envió solicitud de amistad
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() =>
                                    void handleRespondFriend(
                                      lookup.friendRequestId!,
                                      'accept',
                                      foundPlayer.playerId
                                    )
                                  }
                                  className="flex-1 py-2 px-3 rounded-sm bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 transition-colors"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Aceptar amigo</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() =>
                                    void handleRespondFriend(
                                      lookup.friendRequestId!,
                                      'decline',
                                      foundPlayer.playerId
                                    )
                                  }
                                  className="py-2 px-3 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 text-xs font-semibold text-slate-200 disabled:opacity-50 transition-colors"
                                >
                                  Rechazar
                                </button>
                              </div>
                            </div>
                          )}

                          {relation === 'friends' && (
                            <div className="flex items-center gap-2">
                              <div className="flex-1 py-2 px-3 rounded-sm bg-emerald-500/12 border border-emerald-400/30 text-xs font-display font-bold text-emerald-300 inline-flex items-center justify-center gap-1.5">
                                <UserCheck className="w-4 h-4 shrink-0" />
                                <span>Ya son amigos</span>
                              </div>
                              {confirmRemoveId === foundPlayer.playerId ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() => void handleRemoveFriend(foundPlayer.playerId)}
                                    className="py-2 px-2.5 rounded-sm bg-red-600 hover:bg-red-500 text-white text-xs font-bold disabled:opacity-50"
                                  >
                                    Sí
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRemoveId(null)}
                                    className="py-2 px-2.5 rounded-sm bg-white/10 text-slate-200 text-xs"
                                  >
                                    No
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  disabled={Boolean(busyKey)}
                                  onClick={() => setConfirmRemoveId(foundPlayer.playerId)}
                                  className="py-2 px-2.5 rounded-sm bg-white/8 hover:bg-red-500/20 border border-white/12 text-slate-300 hover:text-red-200 transition-colors"
                                  title="Eliminar amigo"
                                  aria-label="Eliminar amigo"
                                >
                                  <UserMinus className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Match Invite Group */}
                        <div className="pt-2 border-t border-white/8 space-y-2">
                          <div className="flex items-center justify-between text-[11px] text-slate-400">
                            <span>Modo de partida</span>
                            <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-sm border border-white/10">
                              {(['br_bermuda', 'clash_squad', 'training'] as GameMode[]).map(
                                (m) => (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => setInviteMode(m)}
                                    className={`px-2 py-0.5 rounded-sm text-[11px] font-semibold transition-colors ${
                                      inviteMode === m
                                        ? 'bg-sky-500 text-slate-950'
                                        : 'text-slate-300 hover:text-white'
                                    }`}
                                  >
                                    {MODE_LABELS[m].short}
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {lookup?.incomingInvite && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={Boolean(busyKey)}
                                onClick={() =>
                                  void handleRespondInvite(
                                    lookup.incomingInvite!.id,
                                    'accept',
                                    lookup.incomingInvite!.mode,
                                    foundPlayer.playerId
                                  )
                                }
                                className="flex-1 py-2 px-3 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                              >
                                <Swords className="w-3.5 h-3.5" />
                                <span>
                                  {lookup.incomingInvite.mode === 'br_bermuda'
                                    ? `Unirse (${lookup.incomingInvite.teamSize === 'squad' ? 'Escuadra' : 'Dúo'})`
                                    : `Aceptar (${MODE_LABELS[lookup.incomingInvite.mode].short})`}
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={Boolean(busyKey)}
                                onClick={() =>
                                  void handleRespondInvite(
                                    lookup.incomingInvite!.id,
                                    'decline',
                                    lookup.incomingInvite!.mode,
                                    foundPlayer.playerId
                                  )
                                }
                                className="py-2 px-3 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 text-xs text-slate-200 disabled:opacity-50"
                              >
                                Rechazar
                              </button>
                            </div>
                          )}

                          {partyMemberIds.has(foundPlayer.playerId) ? (
                            <div className="w-full py-2 px-3 rounded-sm bg-sky-500/15 border border-sky-400/35 text-xs font-display font-bold text-sky-300 text-center">
                              Ya está en tu equipo
                            </div>
                          ) : lookup?.outgoingInvite && lookup.outgoingInvite.mode === inviteMode ? (
                            <div className="flex items-center gap-2">
                              <div className="flex-1 py-2 px-3 rounded-sm bg-sky-500/12 border border-sky-400/30 text-xs font-display font-semibold text-sky-300 text-center truncate">
                                Invitación enviada ({MODE_LABELS[lookup.outgoingInvite.mode].short}
                                {lookup.outgoingInvite.mode === 'br_bermuda'
                                  ? ` · ${lookup.outgoingInvite.teamSize === 'squad' ? 'Escuadra' : 'Dúo'}`
                                  : ''}
                                )
                              </div>
                              <button
                                type="button"
                                disabled={Boolean(busyKey)}
                                onClick={() =>
                                  void handleRespondInvite(
                                    lookup.outgoingInvite!.id,
                                    'cancel',
                                    lookup.outgoingInvite!.mode,
                                    foundPlayer.playerId
                                  )
                                }
                                className="py-2 px-3 rounded-sm bg-white/8 hover:bg-red-500/20 border border-white/12 text-xs font-semibold text-slate-200 hover:text-red-200 disabled:opacity-50 transition-colors"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => void handleSendInvite(foundPlayer.playerId, inviteMode)}
                              className="w-full py-2.5 px-4 rounded-sm bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-sky-300"
                            >
                              <Swords className="w-4 h-4 shrink-0" />
                              <span>
                                {busyKey === `inv:${foundPlayer.playerId}`
                                  ? 'Enviando...'
                                  : lookup?.outgoingInvite
                                    ? `Cambiar invitación a ${MODE_LABELS[inviteMode].short}`
                                    : 'Enviar solicitud de partida'}
                              </span>
                            </button>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </aside>

                {/* RIGHT COLUMN: Full Profile Sections */}
                <main className="flex-1 bg-[#0d1322] border border-white/10 rounded-sm p-4 flex flex-col overflow-hidden min-w-0">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10 shrink-0">
                    <div className="flex items-center gap-1 bg-white/5 p-1 rounded-sm border border-white/10">
                      {(
                        [
                          { id: 'resumen', label: 'Resumen' },
                          { id: 'equipamiento', label: 'Equipamiento' },
                          {
                            id: 'logros',
                            label: `Logros (${playerComputed.unlockedAchievements}/${playerComputed.achievements.length})`,
                          },
                        ] as const
                      ).map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => setDetailTab(sub.id)}
                          className={`px-3 py-1 rounded-sm text-xs font-display font-bold transition-colors whitespace-nowrap ${
                            detailTab === sub.id
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-300 hover:text-white hover:bg-white/8'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>
                    <span className="hidden lg:inline text-xs text-slate-400">
                      Temporada 1 · Perfil público
                    </span>
                  </div>

                  <div className="flex-1 overflow-y-auto pt-4 space-y-6 pr-1">
                    {detailTab === 'resumen' && (
                      <>
                        {/* Combat Stats */}
                        <section className="space-y-3">
                          <h3 className="font-display font-bold text-sm text-white">
                            Estadísticas de Partidas
                          </h3>
                          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                            <div className="p-3 rounded-sm bg-[#121a2e] border border-white/8">
                              <div className="text-xs text-slate-400">Partidas Jugadas</div>
                              <div className="font-mono-hud tabular-nums text-xl sm:text-2xl font-bold text-white mt-1">
                                {foundPlayer.matches.toLocaleString('es-ES')}
                              </div>
                            </div>
                            <div className="p-3 rounded-sm bg-[#121a2e] border border-white/8">
                              <div className="text-xs text-slate-400">Victorias (Booyah)</div>
                              <div className="font-mono-hud tabular-nums text-xl sm:text-2xl font-bold text-amber-400 mt-1">
                                {foundPlayer.booyahs.toLocaleString('es-ES')}
                              </div>
                            </div>
                            <div className="p-3 rounded-sm bg-[#121a2e] border border-white/8">
                              <div className="text-xs text-slate-400">% de Victorias</div>
                              <div className="font-mono-hud tabular-nums text-xl sm:text-2xl font-bold text-sky-300 mt-1">
                                {playerComputed.winRate}%
                              </div>
                            </div>
                            <div className="p-3 rounded-sm bg-[#121a2e] border border-white/8">
                              <div className="text-xs text-slate-400">Eliminaciones / K·D</div>
                              <div className="font-mono-hud tabular-nums text-xl sm:text-2xl font-bold text-emerald-300 mt-1">
                                {foundPlayer.totalKills.toLocaleString('es-ES')}
                                <span className="text-xs font-normal text-slate-400 ml-1.5">
                                  ({playerComputed.kdRatio})
                                </span>
                              </div>
                            </div>
                          </div>
                        </section>

                        {/* Active Character & Skills */}
                        <section className="space-y-3 pt-4 border-t border-white/10">
                          <h3 className="font-display font-bold text-sm text-white">
                            Personaje Activo y Habilidades
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                            <div className="flex items-center gap-3 p-3 rounded-sm bg-[#121a2e] border border-white/8">
                              <img
                                src={CHARACTER_AVATARS[playerComputed.activeChar.id]}
                                alt={playerComputed.activeChar.name}
                                referrerPolicy="no-referrer"
                                className="w-14 h-14 rounded-sm object-cover border border-white/15 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="font-display font-bold text-sm text-white truncate">
                                  {playerComputed.activeChar.name}
                                </div>
                                <div className="text-xs text-amber-300 truncate">
                                  {playerComputed.activeChar.role} ·{' '}
                                  {playerComputed.activeChar.skillName}
                                </div>
                                <p className="text-xs text-slate-400 mt-0.5 line-clamp-2">
                                  {playerComputed.activeChar.skillDesc}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2 text-xs">
                              <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-white/8">
                                <span className="text-slate-400">Habilidad activa</span>
                                <span className="font-semibold text-amber-300 truncate">
                                  {foundPlayer.skillLoadout.active
                                    ? SKILLS_CATALOG[foundPlayer.skillLoadout.active]?.name ??
                                      'Sin equipar'
                                    : 'Sin equipar'}
                                </span>
                              </div>
                              {foundPlayer.skillLoadout.passives.map((sid, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-white/8 last:border-b-0 last:pb-0"
                                >
                                  <span className="text-slate-400">Pasiva {idx + 1}</span>
                                  <span className="font-medium text-slate-200 truncate">
                                    {sid ? SKILLS_CATALOG[sid]?.name ?? 'Sin equipar' : 'Sin equipar'}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </section>

                        {/* Active Weapons */}
                        <section className="space-y-3 pt-4 border-t border-white/10">
                          <h3 className="font-display font-bold text-sm text-white">
                            Armamento Equipado
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {(
                              [
                                { label: 'Arma Principal', wid: foundPlayer.loadout.primary },
                                { label: 'Arma Secundaria', wid: foundPlayer.loadout.secondary },
                                { label: 'Arma Favorita', wid: foundPlayer.favoriteWeapon },
                              ] as const
                            ).map((slot) => {
                              const weapon = slot.wid ? WEAPONS[slot.wid] : null;
                              const skinId = slot.wid
                                ? foundPlayer.equippedWeaponSkins[slot.wid as WeaponId]
                                : null;
                              const skin = skinId
                                ? WEAPON_SKINS.find((s) => s.id === skinId)
                                : null;
                              return (
                                <div
                                  key={slot.label}
                                  className="p-3 rounded-sm bg-[#121a2e] border border-white/8 space-y-1"
                                >
                                  <div className="text-[11px] text-slate-400">{slot.label}</div>
                                  <div className="font-display font-bold text-sm text-white truncate">
                                    {weapon ? weapon.name : 'Sin equipar'}
                                  </div>
                                  <div className="text-xs text-sky-300 truncate">
                                    {skin ? skin.name : weapon ? weapon.category : 'Vacío'}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </section>

                        {/* Collection Overview (Unboxed clean row) */}
                        <section className="pt-4 border-t border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4">
                          <div>
                            <div className="text-xs text-slate-400">Skins de armas</div>
                            <div className="font-mono-hud tabular-nums text-lg font-bold text-white mt-0.5">
                              {playerComputed.ownedSkins.length}{' '}
                              <span className="text-xs font-normal text-slate-400">
                                / {WEAPON_SKINS.length}
                              </span>
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-slate-400">Cosméticos</div>
                            <div className="font-mono-hud tabular-nums text-lg font-bold text-white mt-0.5">
                              {playerComputed.ownedCosmetics.length}{' '}
                              <span className="text-xs font-normal text-slate-400">
                                / {COSMETIC_ITEMS.length}
                              </span>
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-slate-400">Emotes</div>
                            <div className="font-mono-hud tabular-nums text-lg font-bold text-white mt-0.5">
                              {playerComputed.unlockedEmotes.length}{' '}
                              <span className="text-xs font-normal text-slate-400">
                                / {EMOTE_DEFS.length}
                              </span>
                            </div>
                          </div>
                          <div>
                            <div className="text-xs text-slate-400">Logros</div>
                            <div className="font-mono-hud tabular-nums text-lg font-bold text-amber-300 mt-0.5">
                              {playerComputed.unlockedAchievements}{' '}
                              <span className="text-xs font-normal text-slate-400">
                                / {playerComputed.achievements.length}
                              </span>
                            </div>
                          </div>
                        </section>
                      </>
                    )}

                    {detailTab === 'equipamiento' && (
                      <>
                        {/* Equipped Cosmetics */}
                        <section className="space-y-3">
                          <h3 className="font-display font-bold text-sm text-white">
                            Cosméticos Equipados
                          </h3>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                            {(Object.keys(SLOT_LABELS) as CosmeticSlot[]).map((slot) => {
                              const cid = foundPlayer.equippedCosmetics[slot];
                              const item = cid ? COSMETIC_ITEMS.find((c) => c.id === cid) : null;
                              return (
                                <div
                                  key={slot}
                                  className="p-3 rounded-sm bg-[#121a2e] border border-white/8 space-y-1"
                                >
                                  <div className="text-[11px] text-slate-400">
                                    {SLOT_LABELS[slot]}
                                  </div>
                                  <div className="text-xs font-bold text-white truncate">
                                    {item ? item.name : 'Por defecto'}
                                  </div>
                                  {item && (
                                    <div className={`text-[11px] ${RARITY_LABELS[item.rarity].color}`}>
                                      {RARITY_LABELS[item.rarity].label}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </section>

                        {/* Owned Weapon Skins */}
                        <section className="space-y-3 pt-4 border-t border-white/10">
                          <h3 className="font-display font-bold text-sm text-white">
                            Skins de Armas ({playerComputed.ownedSkins.length})
                          </h3>
                          {playerComputed.ownedSkins.length === 0 ? (
                            <p className="text-xs text-slate-400">
                              Sin skins de armas desbloqueadas.
                            </p>
                          ) : (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                              {playerComputed.ownedSkins.map((skin) => {
                                const equipped =
                                  foundPlayer.equippedWeaponSkins[skin.weaponId] === skin.id;
                                const weaponName = WEAPONS[skin.weaponId]?.name ?? skin.weaponId;
                                return (
                                  <div
                                    key={skin.id}
                                    className="flex items-center justify-between gap-2 py-2 px-3 rounded-sm bg-[#121a2e] border border-white/8"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-xs font-bold text-white truncate">
                                        {skin.name}
                                      </div>
                                      <div className="text-[11px] text-slate-400 truncate">
                                        {weaponName} ·{' '}
                                        <span className={RARITY_LABELS[skin.rarity].color}>
                                          {skin.isEvolutive
                                            ? 'Evolutiva'
                                            : RARITY_LABELS[skin.rarity].label}
                                        </span>
                                      </div>
                                    </div>
                                    {equipped && (
                                      <span className="text-[11px] font-semibold text-emerald-300 shrink-0">
                                        Equipada
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </section>

                        {/* Emotes */}
                        <section className="space-y-3 pt-4 border-t border-white/10">
                          <h3 className="font-display font-bold text-sm text-white">
                            Emotes ({playerComputed.unlockedEmotes.length})
                          </h3>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {playerComputed.unlockedEmotes.map((em) => {
                              const equipped = foundPlayer.equippedEmotes.includes(em.id);
                              return (
                                <div
                                  key={em.id}
                                  className="flex items-center justify-between gap-2 py-2 px-3 rounded-sm bg-[#121a2e] border border-white/8"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-white truncate">
                                      {em.name}
                                    </div>
                                    <div className="text-[11px] text-slate-400 truncate">
                                      {em.subtitle}
                                    </div>
                                  </div>
                                  {equipped && (
                                    <span className="text-[11px] font-semibold text-amber-300 shrink-0">
                                      Equipado
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      </>
                    )}

                    {detailTab === 'logros' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {playerComputed.achievements.map((ach) => {
                          const pct = Math.min(100, Math.round((ach.current / ach.target) * 100));
                          return (
                            <div
                              key={ach.id}
                              className={`p-3.5 rounded-sm border space-y-2 ${
                                ach.unlocked
                                  ? 'bg-amber-500/8 border-amber-400/35'
                                  : 'bg-[#121a2e] border-white/8'
                              }`}
                            >
                              <div className="flex items-baseline justify-between gap-2">
                                <div className="font-display font-bold text-xs sm:text-sm text-white">
                                  {ach.title}
                                </div>
                                <span
                                  className={`text-[11px] font-mono-hud tabular-nums shrink-0 ${
                                    ach.unlocked ? 'text-amber-300 font-semibold' : 'text-slate-400'
                                  }`}
                                >
                                  {ach.unlocked ? 'Completado' : `${ach.current} / ${ach.target}`}
                                </span>
                              </div>
                              <p className="text-xs text-slate-400">{ach.description}</p>
                              <div className="h-1.5 rounded-sm bg-white/10 overflow-hidden">
                                <div
                                  style={{ width: `${pct}%` }}
                                  className={`h-full ${
                                    ach.unlocked ? 'bg-amber-400' : 'bg-sky-400/75'
                                  }`}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </main>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: FRIENDS LIST */}
        {tab === 'amigos' && (
          <div className="flex-1 rounded-sm bg-[#0d1322] border border-white/10 p-4 overflow-y-auto">
            {friends.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center gap-3 py-10">
                <div className="font-display font-bold text-base text-white">
                  Todavía no tienes amigos agregados
                </div>
                <p className="text-xs text-slate-400 max-w-sm">
                  Busca a otros jugadores ingresando su ID para ver su perfil y enviarles solicitud
                  de amistad o invitación de partida.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('buscar')}
                  className="mt-1 px-4 py-2 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>Buscar jugador por ID</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-white/10">
                {friends.map((friend) => {
                  const fRank = getRankInfo(friend.rankPoints);
                  const pendingInvite = outgoingInviteByPlayer.get(friend.playerId);
                  return (
                    <div
                      key={friend.playerId}
                      className="py-3 first:pt-1 last:pb-1 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => void runSearch(friend.playerId, { switchToSearchTab: true })}
                        className="flex items-center gap-3 min-w-0 text-left hover:opacity-90 transition-opacity"
                      >
                        <PlayerAvatar
                          subject={friend}
                          nickname={friend.nickname}
                          sizeClass="w-11 h-11"
                          borderClass={friend.isOnline ? 'border-emerald-400/60' : 'border-white/15'}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display font-bold text-sm text-white truncate">
                              {friend.nickname}
                            </span>
                            <PlayerBadges badges={friend.badges} size="sm" />
                          </div>
                          <div className="text-xs font-mono-hud tabular-nums text-slate-400 flex flex-wrap items-center gap-x-1.5">
                            <span className="text-sky-300">ID {friend.playerId}</span>
                            <span aria-hidden="true">·</span>
                            <span>Nv.{friend.level}</span>
                            <span aria-hidden="true">·</span>
                            <span style={{ color: fRank.color }}>{fRank.name}</span>
                            <span aria-hidden="true">·</span>
                            <span className={friend.isOnline ? 'text-emerald-300' : 'text-slate-400'}>
                              {friend.isOnline
                                ? 'En línea'
                                : formatRelativeTime(friend.lastSeenAt)}
                            </span>
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0 ml-auto">
                        <button
                          type="button"
                          onClick={() =>
                            void runSearch(friend.playerId, { switchToSearchTab: true })
                          }
                          className="px-3 py-1.5 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 text-xs font-semibold text-slate-200 transition-colors"
                        >
                          Ver perfil
                        </button>

                        {partyMemberIds.has(friend.playerId) ? (
                          <span className="px-3 py-1.5 rounded-sm bg-sky-500/15 border border-sky-400/35 text-xs font-display font-bold text-sky-300">
                            En tu equipo
                          </span>
                        ) : pendingInvite ? (
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() =>
                              void handleRespondInvite(
                                pendingInvite.id,
                                'cancel',
                                pendingInvite.mode
                              )
                            }
                            className="px-3 py-1.5 rounded-sm bg-sky-500/15 border border-sky-400/35 text-xs font-semibold text-sky-300 hover:bg-red-500/20 hover:border-red-400/35 hover:text-red-200 disabled:opacity-50 transition-colors"
                          >
                            Invitado · Cancelar
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => void handleSendInvite(friend.playerId, selectedMode)}
                            className="px-3 py-1.5 rounded-sm bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
                          >
                            <Swords className="w-3.5 h-3.5" />
                            <span>
                              {selectedMode === 'br_bermuda'
                                ? `Invitar (${brTeamSize === 'squad' ? 'Escuadra' : 'Dúo'})`
                                : `Invitar (${MODE_LABELS[selectedMode].short})`}
                            </span>
                          </button>
                        )}

                        {confirmRemoveId === friend.playerId ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={Boolean(busyKey)}
                              onClick={() => void handleRemoveFriend(friend.playerId)}
                              className="px-2.5 py-1.5 rounded-sm bg-red-600 hover:bg-red-500 text-white text-xs font-bold disabled:opacity-50"
                            >
                              Quitar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(null)}
                              className="px-2 py-1.5 rounded-sm bg-white/10 text-slate-200 text-xs"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={Boolean(busyKey)}
                            onClick={() => setConfirmRemoveId(friend.playerId)}
                            className="p-1.5 rounded-sm bg-white/6 hover:bg-red-500/20 border border-white/10 text-slate-400 hover:text-red-200 transition-colors"
                            title="Eliminar amigo"
                            aria-label={`Eliminar a ${friend.nickname}`}
                          >
                            <UserMinus className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: REQUESTS & MATCH INVITES */}
        {tab === 'solicitudes' && (
          <div className="flex-1 rounded-sm bg-[#0d1322] border border-white/10 p-4 overflow-y-auto space-y-6">
            {/* Match Invites */}
            <section className="space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display font-bold text-sm text-white">
                  Solicitudes de partida
                </h3>
                <span className="text-xs font-mono-hud tabular-nums text-slate-400">
                  {incomingMatchInvites.length} recibidas · {outgoingMatchInvites.length} enviadas
                </span>
              </div>

              {incomingMatchInvites.length === 0 && outgoingMatchInvites.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">
                  No tienes invitaciones de partida activas en este momento.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {incomingMatchInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          subject={inv.otherPlayer}
                          nickname={inv.otherPlayer.nickname}
                          sizeClass="w-10 h-10"
                          borderClass="border-sky-400/50"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display font-bold text-sm text-white truncate">
                              {inv.otherPlayer.nickname}
                            </span>
                            <PlayerBadges badges={inv.otherPlayer.badges} size="sm" />
                          </div>
                          <div className="text-xs font-mono-hud tabular-nums text-slate-400">
                            ID {inv.otherPlayer.playerId} ·{' '}
                            <span className="text-sky-300">
                              {MODE_LABELS[inv.mode].full}
                              {inv.mode === 'br_bermuda'
                                ? ` (${inv.teamSize === 'squad' ? 'Escuadra' : 'Dúo'})`
                                : ''}
                            </span>{' '}
                            · {formatRelativeTime(inv.createdAt)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-auto">
                        <button
                          type="button"
                          onClick={() =>
                            void runSearch(inv.otherPlayer.playerId, { switchToSearchTab: true })
                          }
                          className="px-2.5 py-1.5 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 text-xs text-slate-200"
                        >
                          Ver perfil
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => void handleRespondInvite(inv.id, 'accept', inv.mode)}
                          className="px-3 py-1.5 rounded-sm bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs inline-flex items-center gap-1.5"
                        >
                          <Swords className="w-3.5 h-3.5" />
                          <span>
                            {inv.mode === 'br_bermuda' ? 'Unirse al equipo' : 'Aceptar y jugar'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => void handleRespondInvite(inv.id, 'decline', inv.mode)}
                          className="px-3 py-1.5 rounded-sm bg-white/8 hover:bg-red-500/20 border border-white/12 text-xs text-slate-200 hover:text-red-200 disabled:opacity-50"
                        >
                          Rechazar
                        </button>
                      </div>
                    </div>
                  ))}

                  {outgoingMatchInvites.map((inv) => (
                    <div
                      key={inv.id}
                      className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          subject={inv.otherPlayer}
                          nickname={inv.otherPlayer.nickname}
                          sizeClass="w-10 h-10"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-display font-bold text-white truncate">
                            {inv.otherPlayer.nickname}
                          </div>
                          <div className="text-xs font-mono-hud tabular-nums text-slate-400">
                            Enviada · ID {inv.otherPlayer.playerId} ·{' '}
                            <span className="text-sky-300">
                              {MODE_LABELS[inv.mode].full}
                              {inv.mode === 'br_bermuda'
                                ? ` (${inv.teamSize === 'squad' ? 'Escuadra' : 'Dúo'})`
                                : ''}
                            </span>{' '}
                            · {formatRelativeTime(inv.createdAt)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() => void handleRespondInvite(inv.id, 'cancel', inv.mode)}
                        className="px-3 py-1.5 rounded-sm bg-white/8 hover:bg-red-500/20 border border-white/12 text-xs text-slate-200 hover:text-red-200 disabled:opacity-50 ml-auto shrink-0"
                      >
                        Cancelar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Friend Requests */}
            <section className="space-y-3 pt-4 border-t border-white/10">
              <div className="flex items-baseline justify-between">
                <h3 className="font-display font-bold text-sm text-white">
                  Solicitudes de amistad
                </h3>
                <span className="text-xs font-mono-hud tabular-nums text-slate-400">
                  {incomingFriendRequests.length} recibidas · {outgoingFriendRequests.length}{' '}
                  enviadas
                </span>
              </div>

              {incomingFriendRequests.length === 0 && outgoingFriendRequests.length === 0 ? (
                <p className="text-xs text-slate-400 py-2">
                  No tienes solicitudes de amistad pendientes.
                </p>
              ) : (
                <div className="divide-y divide-white/10">
                  {incomingFriendRequests.map((req) => (
                    <div
                      key={req.id}
                      className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          subject={req.otherPlayer}
                          nickname={req.otherPlayer.nickname}
                          sizeClass="w-10 h-10"
                          borderClass="border-amber-400/50"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display font-bold text-sm text-white truncate">
                              {req.otherPlayer.nickname}
                            </span>
                            <PlayerBadges badges={req.otherPlayer.badges} size="sm" />
                          </div>
                          <div className="text-xs font-mono-hud tabular-nums text-slate-400">
                            ID {req.otherPlayer.playerId} · Nv.{req.otherPlayer.level} ·{' '}
                            {formatRelativeTime(req.createdAt)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-auto">
                        <button
                          type="button"
                          onClick={() =>
                            void runSearch(req.otherPlayer.playerId, { switchToSearchTab: true })
                          }
                          className="px-2.5 py-1.5 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 text-xs text-slate-200"
                        >
                          Ver perfil
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => void handleRespondFriend(req.id, 'accept')}
                          className="px-3 py-1.5 rounded-sm bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Aceptar</span>
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(busyKey)}
                          onClick={() => void handleRespondFriend(req.id, 'decline')}
                          className="px-3 py-1.5 rounded-sm bg-white/8 hover:bg-red-500/20 border border-white/12 text-xs text-slate-200 hover:text-red-200 disabled:opacity-50"
                        >
                          Rechazar
                        </button>
                      </div>
                    </div>
                  ))}

                  {outgoingFriendRequests.map((req) => (
                    <div
                      key={req.id}
                      className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <PlayerAvatar
                          subject={req.otherPlayer}
                          nickname={req.otherPlayer.nickname}
                          sizeClass="w-10 h-10"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-display font-bold text-white truncate">
                            {req.otherPlayer.nickname}
                          </div>
                          <div className="text-xs font-mono-hud tabular-nums text-slate-400">
                            Enviada · ID {req.otherPlayer.playerId} · Nv.{req.otherPlayer.level} ·{' '}
                            {formatRelativeTime(req.createdAt)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(busyKey)}
                        onClick={() => void handleRespondFriend(req.id, 'cancel')}
                        className="px-3 py-1.5 rounded-sm bg-white/8 hover:bg-red-500/20 border border-white/12 text-xs text-slate-200 hover:text-red-200 disabled:opacity-50 ml-auto shrink-0"
                      >
                        Cancelar
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
