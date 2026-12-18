import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  Check,
  ChevronLeft,
  Coins,
  Copy,
  Crosshair,
  Diamond,
  Package,
  Pencil,
  Shield,
  Sparkles,
  Star,
  Swords,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import {
  CHARACTERS,
  CLASH_RANK_TIERS,
  COSMETIC_ITEMS,
  EMOTE_DEFS,
  EQUIPPABLE_WEAPONS,
  RANK_TIERS,
  WEAPON_SKINS,
  WEAPONS,
  getClashRankInfo,
  getRankInfo,
} from '../game/constants';
import type {
  CharacterId,
  CosmeticItemDef,
  EmoteId,
  GameMode,
  PlayerProfile,
  WeaponId,
  WeaponSkinDef,
} from '../game/types';
import { CHARACTER_AVATARS, resolveProfileAvatarUrl } from '../lib/avatars';
import type { OAuthProvider } from '../lib/oauthClient';
import { PlayerBadges } from './PlayerBadges';

export type ProfileTab = 'resumen' | 'coleccion' | 'logros' | 'objetos' | 'cuenta';

interface PlayerProfileModalProps {
  profile: PlayerProfile;
  selectedMode: GameMode;
  linkingProvider?: OAuthProvider | null;
  linkError?: string | null;
  onUpdateNickname: (name: string) => void;
  onUpdateAvatar: (avatarId: CharacterId | 'google' | 'facebook') => void;
  onUpdateSignature: (signature: string) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onEquipSlotWeapon: (slot: 0 | 1, id: WeaponId) => void;
  onToggleEquipWeaponSkin: (skin: WeaponSkinDef) => void;
  onToggleEquipCosmetic: (item: CosmeticItemDef) => void;
  onToggleEquipEmote: (id: EmoteId) => void;
  onTriggerEmote: (id: EmoteId) => void;
  onCancelEmote: () => void;
  onLinkProvider: (provider: OAuthProvider) => void;
  onUnlinkProvider: (provider: OAuthProvider) => void;
  onSwitchAccount?: () => void;
  onOpenArmory: () => void;
  onOpenInventory: () => void;
  onClose: () => void;
}

interface AchievementItem {
  id: string;
  title: string;
  description: string;
  category: string;
  current: number;
  target: number;
  unlocked: boolean;
}

export function PlayerProfileModal({
  profile,
  selectedMode,
  linkingProvider,
  linkError,
  onUpdateNickname,
  onUpdateAvatar,
  onUpdateSignature,
  onSelectCharacter,
  onEquipSlotWeapon,
  onToggleEquipWeaponSkin,
  onToggleEquipCosmetic,
  onToggleEquipEmote,
  onTriggerEmote,
  onCancelEmote,
  onLinkProvider,
  onUnlinkProvider,
  onSwitchAccount,
  onOpenArmory,
  onOpenInventory,
  onClose,
}: PlayerProfileModalProps) {
  const [tab, setTab] = useState<ProfileTab>('resumen');
  const prevTabRef = useRef<ProfileTab>(tab);
  useEffect(() => {
    if (prevTabRef.current !== tab) {
      prevTabRef.current = tab;
      onCancelEmote();
    }
  }, [tab, onCancelEmote]);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.nickname);
  const [editingSignature, setEditingSignature] = useState(false);
  const [signatureDraft, setSignatureDraft] = useState(
    profile.signature || 'Rumbo a Gran Maestro en Bermuda'
  );
  const [pickingAvatar, setPickingAvatar] = useState(false);
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [collectionFilter, setCollectionFilter] = useState<'all' | 'owned_skins'>('all');
  const [vaultFilter, setVaultFilter] = useState<'all' | 'ropa' | 'armas' | 'emotes'>('all');
  const [rankTab, setRankTab] = useState<'br' | 'clash'>(
    selectedMode === 'clash_squad' ? 'clash' : 'br'
  );

  const activeChar = CHARACTERS[profile.selectedCharacter];
  const rank = getRankInfo(profile.rankPoints);
  const clashRank = getClashRankInfo(profile.clashStars ?? 0);
  const avatarUrl = resolveProfileAvatarUrl(profile);

  const winRate =
    profile.matches > 0 ? Math.round((profile.booyahs / profile.matches) * 100) : 0;
  const lossesOrDeaths = Math.max(1, profile.matches - profile.booyahs);
  const kdRatio =
    profile.matches > 0 ? (profile.totalKills / lossesOrDeaths).toFixed(2) : '0.00';

  const ownedSkinIds = profile.ownedWeaponSkinIds ?? [];
  const ownedCosmeticIds = profile.ownedCosmeticIds ?? [];
  const ownedEmoteIds = profile.ownedEmoteIds ?? ['booyah', 'saludo'];
  const equippedEmotes = profile.equippedEmotes ?? ['booyah', 'saludo'];

  const ownedCosmetics = useMemo(
    () =>
      COSMETIC_ITEMS.filter((c) => {
        if (ownedCosmeticIds.includes(c.id)) return true;
        if (c.id === 'wings_angelical' && profile.luckObtainedIds?.includes('ascenso_emote')) {
          return true;
        }
        if (c.id === 'wings_celestial' && profile.luckObtainedIds?.includes('alas_celestiales')) {
          return true;
        }
        return false;
      }),
    [ownedCosmeticIds, profile.luckObtainedIds]
  );

  const ownedWeaponSkins = useMemo(
    () => WEAPON_SKINS.filter((s) => ownedSkinIds.includes(s.id)),
    [ownedSkinIds]
  );

  const unlockedEmotes = useMemo(
    () =>
      EMOTE_DEFS.filter((em) => {
        if (em.source === 'starter') return true;
        if (em.id === 'ascenso_angelical') {
          return Boolean(
            profile.luckObtainedIds?.includes('ascenso_emote') || profile.hasAngelWings
          );
        }
        return ownedEmoteIds.includes(em.id);
      }),
    [ownedEmoteIds, profile.hasAngelWings, profile.luckObtainedIds]
  );

  const totalStoredObjects =
    ownedCosmetics.length + ownedWeaponSkins.length + unlockedEmotes.length;

  const achievements: AchievementItem[] = useMemo(() => {
    const hasChromatic = ownedSkinIds.includes('skin_mp40_cromatica');
    return [
      {
        id: 'first_booyah',
        title: 'Primer Booyah',
        description: 'Gana tu primera partida en cualquier modo competitivo.',
        category: 'Combate',
        current: Math.min(1, profile.booyahs),
        target: 1,
        unlocked: profile.booyahs >= 1,
      },
      {
        id: 'veteran_10',
        title: 'Veterano de Bermuda',
        description: 'Completa 10 partidas en la isla.',
        category: 'Trayectoria',
        current: Math.min(10, profile.matches),
        target: 10,
        unlocked: profile.matches >= 10,
      },
      {
        id: 'booyah_5',
        title: 'Campeón Imparable',
        description: 'Acumula 5 victorias Booyah.',
        category: 'Combate',
        current: Math.min(5, profile.booyahs),
        target: 5,
        unlocked: profile.booyahs >= 5,
      },
      {
        id: 'kills_25',
        title: 'Cazador de Élite',
        description: 'Consigue 25 eliminaciones totales en combate.',
        category: 'Puntería',
        current: Math.min(25, profile.totalKills),
        target: 25,
        unlocked: profile.totalKills >= 25,
      },
      {
        id: 'kills_100',
        title: 'Leyenda Letal',
        description: 'Alcanza 100 eliminaciones totales.',
        category: 'Puntería',
        current: Math.min(100, profile.totalKills),
        target: 100,
        unlocked: profile.totalKills >= 100,
      },
      {
        id: 'rank_gold',
        title: 'Ascenso a Oro',
        description: 'Alcanza 2,000 puntos en BR Clasificatoria.',
        category: 'Clasificatoria',
        current: Math.min(2000, profile.rankPoints),
        target: 2000,
        unlocked: profile.rankPoints >= 2000,
      },
      {
        id: 'skins_3',
        title: 'Coleccionista de Arsenal',
        description: 'Obtén 3 skins de armas diferentes.',
        category: 'Colección',
        current: Math.min(3, ownedWeaponSkins.length),
        target: 3,
        unlocked: ownedWeaponSkins.length >= 3,
      },
      {
        id: 'chromatic_evo',
        title: 'Furia Cromática',
        description: 'Consigue la MP40 Cromática en tu arsenal.',
        category: 'Colección de Armas',
        current: hasChromatic ? 1 : 0,
        target: 1,
        unlocked: hasChromatic,
      },
    ];
  }, [ownedSkinIds, ownedWeaponSkins.length, profile.booyahs, profile.matches, profile.rankPoints, profile.totalKills]);

  const unlockedAchievementCount = achievements.filter((a) => a.unlocked).length;

  const xpProgress = Math.min(100, Math.max(4, (profile.xp / 1000) * 100));

  const filteredWeapons = useMemo(() => {
    return EQUIPPABLE_WEAPONS.filter((wid) => {
      if (collectionFilter === 'all') return true;
      return ownedWeaponSkins.some((s) => s.weaponId === wid);
    });
  }, [collectionFilter, ownedWeaponSkins]);

  const handleCopyId = () => {
    void navigator.clipboard?.writeText(profile.playerId).catch(() => {});
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 1600);
  };

  return (
    <div className="absolute inset-0 z-40 pointer-events-auto bg-[#070b14]/92 backdrop-blur-md flex flex-col overflow-hidden select-none text-slate-100">
      {/* TOP BAR (Single-Row 3-Zone Header) */}
      <header className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#0a0f1c]/95 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 text-xs font-display font-bold text-white inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>
          <span className="font-display font-bold tracking-wide text-sm sm:text-base text-white whitespace-nowrap shrink-0">
            Perfil del Jugador
          </span>
        </div>

        {/* Navigation Tabs */}
        <nav className="flex items-center gap-1 bg-white/5 p-1 rounded-sm border border-white/10 overflow-x-auto">
          {(
            [
              { id: 'resumen', label: 'Resumen' },
              { id: 'coleccion', label: 'Colección' },
              { id: 'logros', label: 'Logros' },
              { id: 'objetos', label: 'Objetos Guardados' },
              { id: 'cuenta', label: 'Rangos y Cuenta' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors ${
                tab === item.id
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white hover:bg-white/8'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Currency & Close */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden sm:flex items-center gap-3 text-xs font-mono-hud tabular-nums text-slate-200">
            <span className="inline-flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              {profile.gold.toLocaleString('es-ES')}
            </span>
            <span className="inline-flex items-center gap-1">
              <Diamond className="w-3.5 h-3.5 text-sky-400" />
              {profile.diamonds.toLocaleString('es-ES')}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 flex items-center justify-center text-slate-200 transition-colors shrink-0"
            aria-label="Cerrar perfil"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN TWO-COLUMN PROFILE BODY */}
      <div className="flex-1 flex flex-row overflow-hidden p-4 gap-4 max-w-[1400px] w-full mx-auto">
        {/* LEFT COLUMN: PLAYER PHOTO, NAME, LEVEL, ID & ACTION BUTTONS */}
        <aside className="w-[270px] sm:w-[300px] shrink-0 bg-[#0d1322] border border-white/10 rounded-sm p-4 flex flex-col justify-between overflow-y-auto">
          <div className="space-y-4">
            {/* Avatar + Name + Level + ID */}
            <div className="flex items-start gap-3">
              <div className="relative shrink-0">
                <div className="relative w-20 h-20 rounded-sm overflow-hidden border-2 border-amber-400/80 bg-[#141c30] flex items-center justify-center shadow-lg">
                  {!avatarLoadError ? (
                    <img
                      src={avatarUrl}
                      alt={`Foto de perfil de ${profile.nickname}`}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarLoadError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-display font-black text-2xl text-amber-400">
                      {profile.nickname.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  {profile.badges &&
                    (profile.badges.verified ||
                      profile.badges.moderator ||
                      profile.badges.owner) && (
                      <div className="absolute bottom-1 right-1 bg-slate-950/85 border border-white/15 rounded-sm px-1 py-0.5 leading-none shadow">
                        <PlayerBadges badges={profile.badges} size="xs" />
                      </div>
                    )}
                </div>
                <button
                  type="button"
                  onClick={() => setPickingAvatar((v) => !v)}
                  className="mt-1.5 w-full py-1 px-2 rounded-sm bg-white/8 hover:bg-white/16 border border-white/12 text-[11px] font-semibold text-slate-200 inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors"
                >
                  <Camera className="w-3 h-3 text-amber-400" />
                  <span>Cambiar foto</span>
                </button>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5">
                {editingName ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateNickname(nameDraft);
                      setEditingName(false);
                    }}
                    className="flex items-center gap-1"
                  >
                    <input
                      type="text"
                      maxLength={18}
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      autoFocus
                      className="w-full min-w-0 px-2 py-1 rounded-sm bg-black/50 border border-amber-400/70 text-xs font-bold text-white outline-none"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 rounded-sm bg-amber-500 text-slate-950 text-[11px] font-bold shrink-0"
                    >
                      OK
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h1 className="font-display font-bold text-base text-white truncate">
                      {profile.nickname}
                    </h1>
                    <PlayerBadges badges={profile.badges} size="md" />
                    <button
                      type="button"
                      onClick={() => {
                        setNameDraft(profile.nickname);
                        setEditingName(true);
                      }}
                      className="p-1 rounded-sm bg-white/8 hover:bg-white/16 text-slate-300 hover:text-amber-300 transition-colors shrink-0"
                      title="Editar nombre"
                      aria-label="Editar nombre"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>
                )}

                <div className="text-xs font-mono-hud tabular-nums text-slate-300 flex items-center gap-1.5">
                  <span className="text-amber-300 font-semibold">Nivel {profile.level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeChar.name}</span>
                </div>

                {/* XP Progress Bar */}
                <div className="space-y-0.5">
                  <div className="h-1.5 rounded-sm bg-white/10 overflow-hidden">
                    <div
                      style={{ width: `${xpProgress}%` }}
                      className="h-full bg-amber-400"
                    />
                  </div>
                  <div className="text-[11px] font-mono-hud tabular-nums text-slate-400">
                    {profile.xp} / 1000 XP
                  </div>
                </div>

                {/* Player ID + Copy */}
                <div className="flex items-center gap-1.5 pt-0.5">
                  <span className="text-xs font-mono-hud tabular-nums text-slate-300">
                    ID: <strong className="text-sky-300">{profile.playerId}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="px-2 py-0.5 rounded-sm bg-white/8 hover:bg-white/16 text-[11px] font-mono-hud text-slate-200 inline-flex items-center gap-1 whitespace-nowrap transition-colors"
                  >
                    {copiedId ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>{copiedId ? 'Copiado' : 'Copiar'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Avatar Picker Drawer */}
            {pickingAvatar && (
              <div className="p-2.5 rounded-sm bg-[#121a2e] border border-amber-400/40 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-amber-300">
                  <span>Elige tu foto de perfil</span>
                  <button
                    type="button"
                    onClick={() => setPickingAvatar(false)}
                    className="text-slate-400 hover:text-white text-xs"
                  >
                    Listo
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(Object.keys(CHARACTERS) as CharacterId[]).map((cid) => {
                    const selected =
                      (profile.avatarId ?? profile.selectedCharacter) === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => {
                          setAvatarLoadError(false);
                          onUpdateAvatar(cid);
                          setPickingAvatar(false);
                        }}
                        className={`relative aspect-square rounded-sm overflow-hidden border-2 transition-transform hover:scale-[1.03] ${
                          selected ? 'border-amber-400' : 'border-white/15'
                        }`}
                        title={CHARACTERS[cid].name}
                      >
                        <img
                          src={CHARACTER_AVATARS[cid]}
                          alt={CHARACTERS[cid].name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
                {(profile.linkedAccounts?.google?.avatarUrl ||
                  profile.linkedAccounts?.facebook?.avatarUrl) && (
                  <div className="flex items-center gap-2 pt-1">
                    {profile.linkedAccounts.google?.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarLoadError(false);
                          onUpdateAvatar('google');
                          setPickingAvatar(false);
                        }}
                        className="px-2.5 py-1 rounded-sm bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white"
                      >
                        Usar foto Google
                      </button>
                    )}
                    {profile.linkedAccounts.facebook?.avatarUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarLoadError(false);
                          onUpdateAvatar('facebook');
                          setPickingAvatar(false);
                        }}
                        className="px-2.5 py-1 rounded-sm bg-[#1877F2]/40 hover:bg-[#1877F2]/60 text-[11px] font-semibold text-white"
                      >
                        Usar foto Facebook
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Signature / Bio */}
            <div className="pt-3 border-t border-white/10 space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Firma de jugador</span>
                <button
                  type="button"
                  onClick={() => {
                    setSignatureDraft(
                      profile.signature || 'Rumbo a Gran Maestro en Bermuda'
                    );
                    setEditingSignature((v) => !v);
                  }}
                  className="text-slate-300 hover:text-amber-300 inline-flex items-center gap-1 text-[11px]"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Editar</span>
                </button>
              </div>
              {editingSignature ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onUpdateSignature(signatureDraft);
                    setEditingSignature(false);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <input
                    type="text"
                    maxLength={48}
                    value={signatureDraft}
                    onChange={(e) => setSignatureDraft(e.target.value)}
                    autoFocus
                    className="w-full px-2 py-1 rounded-sm bg-black/45 border border-amber-400/60 text-xs text-white outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded-sm bg-amber-500 text-slate-950 font-bold text-xs shrink-0"
                  >
                    OK
                  </button>
                </form>
              ) : (
                <p className="text-xs text-slate-200 leading-relaxed">
                  {profile.signature || 'Rumbo a Gran Maestro en Bermuda'}
                </p>
              )}
            </div>

            {/* Active Rank Summary (Unboxed clean grid) */}
            <div className="pt-3 border-t border-white/10 grid grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] text-slate-400">BR Clasificatoria</div>
                <div
                  style={{ color: rank.color }}
                  className="font-display font-bold text-sm truncate"
                >
                  {rank.name}
                </div>
                <div className="text-xs font-mono-hud tabular-nums text-slate-300">
                  {profile.rankPoints.toLocaleString('es-ES')} pts
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-400">Duelo Escuadras</div>
                <div
                  style={{ color: clashRank.color }}
                  className="font-display font-bold text-sm truncate"
                >
                  {clashRank.name}
                </div>
                <div className="text-xs font-mono-hud tabular-nums text-amber-300 inline-flex items-center gap-1">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                  <span>{profile.clashStars ?? 0}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Prominent Requested Action Buttons: Ver Logros + Objetos Guardados */}
          <div className="pt-4 mt-4 border-t border-white/10 space-y-2">
            <button
              type="button"
              onClick={() => setTab('logros')}
              className={`w-full py-2.5 px-4 rounded-sm font-display font-bold text-xs flex items-center justify-between transition-colors ${
                tab === 'logros'
                  ? 'bg-amber-500 text-slate-950'
                  : 'bg-white/10 hover:bg-amber-500 hover:text-slate-950 text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <Trophy className="w-4 h-4 shrink-0" />
                <span>Ver Logros</span>
              </span>
              <span className="font-mono-hud tabular-nums text-xs">
                {unlockedAchievementCount}/{achievements.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('objetos')}
              className={`w-full py-2.5 px-4 rounded-sm font-display font-bold text-xs flex items-center justify-between transition-colors ${
                tab === 'objetos'
                  ? 'bg-sky-500 text-slate-950'
                  : 'bg-white/10 hover:bg-sky-500 hover:text-slate-950 text-white'
              }`}
            >
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <Package className="w-4 h-4 shrink-0" />
                <span>Objetos Guardados</span>
              </span>
              <span className="font-mono-hud tabular-nums text-xs">
                {totalStoredObjects}
              </span>
            </button>
          </div>
        </aside>

        {/* RIGHT COLUMN: ACTIVE PROFILE SECTION */}
        <main className="flex-1 bg-[#0d1322] border border-white/10 rounded-sm p-4 overflow-y-auto">
          {/* TAB 1: RESUMEN (Match Stats + Weapon & Character Showcase) */}
          {tab === 'resumen' && (
            <div className="space-y-6">
              {/* Match Stats Strip */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display font-bold text-sm sm:text-base text-white">
                    Estadísticas de Partidas
                  </h2>
                  <span className="text-xs text-slate-400">
                    Temporada Actual · Datos en vivo
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-sm bg-[#121a2e] border border-white/8">
                    <div className="text-xs text-slate-400">Partidas Jugadas</div>
                    <div className="font-mono-hud tabular-nums text-2xl font-bold text-white mt-1">
                      {profile.matches.toLocaleString('es-ES')}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-sm bg-[#121a2e] border border-white/8">
                    <div className="text-xs text-slate-400">Partidas Ganadas</div>
                    <div className="font-mono-hud tabular-nums text-2xl font-bold text-amber-400 mt-1">
                      {profile.booyahs.toLocaleString('es-ES')}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-sm bg-[#121a2e] border border-white/8">
                    <div className="text-xs text-slate-400">% de Victorias</div>
                    <div className="font-mono-hud tabular-nums text-2xl font-bold text-sky-300 mt-1">
                      {winRate}%
                    </div>
                  </div>
                  <div className="p-3.5 rounded-sm bg-[#121a2e] border border-white/8">
                    <div className="text-xs text-slate-400">Eliminaciones / K·D</div>
                    <div className="font-mono-hud tabular-nums text-2xl font-bold text-emerald-300 mt-1">
                      {profile.totalKills.toLocaleString('es-ES')}
                      <span className="text-xs font-normal text-slate-400 ml-1.5">
                        ({kdRatio})
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Character Collection Quick Showcase */}
              <section className="space-y-3 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-sm sm:text-base text-white">
                      Colección de Personajes
                    </h2>
                    <p className="text-xs text-slate-400">
                      Activo: {activeChar.name} · {activeChar.skillName}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setTab('coleccion')}
                    className="px-3 py-1.5 rounded-sm bg-white/8 hover:bg-white/16 text-xs font-display font-bold text-amber-300 whitespace-nowrap"
                  >
                    Ver Colección Completa
                  </button>
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {(Object.keys(CHARACTERS) as CharacterId[]).map((cid) => {
                    const ch = CHARACTERS[cid];
                    const selected = profile.selectedCharacter === cid;
                    return (
                      <button
                        key={cid}
                        type="button"
                        onClick={() => onSelectCharacter(cid)}
                        className={`p-2.5 rounded-sm border text-left transition-colors flex items-center gap-2.5 ${
                          selected
                            ? 'bg-amber-500/15 border-amber-400 text-white'
                            : 'bg-[#121a2e] border-white/8 hover:border-white/25 text-slate-200'
                        }`}
                      >
                        <img
                          src={CHARACTER_AVATARS[cid]}
                          alt={ch.name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-sm object-cover shrink-0 border border-white/15"
                        />
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs truncate">
                            {ch.name}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {ch.role}
                          </div>
                          <div className="text-[11px] font-semibold text-amber-300 mt-0.5">
                            {selected ? 'Equipado' : 'Seleccionar'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Weapon & Skin Collection Quick Showcase */}
              <section className="space-y-3 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display font-bold text-sm sm:text-base text-white">
                      Colección de Armas y Skins
                    </h2>
                    <p className="text-xs text-slate-400">
                      {EQUIPPABLE_WEAPONS.length} armas disponibles · {ownedWeaponSkins.length}{' '}
                      skins desbloqueadas
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenArmory}
                    className="px-3 py-1.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-display font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    <span>Abrir Armería</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {/* Equipped Primary & Secondary */}
                  {(
                    [
                      { label: 'Arma Principal', wid: profile.loadout.primary },
                      { label: 'Arma Secundaria', wid: profile.loadout.secondary },
                    ] as const
                  ).map((slotItem) => {
                    const weapon = slotItem.wid ? WEAPONS[slotItem.wid] : null;
                    const skinId = slotItem.wid
                      ? profile.equippedWeaponSkins?.[slotItem.wid]
                      : null;
                    const skin = skinId
                      ? WEAPON_SKINS.find((s) => s.id === skinId)
                      : null;

                    return (
                      <div
                        key={slotItem.label}
                        className="p-3 rounded-sm bg-[#121a2e] border border-white/10 space-y-1"
                      >
                        <div className="text-[11px] text-slate-400">{slotItem.label}</div>
                        <div className="font-display font-bold text-sm text-white truncate">
                          {weapon ? weapon.name : 'Sin equipar'}
                        </div>
                        <div className="text-xs text-sky-300 truncate">
                          {skin ? `Skin: ${skin.name}` : weapon ? weapon.category : 'Vacío'}
                        </div>
                      </div>
                    );
                  })}

                  {/* Highlighted Owned Skin */}
                  <div className="p-3 rounded-sm bg-[#121a2e] border border-white/10 space-y-1">
                    <div className="text-[11px] text-slate-400">Skins en propiedad</div>
                    <div className="font-mono-hud tabular-nums text-lg font-bold text-amber-300">
                      {ownedWeaponSkins.length} / {WEAPON_SKINS.length}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab('coleccion')}
                      className="text-xs font-semibold text-sky-300 hover:text-sky-200 underline underline-offset-2"
                    >
                      Explorar armas y skins
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* TAB 2: COLECCIÓN COMPLETA DE ARMAS Y PERSONAJES */}
          {tab === 'coleccion' && (
            <div className="space-y-6">
              {/* Characters */}
              <section className="space-y-3">
                <h2 className="font-display font-bold text-sm sm:text-base text-white">
                  Personajes ({Object.keys(CHARACTERS).length})
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {(Object.keys(CHARACTERS) as CharacterId[]).map((cid) => {
                    const ch = CHARACTERS[cid];
                    const selected = profile.selectedCharacter === cid;
                    return (
                      <div
                        key={cid}
                        className={`p-3 rounded-sm border flex items-center justify-between gap-3 ${
                          selected
                            ? 'bg-amber-500/12 border-amber-400'
                            : 'bg-[#121a2e] border-white/10'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={CHARACTER_AVATARS[cid]}
                            alt={ch.name}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-sm object-cover border border-white/20 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm text-white truncate">
                              {ch.name}
                            </div>
                            <div className="text-xs text-amber-300">
                              {ch.role} · {ch.skillName}
                            </div>
                            <p className="text-xs text-slate-300 mt-0.5 line-clamp-2">
                              {ch.skillDesc}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectCharacter(cid)}
                          className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold shrink-0 whitespace-nowrap ${
                            selected
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                          }`}
                        >
                          {selected ? 'Equipado' : 'Equipar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Weapons & Skins */}
              <section className="space-y-3 pt-4 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-sm sm:text-base text-white">
                    Colección de Armas ({filteredWeapons.length})
                  </h2>
                  <div className="flex items-center gap-1 bg-white/5 p-1 rounded-sm border border-white/10">
                    <button
                      type="button"
                      onClick={() => setCollectionFilter('all')}
                      className={`px-3 py-1 rounded-sm text-xs font-semibold whitespace-nowrap ${
                        collectionFilter === 'all'
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Todas las armas
                    </button>
                    <button
                      type="button"
                      onClick={() => setCollectionFilter('owned_skins')}
                      className={`px-3 py-1 rounded-sm text-xs font-semibold whitespace-nowrap ${
                        collectionFilter === 'owned_skins'
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Con skins propias
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredWeapons.map((wid) => {
                    const w = WEAPONS[wid];
                    const skinsForWeapon = ownedWeaponSkins.filter(
                      (s) => s.weaponId === wid
                    );
                    const equippedSkinId = profile.equippedWeaponSkins?.[wid];
                    const isPrimary = profile.loadout.primary === wid;
                    const isSecondary = profile.loadout.secondary === wid;

                    return (
                      <div
                        key={wid}
                        className="p-3 rounded-sm bg-[#121a2e] border border-white/10 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-display font-bold text-sm text-white flex items-center gap-2">
                              <span>{w.name}</span>
                              <span className="text-xs font-mono-hud text-slate-400">
                                {w.category}
                              </span>
                            </div>
                            <div className="text-xs font-mono-hud tabular-nums text-slate-300 mt-0.5">
                              Daño {w.damage} · Alcance {w.range}m · Cargador {w.magSize}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onEquipSlotWeapon(0, wid)}
                              className={`px-2 py-1 rounded-sm text-[11px] font-bold whitespace-nowrap ${
                                isPrimary
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-white/10 hover:bg-white/20 text-slate-200'
                              }`}
                            >
                              {isPrimary ? 'Slot 1' : 'Poner 1'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onEquipSlotWeapon(1, wid)}
                              className={`px-2 py-1 rounded-sm text-[11px] font-bold whitespace-nowrap ${
                                isSecondary
                                  ? 'bg-sky-400 text-slate-950'
                                  : 'bg-white/10 hover:bg-white/20 text-slate-200'
                              }`}
                            >
                              {isSecondary ? 'Slot 2' : 'Poner 2'}
                            </button>
                          </div>
                        </div>

                        {skinsForWeapon.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/8">
                            {skinsForWeapon.map((skin) => {
                              const isSkinEq = equippedSkinId === skin.id;
                              return (
                                <button
                                  key={skin.id}
                                  type="button"
                                  onClick={() => onToggleEquipWeaponSkin(skin)}
                                  className={`px-2.5 py-1 rounded-sm text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                                    isSkinEq
                                      ? 'bg-amber-500 text-slate-950 font-bold'
                                      : 'bg-white/8 hover:bg-white/16 text-slate-200'
                                  }`}
                                >
                                  <span
                                    style={{ backgroundColor: skin.accentColor }}
                                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                                  />
                                  <span>{skin.name}</span>
                                  {isSkinEq && <Check className="w-3 h-3" />}
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="text-xs text-slate-400 pt-1 border-t border-white/8">
                            Aspecto base equipado
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* TAB 3: LOGROS */}
          {tab === 'logros' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-white">
                    Logros del Jugador
                  </h2>
                  <p className="text-xs text-slate-400">
                    {unlockedAchievementCount} de {achievements.length} logros completados según tu historial real
                  </p>
                </div>
                <div className="text-xs font-mono-hud tabular-nums text-amber-300 font-bold">
                  Progreso total:{' '}
                  {Math.round((unlockedAchievementCount / achievements.length) * 100)}%
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {achievements.map((ach) => {
                  const pct = Math.min(100, Math.round((ach.current / ach.target) * 100));
                  return (
                    <div
                      key={ach.id}
                      className={`p-3.5 rounded-sm border space-y-2 ${
                        ach.unlocked
                          ? 'bg-amber-500/12 border-amber-400/70'
                          : 'bg-[#121a2e] border-white/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] text-slate-400">{ach.category}</div>
                          <div className="font-display font-bold text-sm text-white">
                            {ach.title}
                          </div>
                        </div>
                        <span
                          className={`text-xs font-semibold inline-flex items-center gap-1 shrink-0 ${
                            ach.unlocked ? 'text-emerald-300' : 'text-slate-400'
                          }`}
                        >
                          {ach.unlocked ? (
                            <Award className="w-4 h-4 text-amber-400" />
                          ) : (
                            <Swords className="w-4 h-4 text-slate-500" />
                          )}
                          <span>{ach.unlocked ? 'Completado' : 'En progreso'}</span>
                        </span>
                      </div>

                      <p className="text-xs text-slate-300">{ach.description}</p>

                      <div className="space-y-1">
                        <div className="h-1.5 rounded-sm bg-white/10 overflow-hidden">
                          <div
                            style={{ width: `${pct}%` }}
                            className={`h-full ${
                              ach.unlocked ? 'bg-amber-400' : 'bg-sky-400'
                            }`}
                          />
                        </div>
                        <div className="flex items-center justify-between text-xs font-mono-hud tabular-nums text-slate-400">
                          <span>
                            {ach.current.toLocaleString('es-ES')} /{' '}
                            {ach.target.toLocaleString('es-ES')}
                          </span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: OBJETOS GUARDADOS */}
          {tab === 'objetos' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-base text-white">
                    Objetos Guardados ({totalStoredObjects})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Cosméticos, skins de armas y emotes guardados en tu cuenta
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 bg-white/5 p-1 rounded-sm border border-white/10">
                    {(
                      [
                        { id: 'all', label: 'Todo' },
                        { id: 'ropa', label: 'Ropa y Colección' },
                        { id: 'armas', label: 'Armas' },
                        { id: 'emotes', label: 'Emotes' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setVaultFilter(f.id)}
                        className={`px-2.5 py-1 rounded-sm text-xs font-semibold whitespace-nowrap ${
                          vaultFilter === f.id
                            ? 'bg-sky-500 text-slate-950 font-bold'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={onOpenInventory}
                    className="px-3 py-1.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs whitespace-nowrap"
                  >
                    Abrir Inventario
                  </button>
                </div>
              </div>

              {/* Cosmetics & Collection */}
              {(vaultFilter === 'all' || vaultFilter === 'ropa') && (
                <section className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Ropa, Tablas, Paracaídas, Bolos y Alas ({ownedCosmetics.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {ownedCosmetics.map((item) => {
                      const equipped = profile.equippedCosmetics?.[item.slot] === item.id;
                      return (
                        <div
                          key={item.id}
                          className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                            equipped
                              ? 'bg-amber-500/12 border-amber-400'
                              : 'bg-[#121a2e] border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              style={{
                                backgroundColor: item.color,
                                borderColor: item.accentColor ?? '#ffffff',
                              }}
                              className="w-8 h-8 rounded-sm border-2 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-display font-bold text-xs text-white truncate">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {item.source === 'luck' ? 'Luck Royale' : 'Tienda'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleEquipCosmetic(item)}
                            className={`px-3 py-1 rounded-sm text-xs font-bold shrink-0 whitespace-nowrap ${
                              equipped
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipada' : 'Equipar'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Weapon Skins */}
              {(vaultFilter === 'all' || vaultFilter === 'armas') && (
                <section className="space-y-2 pt-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Skins de Armas ({ownedWeaponSkins.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {ownedWeaponSkins.map((skin) => {
                      const equipped =
                        profile.equippedWeaponSkins?.[skin.weaponId] === skin.id;
                      return (
                        <div
                          key={skin.id}
                          className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                            equipped
                              ? 'bg-amber-500/12 border-amber-400'
                              : 'bg-[#121a2e] border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              style={{
                                backgroundColor: skin.primaryColor,
                                borderColor: skin.accentColor,
                              }}
                              className="w-8 h-8 rounded-sm border-2 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="font-display font-bold text-xs text-white truncate">
                                {skin.name}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {WEAPONS[skin.weaponId].name} ·{' '}
                                {skin.source === 'luck' ? 'Luck Royale' : 'Tienda'}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleEquipWeaponSkin(skin)}
                            className={`px-3 py-1 rounded-sm text-xs font-bold shrink-0 whitespace-nowrap ${
                              equipped
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            }`}
                          >
                            {equipped ? 'Equipada' : 'Equipar'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Emotes */}
              {(vaultFilter === 'all' || vaultFilter === 'emotes') && (
                <section className="space-y-2 pt-2">
                  <h3 className="text-xs font-semibold text-slate-300">
                    Emotes ({unlockedEmotes.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {unlockedEmotes.map((em) => {
                      const isEq = equippedEmotes.includes(em.id);
                      return (
                        <div
                          key={em.id}
                          className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                            isEq
                              ? 'bg-amber-500/12 border-amber-400'
                              : 'bg-[#121a2e] border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-8 h-8 rounded-sm bg-purple-500/20 border border-purple-400/50 flex items-center justify-center shrink-0">
                              <Sparkles className="w-4 h-4 text-purple-300" />
                            </span>
                            <div className="min-w-0">
                              <div className="font-display font-bold text-xs text-white truncate">
                                {em.name}
                              </div>
                              <div className="text-[11px] text-slate-400">{em.subtitle}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onTriggerEmote(em.id);
                              }}
                              className="px-2.5 py-1 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap"
                            >
                              Probar
                            </button>
                            <button
                              type="button"
                              onClick={() => onToggleEquipEmote(em.id)}
                              className={`px-2.5 py-1 rounded-sm text-xs font-bold whitespace-nowrap ${
                                isEq
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                              }`}
                            >
                              {isEq ? 'Equipado' : 'Equipar'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* TAB 5: RANGOS Y CUENTA */}
          {tab === 'cuenta' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Account Linking & Session */}
              <div className="space-y-3">
                <h2 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-sky-400" />
                  <span>Cuentas Vinculadas y Sesión</span>
                </h2>

                {linkError && (
                  <div className="p-2.5 rounded-sm bg-red-950/90 border border-red-400/50 text-xs text-red-100">
                    {linkError}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 p-3 rounded-sm bg-[#121a2e] border border-white/10">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-white text-slate-900 font-black text-xs flex items-center justify-center shrink-0">
                        G
                      </span>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-xs text-white">Google</div>
                        <div className="text-xs text-slate-400 truncate">
                          {profile.linkedAccounts?.google
                            ? profile.linkedAccounts.google.email ||
                              profile.linkedAccounts.google.name
                            : 'No vinculada'}
                        </div>
                      </div>
                    </div>
                    {profile.linkedAccounts?.google ? (
                      <button
                        type="button"
                        onClick={() => onUnlinkProvider('google')}
                        className="px-3 py-1.5 rounded-sm bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 text-red-200 text-xs font-bold shrink-0"
                      >
                        Desvincular
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={linkingProvider === 'google'}
                        onClick={() => onLinkProvider('google')}
                        className="px-3 py-1.5 rounded-sm bg-white hover:bg-slate-200 text-slate-950 text-xs font-bold shrink-0 disabled:opacity-60"
                      >
                        {linkingProvider === 'google' ? 'Conectando...' : 'Vincular'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 p-3 rounded-sm bg-[#121a2e] border border-white/10">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-7 h-7 rounded-full bg-[#1877F2] text-white font-black text-xs flex items-center justify-center shrink-0">
                        f
                      </span>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-xs text-white">
                          Facebook
                        </div>
                        <div className="text-xs text-slate-400 truncate">
                          {profile.linkedAccounts?.facebook
                            ? profile.linkedAccounts.facebook.email ||
                              profile.linkedAccounts.facebook.name
                            : 'No vinculada'}
                        </div>
                      </div>
                    </div>
                    {profile.linkedAccounts?.facebook ? (
                      <button
                        type="button"
                        onClick={() => onUnlinkProvider('facebook')}
                        className="px-3 py-1.5 rounded-sm bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 text-red-200 text-xs font-bold shrink-0"
                      >
                        Desvincular
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={linkingProvider === 'facebook'}
                        onClick={() => onLinkProvider('facebook')}
                        className="px-3 py-1.5 rounded-sm bg-[#1877F2] hover:bg-[#1e83ff] text-white text-xs font-bold shrink-0 disabled:opacity-60"
                      >
                        {linkingProvider === 'facebook' ? 'Conectando...' : 'Vincular'}
                      </button>
                    )}
                  </div>
                </div>

                {onSwitchAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSwitchAccount();
                    }}
                    className="w-full py-2.5 px-4 rounded-sm bg-white/8 hover:bg-white/16 border border-white/15 text-xs font-display font-bold text-slate-100 transition-colors"
                  >
                    Cambiar de cuenta / Cerrar sesión
                  </button>
                )}
              </div>

              {/* Rank Tables */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-sm sm:text-base text-white flex items-center gap-2">
                    <Shield className="w-4 h-4 text-amber-400" />
                    <span>Tabla de Rangos</span>
                  </h2>
                  <div className="flex items-center gap-1 bg-white/5 p-1 rounded-sm border border-white/10">
                    <button
                      type="button"
                      onClick={() => setRankTab('br')}
                      className={`px-2.5 py-1 rounded-sm text-xs font-bold whitespace-nowrap ${
                        rankTab === 'br'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      BR · Puntos
                    </button>
                    <button
                      type="button"
                      onClick={() => setRankTab('clash')}
                      className={`px-2.5 py-1 rounded-sm text-xs font-bold whitespace-nowrap ${
                        rankTab === 'clash'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Duelo Escuadras
                    </button>
                  </div>
                </div>

                <div className="max-h-[340px] overflow-y-auto space-y-1 pr-1">
                  {rankTab === 'br'
                    ? RANK_TIERS.map((tier) => {
                        const isCurrent = rank.name === tier.name;
                        const unlocked = profile.rankPoints >= tier.minPoints;
                        return (
                          <div
                            key={tier.name}
                            className={`px-3 py-1.5 rounded-sm border flex items-center justify-between text-xs ${
                              isCurrent
                                ? 'bg-amber-500/18 border-amber-400/70 text-white'
                                : unlocked
                                  ? 'bg-[#121a2e] border-white/12 text-slate-200'
                                  : 'bg-white/[0.02] border-white/8 text-slate-400'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                style={{ backgroundColor: tier.color }}
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                              />
                              <span className="font-display font-bold">{tier.name}</span>
                            </div>
                            <span className="font-mono-hud tabular-nums text-[11px]">
                              {tier.minPoints.toLocaleString('es-ES')}
                              {tier.nextPoints !== null
                                ? ` – ${(tier.nextPoints - 1).toLocaleString('es-ES')} pts`
                                : '+ pts'}
                            </span>
                          </div>
                        );
                      })
                    : CLASH_RANK_TIERS.map((tier) => {
                        const stars = profile.clashStars ?? 0;
                        const isCurrent = clashRank.name === tier.name;
                        const unlocked = stars >= tier.minStars;
                        return (
                          <div
                            key={tier.name}
                            className={`px-3 py-1.5 rounded-sm border flex items-center justify-between text-xs ${
                              isCurrent
                                ? 'bg-amber-500/18 border-amber-400/70 text-white'
                                : unlocked
                                  ? 'bg-[#121a2e] border-white/12 text-slate-200'
                                  : 'bg-white/[0.02] border-white/8 text-slate-400'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span
                                style={{ backgroundColor: tier.color }}
                                className="w-2.5 h-2.5 rounded-sm shrink-0"
                              />
                              <span className="font-display font-bold">{tier.name}</span>
                            </div>
                            <span className="font-mono-hud tabular-nums text-[11px] inline-flex items-center gap-1">
                              <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                              {tier.starsToNext !== null ? `${tier.starsToNext} ★` : '+65 ★'}
                            </span>
                          </div>
                        );
                      })}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
