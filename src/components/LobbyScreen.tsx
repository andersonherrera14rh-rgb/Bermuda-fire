import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Crown,
  Diamond,
  Feather,
  Flame,
  Layers,
  LogOut,
  Mail,
  Map as MapIcon,
  Megaphone,
  Package,
  PartyPopper,
  Play,
  Search,
  Settings,
  Shield,
  ShoppingCart,
  Smile,
  Snowflake,
  Sparkles,
  Swords,
  User,
  UserPlus,
  UserSearch,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  BR_TEAM_SIZE_META,
  CHARACTERS,
  COSMETIC_ITEMS,
  EMOTE_DEFS,
  EmoteDef,
  getClashRankInfo,
  getRankInfo,
  MAP_DEFS,
  MAP_ORDER,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/constants';
import {
  type EvoSkinId,
  getEvoLevelForSkin,
  getEvoSkinForEmote,
  hasUnlockedEmote,
} from '../game/evoWeapons';
import {
  BrTeamSize,
  CharacterId,
  CosmeticItemDef,
  CosmeticSlot,
  EmoteId,
  EntranceId,
  EntrancePlaybackState,
  GameMailMessage,
  GameMode,
  GameSettings,
  LiveOpsSnapshot,
  MailAttachment,
  MailCategory,
  MapId,
  PlayerProfile,
  SkillLoadout,
  SocialStateResponse,
  WeaponId,
  WeaponSkinDef,
} from '../game/types';
import {
  CHARACTER_AVATARS,
  resolveProfileAvatarUrl,
  resolvePublicAvatarUrl,
} from '../lib/avatars';
import type { InboxStateResponse } from '../lib/mailClient';
import { OAuthProvider } from '../lib/oauthClient';
import { FriendsSearchModal, SocialModalTab } from './FriendsSearchModal';
import { InventoryModal, InventorySectionId } from './InventoryModal';
import { LuckPrize, LuckRoyaleView } from './LuckRoyaleView';
import { MailModal } from './MailModal';
import { PlayerBadges } from './PlayerBadges';
import { PlayerProfileModal } from './PlayerProfileModal';
import { SpecialSkillsModal } from './SpecialSkillsModal';
import { ArmoryView, WeaponsModal } from './WeaponsModal';

interface LobbyScreenProps {
  profile: PlayerProfile;
  selectedMode: GameMode;
  brTeamSize: BrTeamSize;
  settings: GameSettings;
  isLandscapeLayout: boolean;
  rotated90: boolean;
  linkingProvider?: OAuthProvider | null;
  linkError?: string | null;
  onSelectMode: (mode: GameMode) => void;
  onSelectBrTeamSize: (size: BrTeamSize, options?: { silent?: boolean }) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onSelectWeapon: (id: WeaponId) => void;
  onEquipSlotWeapon: (slot: 0 | 1, id: WeaponId) => void;
  onUnequipSlotWeapon: (slot: 0 | 1) => void;
  onToggleDropLoadout: () => void;
  onRotateCharacter: (dx: number, dy?: number) => void;
  onStartMatch: () => void;
  onOpenSettings: () => void;
  onToggleSound: () => void;
  onUpdateNickname: (name: string) => void;
  onUpdateAvatar: (avatarId: CharacterId | 'google' | 'facebook') => void;
  onUpdateSignature: (signature: string) => void;
  onLinkProvider: (provider: OAuthProvider) => void;
  onUnlinkProvider: (provider: OAuthProvider) => void;
  onDiamondSpin: (costDiamonds: number, prize: LuckPrize) => void;
  onBuyCosmetic: (item: CosmeticItemDef) => void;
  onToggleEquipCosmetic: (item: CosmeticItemDef) => void;
  onBuyWeaponSkin: (skin: WeaponSkinDef) => void;
  onToggleEquipWeaponSkin: (skin: WeaponSkinDef) => void;
  onBuyEmote: (em: EmoteDef) => void;
  onToggleEquipEmote: (id: EmoteId) => void;
  onTriggerEmote: (id: EmoteId) => void;
  onCancelEmote: () => void;
  onUpdateSkillLoadout: (next: SkillLoadout) => void;
  onLuckFocusChange: (open: boolean) => void;
  onSwitchAccount?: () => void;
  inbox: InboxStateResponse | null;
  mailLoading: boolean;
  onRefreshMail: () => void;
  onSelectMailMessage: (msg: GameMailMessage) => void;
  onClaimMailOne: (mailId: string) => Promise<void>;
  onClaimMailAll: () => Promise<void>;
  onDeleteMailOne: (mailId: string) => Promise<void>;
  onClearReadMail: () => Promise<void>;
  onSendModeratorMail: (payload: {
    title: string;
    body: string;
    category: MailCategory;
    targetPlayerId: string;
    attachments: MailAttachment[];
  }) => Promise<{ ok: boolean; error?: string }>;
  onToggleModeratorRole: (
    targetPlayerId: string,
    isModerator: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  storeToast?: string | null;
  socialState: SocialStateResponse | null;
  socialLoading: boolean;
  onRefreshSocial: () => Promise<void> | void;
  onAcceptMatchInvite: (
    mode: GameMode,
    fromNickname: string,
    options?: { teamSize?: BrTeamSize; joinedParty?: boolean }
  ) => void;
  onAcceptIncomingInvite: (
    inviteId: string,
    mode: GameMode,
    fromNickname: string
  ) => Promise<void>;
  onQuickInviteFriend: (targetPlayerId: string) => Promise<void>;
  onLeaveParty: () => Promise<void>;
  onKickPartyMember: (targetPlayerId: string) => Promise<void>;
  onCancelMatchInvite: (inviteId: string) => Promise<void>;
  entranceState: EntrancePlaybackState | null;
  onPreviewEntrance: (id: EntranceId) => void;
  onCancelEntrance: () => void;
  onEvoShowcaseChange?: (skinId: string | null, level: number) => void;
  onPreviewEvoFire?: () => void;
  onPreviewEvoKill?: () => void;
  liveOps?: LiveOpsSnapshot | null;
  isOwner?: boolean;
  isStaff?: boolean;
  selectedMap?: MapId;
  onSelectMap?: (mapId: MapId) => void;
  onUpgradeEvoWeapon?: (skinId: EvoSkinId) => void;
  onOpenOwnerPanel?: () => void;
  onOpenCollabs?: () => void;
  onOpenDevPanel?: () => void;
}

type DrawerTab =
  | 'none'
  | 'store'
  | 'inventory'
  | 'armory'
  | 'special'
  | 'profile'
  | 'announcements'
  | 'mail'
  | 'social';

type StoreTabId = 'clothes' | 'weapons' | 'emotes' | 'entrances' | 'characters';

const MODE_META: Record<GameMode, { title: string; subtitle: string; badge: string }> = {
  br_bermuda: { title: 'BR-CLASIFICATORIA', subtitle: 'Mapa Bermuda · 30 Jug.', badge: 'T1' },
  clash_squad: { title: 'DUELO DE ESCUADRAS', subtitle: '4v4 · Primero a 4 rondas · Tienda', badge: 'DE' },
  training: { title: 'ENTRENAMIENTO', subtitle: 'Práctica Libre · Armas', badge: 'ENT' },
};

export function LobbyScreen({
  profile,
  selectedMode,
  brTeamSize,
  settings,
  isLandscapeLayout,
  rotated90,
  linkingProvider,
  linkError,
  onSelectMode,
  onSelectBrTeamSize,
  onSelectCharacter,
  onSelectWeapon,
  onEquipSlotWeapon,
  onUnequipSlotWeapon,
  onToggleDropLoadout,
  onRotateCharacter,
  onStartMatch,
  onOpenSettings,
  onToggleSound,
  onUpdateNickname,
  onUpdateAvatar,
  onUpdateSignature,
  onLinkProvider,
  onUnlinkProvider,
  onDiamondSpin,
  onBuyCosmetic,
  onToggleEquipCosmetic,
  onBuyWeaponSkin,
  onToggleEquipWeaponSkin,
  onBuyEmote,
  onToggleEquipEmote,
  onTriggerEmote,
  onCancelEmote,
  onUpdateSkillLoadout,
  onLuckFocusChange,
  onSwitchAccount,
  inbox,
  mailLoading,
  onRefreshMail,
  onSelectMailMessage,
  onClaimMailOne,
  onClaimMailAll,
  onDeleteMailOne,
  onClearReadMail,
  onSendModeratorMail,
  onToggleModeratorRole,
  storeToast,
  socialState,
  socialLoading,
  onRefreshSocial,
  onAcceptMatchInvite,
  onAcceptIncomingInvite,
  onQuickInviteFriend,
  onLeaveParty,
  onKickPartyMember,
  onCancelMatchInvite,
  entranceState,
  onPreviewEntrance,
  onCancelEntrance,
  onEvoShowcaseChange,
  onPreviewEvoFire,
  onPreviewEvoKill,
  liveOps = null,
  isOwner = false,
  isStaff = false,
  selectedMap = 'bermuda',
  onSelectMap,
  onUpgradeEvoWeapon,
  onOpenOwnerPanel,
  onOpenCollabs,
  onOpenDevPanel,
}: LobbyScreenProps) {
  const [drawer, setDrawer] = useState<DrawerTab>('none');
  const [storeTab, setStoreTab] = useState<StoreTabId>('clothes');
  const [storeSlotFilter, setStoreSlotFilter] = useState<'ALL' | CosmeticSlot>('ALL');
  const [storeWeaponFilter, setStoreWeaponFilter] = useState<'ALL' | WeaponId>('ALL');
  const [invInitialSection, setInvInitialSection] = useState<InventorySectionId>('ropa');
  const [socialInitialTab, setSocialInitialTab] = useState<SocialModalTab>('buscar');
  const [socialInitialSearchId, setSocialInitialSearchId] = useState('');
  const [invitingFriendId, setInvitingFriendId] = useState<string | null>(null);
  const [acceptingInviteId, setAcceptingInviteId] = useState<string | null>(null);
  const [partyBusyKey, setPartyBusyKey] = useState<string | null>(null);
  const [dismissedInviteIds, setDismissedInviteIds] = useState<string[]>([]);
  const [luckOpen, setLuckOpen] = useState(false);
  const [emoteMenuOpen, setEmoteMenuOpen] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [squadCollapsed, setSquadCollapsed] = useState(!isLandscapeLayout);
  const [avatarImgFailed, setAvatarImgFailed] = useState(false);
  const [armoryInitialView, setArmoryInitialView] = useState<ArmoryView>('hub');
  const [armoryInitialEvoSkin, setArmoryInitialEvoSkin] = useState<string | undefined>(undefined);
  const [evoEmoteReturnSkin, setEvoEmoteReturnSkin] = useState<string | null>(null);
  const evoEmoteStartRef = useRef<number | null>(null);
  const evoEmoteTimerRef = useRef<number | null>(null);

  const clearEvoEmotePreview = () => {
    if (evoEmoteStartRef.current !== null) {
      window.clearTimeout(evoEmoteStartRef.current);
      evoEmoteStartRef.current = null;
    }
    if (evoEmoteTimerRef.current !== null) {
      window.clearTimeout(evoEmoteTimerRef.current);
      evoEmoteTimerRef.current = null;
    }
    setEvoEmoteReturnSkin(null);
  };

  useEffect(() => {
    return () => {
      if (evoEmoteStartRef.current !== null) window.clearTimeout(evoEmoteStartRef.current);
      if (evoEmoteTimerRef.current !== null) window.clearTimeout(evoEmoteTimerRef.current);
    };
  }, []);

  const hasAscensoEmote = Boolean(
    profile.luckObtainedIds?.includes('ascenso_emote') || profile.hasAngelWings
  );
  const ownedEmoteIds = profile.ownedEmoteIds ?? ['booyah', 'saludo'];
  const ownedWeaponSkinIds = profile.ownedWeaponSkinIds ?? [];
  const equippedEmotes = profile.equippedEmotes ?? ['booyah', 'saludo'];

  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const rank = getRankInfo(profile.rankPoints);
  const clashRank = getClashRankInfo(profile.clashStars ?? 0);
  const isClashSelected = selectedMode === 'clash_squad';
  const activeChar = CHARACTERS[profile.selectedCharacter];
  const modeInfo = MODE_META[selectedMode];
  const mailBadgeCount = inbox
    ? inbox.messages.filter((m) => !m.read || (m.attachments.length > 0 && !m.claimed)).length
    : 0;
  const socialBadgeCount = socialState
    ? socialState.incomingFriendRequests.length + socialState.incomingMatchInvites.length
    : 0;
  const friendsList = socialState?.friends ?? [];
  const party = socialState?.party ?? null;
  const isInParty = Boolean(party && party.members.length > 1);
  const isPartyLeader = !isInParty || party?.leaderId === profile.playerId;
  const partyMemberIds = new Set((party?.members ?? []).map((m) => m.playerId));
  const partyAllies = (party?.members ?? []).filter((m) => m.playerId !== profile.playerId);
  const pendingBrInvites = (socialState?.outgoingMatchInvites ?? []).filter(
    (inv) => inv.mode === 'br_bermuda' && !partyMemberIds.has(inv.toPlayerId)
  );
  const outgoingInviteTargets = new Set(
    (socialState?.outgoingMatchInvites ?? []).map((inv) => inv.toPlayerId)
  );
  const visibleIncomingInvite =
    drawer !== 'social'
      ? (socialState?.incomingMatchInvites ?? []).find(
          (inv) => !dismissedInviteIds.includes(inv.id)
        ) ?? null
      : null;

  const changeDrawer = (next: DrawerTab) => {
    if (next !== drawer) {
      onCancelEmote();
      clearEvoEmotePreview();
      setArmoryInitialView('hub');
      setArmoryInitialEvoSkin(undefined);
      setEmoteMenuOpen(false);
      setModeMenuOpen(false);
      setDrawer(next);
    }
  };

  const handlePreviewEvoEmote = (emoteId: EmoteId, skinId: string) => {
    onEvoShowcaseChange?.(null, 7);
    clearEvoEmotePreview();
    setEvoEmoteReturnSkin(skinId);
    setEmoteMenuOpen(false);
    setModeMenuOpen(false);
    setDrawer('none');
    evoEmoteStartRef.current = window.setTimeout(() => {
      evoEmoteStartRef.current = null;
      onTriggerEmote(emoteId);
    }, 30);
    evoEmoteTimerRef.current = window.setTimeout(() => {
      setEvoEmoteReturnSkin(null);
      evoEmoteTimerRef.current = null;
    }, 6400);
  };

  const handleReturnToEvoArmory = () => {
    const skinId = evoEmoteReturnSkin;
    clearEvoEmotePreview();
    onCancelEmote();
    setEmoteMenuOpen(false);
    setModeMenuOpen(false);
    setArmoryInitialView('evo');
    setArmoryInitialEvoSkin(skinId ?? undefined);
    setDrawer('armory');
  };

  const restoreDrawerRef = useRef<{
    drawer: DrawerTab;
    storeTab?: StoreTabId;
    invSection?: InventorySectionId;
  } | null>(null);
  const wasEntranceActiveRef = useRef(false);

  const changeStoreTab = (next: StoreTabId) => {
    if (next !== storeTab) {
      onCancelEmote();
      setStoreTab(next);
    }
  };

  const handlePreviewEntranceFromUi = (id: EntranceId, from: 'store' | 'inventory') => {
    restoreDrawerRef.current =
      from === 'store'
        ? { drawer: 'store', storeTab }
        : { drawer: 'inventory', invSection: 'entradas' };
    setEmoteMenuOpen(false);
    setModeMenuOpen(false);
    setDrawer('none');
    onPreviewEntrance(id);
  };

  useEffect(() => {
    const active = Boolean(entranceState?.active);
    if (active) {
      setEmoteMenuOpen(false);
      setModeMenuOpen(false);
      if (!restoreDrawerRef.current) {
        setDrawer((cur) => (cur === 'social' ? 'none' : cur));
      }
      wasEntranceActiveRef.current = true;
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onCancelEntrance();
        }
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
    if (wasEntranceActiveRef.current) {
      wasEntranceActiveRef.current = false;
      const saved = restoreDrawerRef.current;
      restoreDrawerRef.current = null;
      if (saved) {
        if (saved.storeTab) setStoreTab(saved.storeTab);
        if (saved.invSection) setInvInitialSection(saved.invSection);
        setDrawer(saved.drawer);
      }
    }
  }, [entranceState?.active, onCancelEntrance]);

  const openLuckRoyale = (open: boolean) => {
    if (open !== luckOpen) {
      onCancelEmote();
      clearEvoEmotePreview();
    }
    setEmoteMenuOpen(false);
    setModeMenuOpen(false);
    setLuckOpen(open);
    if (open) setDrawer('none');
    onLuckFocusChange(open);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const rawDx = e.clientX - dragRef.current.lastX;
    const rawDy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    const dx = rotated90 ? rawDy : rawDx;
    const dy = rotated90 ? -rawDx : rawDy;
    onRotateCharacter(dx, dy);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const openSocialModal = (tab: SocialModalTab = 'buscar', searchId = '') => {
    setSocialInitialTab(tab);
    setSocialInitialSearchId(searchId);
    changeDrawer('social');
    void onRefreshSocial();
  };

  const handleQuickInvite = async (targetPlayerId: string) => {
    if (
      invitingFriendId ||
      outgoingInviteTargets.has(targetPlayerId) ||
      partyMemberIds.has(targetPlayerId) ||
      (isInParty && !isPartyLeader)
    ) {
      return;
    }
    setInvitingFriendId(targetPlayerId);
    try {
      await onQuickInviteFriend(targetPlayerId);
    } finally {
      setInvitingFriendId(null);
    }
  };

  const runPartyAction = async (key: string, task: () => Promise<void>) => {
    if (partyBusyKey) return;
    setPartyBusyKey(key);
    try {
      await task();
    } finally {
      setPartyBusyKey(null);
    }
  };

  const handleBannerAcceptInvite = async (
    inviteId: string,
    mode: GameMode,
    fromNickname: string
  ) => {
    if (acceptingInviteId) return;
    setAcceptingInviteId(inviteId);
    try {
      setDismissedInviteIds((prev) => (prev.includes(inviteId) ? prev : [...prev, inviteId]));
      setDrawer('none');
      await onAcceptIncomingInvite(inviteId, mode, fromNickname);
    } finally {
      setAcceptingInviteId(null);
    }
  };

  if (luckOpen) {
    return (
      <LuckRoyaleView
        profile={profile}
        isLandscapeLayout={isLandscapeLayout}
        rotated90={rotated90}
        onRotateCharacter={onRotateCharacter}
        onDiamondSpin={onDiamondSpin}
        onClose={() => openLuckRoyale(false)}
      />
    );
  }

  if (drawer === 'armory') {
    return (
      <div className="absolute inset-0 z-30 pointer-events-none select-none">
        {storeToast && (
          <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-sm bg-amber-500 text-slate-950 font-display font-bold text-xs shadow-2xl border border-yellow-200 whitespace-nowrap">
            {storeToast}
          </div>
        )}
        <WeaponsModal
          profile={profile}
          initialView={armoryInitialView}
          initialEvoSkinId={armoryInitialEvoSkin}
          rotated90={rotated90}
          onClose={() => {
            setArmoryInitialView('hub');
            setArmoryInitialEvoSkin(undefined);
            changeDrawer('none');
          }}
          onSelectWeapon={onSelectWeapon}
          onEquipSlotWeapon={onEquipSlotWeapon}
          onUnequipSlotWeapon={onUnequipSlotWeapon}
          onToggleDropLoadout={onToggleDropLoadout}
          onToggleEquipWeaponSkin={onToggleEquipWeaponSkin}
          onBuyWeaponSkin={onBuyWeaponSkin}
          onEvoShowcaseChange={onEvoShowcaseChange}
          onRotateShowcase={onRotateCharacter}
          onPreviewEvoFire={onPreviewEvoFire}
          onPreviewEvoKill={onPreviewEvoKill}
          onPreviewEvoEmote={handlePreviewEvoEmote}
          onUpgradeEvoWeapon={onUpgradeEvoWeapon}
        />
      </div>
    );
  }

  return (
    <div className="absolute inset-0 z-20 pointer-events-none flex flex-col justify-between overflow-hidden select-none">
      {/* Transparent 3D Character Spin Zone */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`absolute inset-0 ${
          drawer === 'none'
            ? 'pointer-events-auto cursor-grab active:cursor-grabbing'
            : 'pointer-events-none'
        }`}
      />

      {storeToast && (
        <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-sm bg-amber-500 text-slate-950 font-display font-bold text-xs shadow-2xl border border-yellow-200 whitespace-nowrap">
          {storeToast}
        </div>
      )}

      {entranceState?.active && (
        <div
          className={`pointer-events-none absolute ${
            storeToast ? 'top-24' : 'top-14 sm:top-3'
          } left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-sm bg-[#070c18]/92 border border-sky-400/50 shadow-xl`}
        >
          <Snowflake className="w-3.5 h-3.5 text-sky-300 shrink-0" />
          <span className="text-[11px] sm:text-xs font-display font-semibold text-white whitespace-nowrap truncate max-w-[200px] sm:max-w-[260px]">
            {entranceState.isFriend
              ? `${entranceState.actorName} entró a la escuadra`
              : `Entrada · ${entranceState.actorName}`}
          </span>
          <button
            type="button"
            onClick={onCancelEntrance}
            className="pointer-events-auto w-7 h-7 rounded-sm bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-200 hover:text-white transition-colors shrink-0"
            aria-label="Saltar entrada"
            title="Saltar entrada (Esc)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {evoEmoteReturnSkin && drawer === 'none' && !entranceState?.active && (
        <button
          type="button"
          onClick={handleReturnToEvoArmory}
          className={`pointer-events-auto absolute ${
            storeToast ? 'top-24' : 'top-14 sm:top-3'
          } left-1/2 -translate-x-1/2 z-40 min-h-[36px] px-3 py-1.5 rounded-sm bg-[#090d1b]/94 hover:bg-[#141b36] border border-purple-400/70 text-xs font-display font-bold text-white flex items-center gap-1.5 shadow-2xl transition-colors whitespace-nowrap`}
        >
          <ChevronLeft className="w-3.5 h-3.5 text-purple-300 shrink-0" />
          <span>Volver a Armería Evolutiva</span>
        </button>
      )}

      {/* TOP BAR */}
      <header className="relative z-10 flex items-start justify-between gap-2 px-2.5 sm:px-4 pt-2 sm:pt-2.5">
        {/* Top-Left: Player Profile Banner + Gold & Diamonds */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={() => changeDrawer(drawer === 'profile' ? 'none' : 'profile')}
            className="relative flex items-center gap-2 pr-4 bg-[#0e121e]/90 hover:bg-[#161c2e] rounded-sm shadow-lg transition-colors text-left border border-white/15"
          >
            <div className="relative w-10 h-10 sm:w-11 sm:h-11 bg-gradient-to-br from-amber-500 to-orange-700 flex items-center justify-center shrink-0 border-r border-white/20 overflow-hidden">
              {!avatarImgFailed ? (
                <img
                  src={resolveProfileAvatarUrl(profile)}
                  alt={profile.nickname}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display font-black text-slate-950 text-sm sm:text-base">
                  {activeChar.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="absolute -bottom-0.5 right-0.5 px-1 bg-slate-950/90 text-[9px] font-mono-hud text-amber-300 border border-amber-400/50">
                Nv.{profile.level}
              </span>
              {profile.badges &&
                (profile.badges.verified || profile.badges.moderator || profile.badges.owner) && (
                  <div className="absolute top-0.5 left-0.5 bg-slate-950/80 rounded-sm p-0.5 leading-none">
                    <PlayerBadges badges={profile.badges} size="xs" />
                  </div>
                )}
            </div>
            <div className="py-1 min-w-0 relative pr-2">
              <div className="flex items-center gap-1.5">
                <span className="font-display font-bold text-xs sm:text-sm text-white truncate max-w-[100px] sm:max-w-[140px]">
                  {profile.nickname}
                </span>
                <PlayerBadges badges={profile.badges} size="sm" />
              </div>
              <div className="flex items-center gap-1.5 text-[10px] font-mono-hud">
                <span
                  style={{ backgroundColor: isClashSelected ? clashRank.color : rank.color }}
                  className="w-2 h-2 rounded-full shrink-0"
                />
                <span
                  style={{ color: isClashSelected ? clashRank.color : rank.color }}
                  className="font-bold uppercase"
                >
                  {isClashSelected ? clashRank.name : rank.name}
                </span>
                <span className="text-slate-400">
                  {isClashSelected
                    ? `· ★ ${profile.clashStars ?? 0}`
                    : `· ${profile.rankPoints}`}
                </span>
              </div>
            </div>
          </button>

          {/* Gold & Diamonds Counters */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 px-2 py-1 bg-[#0e121e]/85 border border-white/12 rounded-sm text-xs font-mono-hud text-white">
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="font-bold">{profile.gold.toLocaleString('es-ES')}</span>
            </div>
            <div className="flex items-center gap-1 px-2 py-1 bg-[#0e121e]/85 border border-white/12 rounded-sm text-xs font-mono-hud text-white">
              <Diamond className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="font-bold">{profile.diamonds.toLocaleString('es-ES')}</span>
            </div>
          </div>
        </div>

        {/* Top-Right: Brand Wordmark + Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isLandscapeLayout && (
            <div className="hidden md:flex items-center gap-1 mr-1.5">
              <span className="font-display font-black italic tracking-wider text-lg text-white drop-shadow">
                BERMUDA
              </span>
              <span className="font-display font-black italic tracking-wider text-lg text-amber-400 drop-shadow">
                FIRE
              </span>
            </div>
          )}

          <button
            onClick={() => {
              const next = drawer === 'mail' ? 'none' : 'mail';
              changeDrawer(next);
              if (next === 'mail') onRefreshMail();
            }}
            className={`relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-sm border transition-colors ${
              drawer === 'mail'
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-[#0e121e]/85 border-white/15 text-slate-200 hover:bg-[#192033]'
            }`}
            aria-label="Abrir correo"
            title="Correo"
          >
            <Mail className="w-4 h-4" />
            {mailBadgeCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-sm bg-red-600 border border-slate-950 text-[10px] font-mono-hud font-bold text-white flex items-center justify-center tabular-nums">
                {mailBadgeCount > 9 ? '9+' : mailBadgeCount}
              </span>
            )}
          </button>

          <button
            onClick={() => {
              if (drawer === 'social') {
                changeDrawer('none');
              } else {
                openSocialModal(socialBadgeCount > 0 ? 'solicitudes' : 'buscar');
              }
            }}
            className={`relative w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-sm border transition-colors ${
              drawer === 'social'
                ? 'bg-amber-500 border-amber-300 text-slate-950'
                : 'bg-[#0e121e]/85 border-white/15 text-slate-200 hover:bg-[#192033]'
            }`}
            aria-label="Buscar jugadores y amigos"
            title="Jugadores y Amigos"
          >
            <UserSearch className="w-4 h-4" />
            {socialBadgeCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-sm bg-red-600 border border-slate-950 text-[10px] font-mono-hud font-bold text-white flex items-center justify-center tabular-nums">
                {socialBadgeCount > 9 ? '9+' : socialBadgeCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setSquadCollapsed((c) => !c)}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-sm bg-[#0e121e]/85 border border-white/15 text-slate-200 hover:bg-[#192033] transition-colors"
            aria-label="Mostrar escuadra"
            title="Escuadra"
          >
            <Users className="w-4 h-4" />
          </button>

          <button
            onClick={onToggleSound}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-sm bg-[#0e121e]/85 border border-white/15 text-slate-200 hover:bg-[#192033] transition-colors"
            aria-label="Alternar audio"
          >
            {settings.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          <button
            onClick={onOpenSettings}
            className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-sm bg-[#0e121e]/85 border border-white/15 text-slate-200 hover:bg-[#192033] transition-colors"
            aria-label="Abrir ajustes"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MIDDLE ROW: Left Event Promo + Stack / Center Drawer / Right Squad Panel */}
      <div className="relative z-10 flex-1 flex items-stretch justify-between px-2.5 sm:px-4 py-2 overflow-hidden">
        {/* Left Navigation Column (matching photo) */}
        <div className="pointer-events-auto flex flex-col gap-2 w-[132px] sm:w-[152px] shrink-0">
          {/* Featured Promo Card ("ASCENSO BERMUDA") */}
          <button
            onClick={() => changeDrawer('profile')}
            className="relative overflow-hidden rounded-sm border border-sky-400/50 bg-gradient-to-br from-[#1d4ed8] via-[#2563eb] to-[#0f172a] p-2 text-left shadow-lg hover:brightness-110 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-mono-hud uppercase tracking-wider text-sky-100">
                Temporada 1
              </span>
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            </div>
            <div className="font-display font-black italic text-xs sm:text-sm leading-tight text-white mt-0.5">
              ASCENSO BERMUDA
            </div>
            <div className="mt-1 h-1 rounded-full bg-white/20 overflow-hidden">
              <div
                style={{ width: `${Math.min(100, Math.max(10, (profile.rankPoints / 8000) * 100))}%` }}
                className="h-full bg-amber-400"
              />
            </div>
          </button>

          {/* TIENDA / LUCK ROYALE / ANUNCIOS */}
          <nav className="flex flex-col gap-1.5 mt-1">

            <button
              onClick={() => changeDrawer(drawer === 'store' ? 'none' : 'store')}
              className={`h-10 px-2.5 rounded-sm border-l-4 flex items-center gap-2 text-xs font-display font-bold tracking-wide transition-colors ${
                drawer === 'store'
                  ? 'bg-amber-500 text-slate-950 border-white'
                  : 'bg-[#0c101b]/88 text-white border-amber-400 hover:bg-[#192036]'
              }`}
            >
              <ShoppingCart className={`w-4 h-4 shrink-0 ${drawer === 'store' ? 'text-slate-950' : 'text-amber-400'}`} />
              <span>TIENDA</span>
            </button>

            <button
              onClick={() => openLuckRoyale(true)}
              className="h-10 px-2.5 rounded-sm border-l-4 flex items-center gap-2 text-xs font-display font-bold tracking-wide transition-colors bg-[#0c101b]/88 text-white border-amber-500 hover:bg-[#192036]"
            >
              <Flame className="w-4 h-4 shrink-0 text-amber-400" />
              <span>LUCK ROYALE</span>
            </button>

            <button
              onClick={() => changeDrawer(drawer === 'announcements' ? 'none' : 'announcements')}
              className={`min-h-[44px] py-1.5 px-2.5 rounded-sm border-l-4 flex items-center gap-2 text-left transition-colors ${
                drawer === 'announcements'
                  ? 'bg-amber-500 text-slate-950 border-white'
                  : 'bg-[#0c101b]/88 text-white border-purple-400 hover:bg-[#192036]'
              }`}
            >
              <Megaphone className={`w-4 h-4 shrink-0 ${drawer === 'announcements' ? 'text-slate-950' : 'text-purple-300'}`} />
              <div className="min-w-0 leading-tight">
                <div className="text-xs font-display font-bold tracking-wide">ANUNCIOS</div>
                <div
                  className={`text-[9px] leading-tight ${
                    drawer === 'announcements' ? 'text-slate-900 font-semibold' : 'text-slate-300'
                  }`}
                >
                  El juego está en desarrollo
                </div>
              </div>
            </button>

            <button
              onClick={() => openSocialModal('buscar')}
              className={`min-h-[42px] py-1.5 px-2.5 rounded-sm border-l-4 flex items-center justify-between gap-2 text-left transition-colors ${
                drawer === 'social'
                  ? 'bg-amber-500 text-slate-950 border-white'
                  : 'bg-[#0c101b]/88 text-white border-sky-400 hover:bg-[#192036]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <UserPlus
                  className={`w-4 h-4 shrink-0 ${
                    drawer === 'social' ? 'text-slate-950' : 'text-sky-300'
                  }`}
                />
                <div className="min-w-0 leading-tight">
                  <div className="text-xs font-display font-bold tracking-wide">AMIGOS</div>
                  <div
                    className={`text-[9px] leading-tight truncate ${
                      drawer === 'social' ? 'text-slate-900 font-semibold' : 'text-slate-300'
                    }`}
                  >
                    Buscar por ID
                  </div>
                </div>
              </div>
              {socialBadgeCount > 0 && (
                <span className="min-w-[16px] h-4 px-1 rounded-sm bg-red-600 text-[10px] font-mono-hud font-bold text-white flex items-center justify-center tabular-nums shrink-0">
                  {socialBadgeCount > 9 ? '9+' : socialBadgeCount}
                </span>
              )}
            </button>

            {isOwner && onOpenOwnerPanel && (
              <button
                type="button"
                onClick={onOpenOwnerPanel}
                className="min-h-[38px] py-1 px-2.5 rounded-sm border border-amber-400/70 bg-gradient-to-r from-amber-500/20 to-[#0c101b]/95 hover:bg-amber-500/30 flex items-center gap-2 text-left transition-colors shadow-md"
              >
                <Crown className="w-4 h-4 shrink-0 text-amber-400" />
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-display font-bold tracking-wide text-amber-200 truncate">
                    PANEL DUEÑO
                  </div>
                  <div className="text-[9px] text-amber-300/80 truncate">
                    Control total
                  </div>
                </div>
              </button>
            )}

            {isStaff && onOpenCollabs && (
              <button
                type="button"
                onClick={onOpenCollabs}
                className="min-h-[38px] py-1 px-2.5 rounded-sm border border-fuchsia-400/60 bg-gradient-to-r from-fuchsia-600/25 to-[#0c101b]/95 hover:bg-fuchsia-500/35 flex items-center gap-2 text-left transition-colors shadow-md"
              >
                <PartyPopper className="w-4 h-4 shrink-0 text-fuchsia-300" />
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-display font-bold tracking-wide text-fuchsia-100 truncate">
                    COLABORACIONES
                  </div>
                  <div className="text-[9px] text-fuchsia-300/85 truncate">
                    Temas y Lobby
                  </div>
                </div>
              </button>
            )}

            {isStaff && onOpenDevPanel && (
              <button
                type="button"
                onClick={onOpenDevPanel}
                className="min-h-[38px] py-1 px-2.5 rounded-sm border border-cyan-400/60 bg-gradient-to-r from-cyan-600/25 to-[#0c101b]/95 hover:bg-cyan-500/35 flex items-center gap-2 text-left transition-colors shadow-md"
              >
                <Wrench className="w-4 h-4 shrink-0 text-cyan-300" />
                <div className="min-w-0 leading-tight">
                  <div className="text-[11px] font-display font-bold tracking-wide text-cyan-100 truncate">
                    DEV PANEL
                  </div>
                  <div className="text-[9px] text-cyan-300/85 truncate">
                    Pruebas y LiveOps
                  </div>
                </div>
              </button>
            )}
          </nav>

          {/* Compact Equipped Slots Preview */}
          <button
            onClick={() => changeDrawer('armory')}
            className="mt-auto hidden sm:flex flex-col gap-0.5 px-2.5 py-2 rounded-sm bg-[#0c101b]/85 border border-white/12 text-left hover:border-amber-400/50 transition-colors"
          >
            <span className="text-[9px] font-mono-hud uppercase tracking-wider text-amber-400">
              Armas Activas
            </span>
            <span className="text-[11px] font-semibold text-white truncate">
              1. {profile.loadout.primary ? WEAPONS[profile.loadout.primary].name : 'Sin arma'}
            </span>
            <span className="text-[11px] text-slate-300 truncate">
              2. {profile.loadout.secondary ? WEAPONS[profile.loadout.secondary].name : 'Sin arma'}
            </span>
          </button>
        </div>

        {/* Slide-In Interactive Drawer (Store, Announcements) */}
        {drawer !== 'none' &&
          drawer !== 'special' &&
          drawer !== 'inventory' &&
          drawer !== 'profile' &&
          drawer !== 'mail' &&
          drawer !== 'social' && (
          <div
            className="z-30 pointer-events-auto absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] max-w-[92%] h-[400px] max-h-[82%] min-h-0 rounded-sm bg-[#0B0F18]/96 border border-white/20 p-3.5 flex flex-col gap-2.5 overflow-y-auto overscroll-contain shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 shrink-0">
              <span className="font-display text-sm sm:text-base font-bold uppercase tracking-wider text-amber-400 truncate">
                {drawer === 'store' ? 'Tienda · Skins y Ropa' : 'Anuncios'}
              </span>
              <button
                type="button"
                onClick={() => changeDrawer('none')}
                className="h-7 px-2.5 rounded-sm flex items-center gap-1 bg-red-600/85 hover:bg-red-500 border border-red-300/60 text-white font-display font-bold text-xs shrink-0 transition-colors"
                aria-label="Cerrar panel"
              >
                <X className="w-3.5 h-3.5" />
                <span>Salir</span>
              </button>
            </div>

            {drawer === 'store' && (
              <>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
                  <button
                    onClick={() => changeStoreTab('clothes')}
                    className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors ${
                      storeTab === 'clothes'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/8 text-slate-200 hover:bg-white/14'
                    }`}
                  >
                    Ropa
                  </button>
                  <button
                    onClick={() => changeStoreTab('weapons')}
                    className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors ${
                      storeTab === 'weapons'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/8 text-slate-200 hover:bg-white/14'
                    }`}
                  >
                    Armas
                  </button>
                  <button
                    onClick={() => changeStoreTab('emotes')}
                    className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors ${
                      storeTab === 'emotes'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/8 text-slate-200 hover:bg-white/14'
                    }`}
                  >
                    Emotes
                  </button>
                  <button
                    onClick={() => changeStoreTab('entrances')}
                    className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors ${
                      storeTab === 'entrances'
                        ? 'bg-sky-400 text-slate-950'
                        : 'bg-white/8 text-slate-200 hover:bg-white/14'
                    }`}
                  >
                    Entradas
                  </button>
                  <button
                    onClick={() => changeStoreTab('characters')}
                    className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold whitespace-nowrap shrink-0 transition-colors ${
                      storeTab === 'characters'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-white/8 text-slate-200 hover:bg-white/14'
                    }`}
                  >
                    Personajes
                  </button>
                </div>

                {storeTab === 'clothes' ? (
                  <>
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 shrink-0">
                      {(
                        [
                          { id: 'ALL', label: 'Todo' },
                          { id: 'shirt', label: 'Camisas' },
                          { id: 'pants', label: 'Pantalones' },
                          { id: 'shoes', label: 'Zapatos' },
                          { id: 'mask', label: 'Máscaras' },
                          { id: 'board', label: 'Tablas' },
                          { id: 'parachute', label: 'Paracaídas' },
                          { id: 'backpack', label: 'Bolos' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          onClick={() => setStoreSlotFilter(tab.id)}
                          className={`px-2.5 py-1 rounded-sm text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            storeSlotFilter === tab.id
                              ? 'bg-sky-500 text-slate-950'
                              : 'bg-white/8 text-slate-200 hover:bg-white/14'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {COSMETIC_ITEMS.filter(
                        (item) =>
                          item.source === 'store' &&
                          item.slot !== 'entrance' &&
                          (storeSlotFilter === 'ALL' || item.slot === storeSlotFilter)
                      ).map((item) => {
                        const owned = (profile.ownedCosmeticIds ?? []).includes(item.id);
                        const equipped = profile.equippedCosmetics?.[item.slot] === item.id;
                        const finalGold = item.priceGold ?? 0;
                        const finalDiamonds = item.priceDiamonds ?? 0;
                        const canPay =
                          (finalGold ? profile.gold >= finalGold : true) &&
                          (finalDiamonds ? profile.diamonds >= finalDiamonds : true);
                        const slotName =
                          item.slot === 'shirt'
                            ? 'Camisa'
                            : item.slot === 'pants'
                              ? 'Pantalón'
                              : item.slot === 'shoes'
                                ? 'Zapatos'
                                : item.slot === 'mask'
                                  ? 'Máscara'
                                  : item.slot === 'board'
                                    ? 'Tabla'
                                    : item.slot === 'parachute'
                                      ? 'Paracaídas'
                                      : 'Bolo / Mochila';

                        return (
                          <div
                            key={item.id}
                            className={`p-2.5 rounded-lg border transition-colors ${
                              equipped
                                ? 'bg-amber-500/18 border-amber-400 text-white'
                                : 'bg-white/5 border-white/10 text-slate-200'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  style={{
                                    backgroundColor: item.color,
                                    borderColor: item.accentColor ?? '#ffffff',
                                  }}
                                  className="w-6 h-6 rounded border-2 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-xs truncate">{item.name}</div>
                                  <div className="text-[10px] text-slate-400">{slotName}</div>
                                </div>
                              </div>

                              {owned ? (
                                <button
                                  onClick={() => onToggleEquipCosmetic(item)}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 flex items-center gap-1 ${
                                    equipped
                                      ? 'bg-emerald-500 text-slate-950'
                                      : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                  }`}
                                >
                                  {equipped && <Check className="w-3 h-3" />}
                                  {equipped ? 'Equipado' : 'Equipar'}
                                </button>
                              ) : (
                                <button
                                  onClick={() => onBuyCosmetic(item)}
                                  disabled={!canPay}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 flex items-center gap-1 tabular-nums ${
                                    canPay
                                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                      : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                  }`}
                                >
                                  {item.priceDiamonds ? (
                                    <>
                                      <Diamond className="w-3 h-3 fill-current" />
                                      {finalDiamonds}
                                    </>
                                  ) : (
                                    <>
                                      <Coins className="w-3 h-3" />
                                      {finalGold}
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1 leading-snug">{item.description}</p>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : storeTab === 'weapons' ? (
                  <>
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                      {(
                        [
                          { id: 'ALL', label: 'Todas' },
                          { id: 'm4a1', label: 'M4A1' },
                          { id: 'ak47', label: 'AK-47' },
                          { id: 'scar', label: 'SCAR' },
                          { id: 'mp40', label: 'MP40' },
                          { id: 'ump', label: 'UMP' },
                          { id: 'm1887', label: 'M1887' },
                          { id: 'awm', label: 'AWM' },
                          { id: 'deagle', label: 'Pistola' },
                          { id: 'cuchillo', label: 'Cuchillo' },
                          { id: 'pan', label: 'Sartén' },
                        ] as const
                      ).map((wtab) => (
                        <button
                          key={wtab.id}
                          onClick={() => setStoreWeaponFilter(wtab.id)}
                          className={`px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap transition-colors ${
                            storeWeaponFilter === wtab.id
                              ? 'bg-sky-500 text-slate-950'
                              : 'bg-white/8 text-slate-300 hover:bg-white/14'
                          }`}
                        >
                          {wtab.label}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {WEAPON_SKINS.filter(
                        (skin) => storeWeaponFilter === 'ALL' || skin.weaponId === storeWeaponFilter
                      ).map((skin) => {
                        const owned = (profile.ownedWeaponSkinIds ?? []).includes(skin.id);
                        const equipped = profile.equippedWeaponSkins?.[skin.weaponId] === skin.id;
                        const isLuck = skin.source === 'luck';
                        const finalGold = skin.priceGold ?? 0;
                        const finalDiamonds = skin.priceDiamonds ?? 0;
                        const canPay =
                          !isLuck &&
                          (finalGold ? profile.gold >= finalGold : true) &&
                          (finalDiamonds ? profile.diamonds >= finalDiamonds : true);

                        return (
                          <div
                            key={skin.id}
                            className={`p-2.5 rounded-lg border transition-colors ${
                              equipped
                                ? 'bg-amber-500/18 border-amber-400 text-white'
                                : 'bg-white/5 border-white/10 text-slate-200'
                            }`}
                          >
                            {skin.previewImage && (
                              <div
                                className="relative h-24 w-full mb-2 rounded overflow-hidden border border-white/15"
                                style={{
                                  background: `linear-gradient(135deg, ${skin.primaryColor} 35%, ${skin.accentColor} 70%, ${skin.emissiveColor ?? '#7e22ce'} 100%)`,
                                }}
                              >
                                <img
                                  src={skin.previewImage}
                                  alt={skin.name}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-center"
                                />
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  style={{
                                    background: `linear-gradient(135deg, ${skin.primaryColor} 50%, ${skin.accentColor} 50%)`,
                                    borderColor: skin.emissiveColor ?? skin.accentColor,
                                  }}
                                  className="w-7 h-7 rounded border-2 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className="font-display font-bold text-xs truncate">{skin.name}</div>
                                  <div className="text-[10px] text-slate-400 flex items-center gap-1">
                                    <span>{WEAPONS[skin.weaponId].name}</span>
                                    <span>·</span>
                                    <span className={isLuck ? 'text-purple-300' : 'text-amber-300'}>
                                      {isLuck ? 'Luck Royale' : 'Tienda'}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {owned ? (
                                <button
                                  onClick={() => onToggleEquipWeaponSkin(skin)}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 flex items-center gap-1 ${
                                    equipped
                                      ? 'bg-emerald-500 text-slate-950'
                                      : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                  }`}
                                >
                                  {equipped && <Check className="w-3 h-3" />}
                                  {equipped ? 'Equipada' : 'Equipar'}
                                </button>
                              ) : isLuck ? (
                                <button
                                  onClick={() => openLuckRoyale(true)}
                                  className="px-2 py-1 rounded text-[10px] font-bold shrink-0 bg-purple-600 hover:bg-purple-500 text-white"
                                >
                                  Ruleta
                                </button>
                              ) : (
                                <button
                                  onClick={() => onBuyWeaponSkin(skin)}
                                  disabled={!canPay}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 flex items-center gap-1 tabular-nums ${
                                    canPay
                                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                      : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                  }`}
                                >
                                  {skin.priceDiamonds ? (
                                    <>
                                      <Diamond className="w-3 h-3 fill-current" />
                                      {finalDiamonds}
                                    </>
                                  ) : (
                                    <>
                                      <Coins className="w-3 h-3" />
                                      {finalGold}
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 mt-1 leading-snug">{skin.description}</p>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : storeTab === 'emotes' ? (
                  <div className="space-y-2">
                    {EMOTE_DEFS.filter((em) => em.source === 'store').map((em) => {
                      const owned = hasUnlockedEmote(em.id, ownedEmoteIds, ownedWeaponSkinIds, profile.evoLevels);
                      const equipped = equippedEmotes.includes(em.id);
                      const finalGold = em.priceGold ?? 0;
                      const finalDiamonds = em.priceDiamonds ?? 0;
                      const canPay =
                        (finalGold ? profile.gold >= finalGold : true) &&
                        (finalDiamonds ? profile.diamonds >= finalDiamonds : true);

                      return (
                        <div
                          key={em.id}
                          className={`p-2.5 rounded-lg border transition-colors ${
                            equipped
                              ? 'bg-purple-500/20 border-purple-400 text-white'
                              : 'bg-white/5 border-white/10 text-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                style={{
                                  background:
                                    em.id === 'abismo_cosmico_awm'
                                      ? 'linear-gradient(135deg, #09090b 30%, #9333ea 70%, #f8fafc 100%)'
                                      : 'linear-gradient(135deg, #2dd4bf 35%, #a855f7 70%, #e879f9 100%)',
                                }}
                                className="w-7 h-7 rounded border border-purple-300/60 flex items-center justify-center shrink-0"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-white" />
                              </span>
                              <div className="min-w-0">
                                <div className="font-display font-bold text-xs truncate">
                                  {em.name}
                                </div>
                                <div className="text-[10px] text-purple-300">{em.subtitle}</div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => onTriggerEmote(em.id)}
                                className="px-2 py-1 rounded text-[10px] font-bold bg-white/12 hover:bg-white/22 text-white"
                              >
                                Probar
                              </button>
                              {owned ? (
                                <button
                                  onClick={() => onToggleEquipEmote(em.id)}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 ${
                                    equipped
                                      ? 'bg-emerald-500 text-slate-950'
                                      : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                  }`}
                                >
                                  {equipped && <Check className="w-3 h-3" />}
                                  {equipped ? 'Equipado' : 'Equipar'}
                                </button>
                              ) : (
                                <button
                                  onClick={() => onBuyEmote(em)}
                                  disabled={!canPay}
                                  className={`px-2.5 py-1 rounded text-[11px] font-bold flex items-center gap-1 tabular-nums ${
                                    canPay
                                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                      : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                  }`}
                                >
                                  <Diamond className="w-3 h-3 fill-current" />
                                  {finalDiamonds || 500}
                                </button>
                              )}
                            </div>
                          </div>
                          {em.description && (
                            <p className="text-[10px] text-slate-400 mt-1.5 leading-snug">
                              {em.description}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : storeTab === 'entrances' ? (
                  <div className="space-y-2.5">
                    {COSMETIC_ITEMS.filter(
                      (item) => item.source === 'store' && item.slot === 'entrance'
                    ).map((item) => {
                      const owned = (profile.ownedCosmeticIds ?? []).includes(item.id);
                      const equipped = profile.equippedCosmetics?.entrance === item.id;
                      const diamondCost = item.priceDiamonds ?? 3000;
                      const canPay = profile.diamonds >= diamondCost;
                      return (
                        <div
                          key={item.id}
                          className={`p-3 rounded-lg border space-y-2.5 transition-colors ${
                            equipped
                              ? 'bg-gradient-to-br from-sky-900/55 via-slate-900/95 to-indigo-950/70 border-sky-400 text-white'
                              : 'bg-gradient-to-br from-sky-950/55 via-slate-900/95 to-indigo-950/60 border-sky-500/35 text-slate-100'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="w-10 h-10 rounded-md border border-sky-200/70 bg-gradient-to-br from-sky-900 via-sky-500 to-sky-100 flex items-center justify-center shrink-0 text-white shadow-md">
                              <Snowflake className="w-5 h-5" />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display font-bold text-sm leading-tight truncate">
                                  {item.name}
                                </span>
                                <span className="text-[10px] font-mono-hud font-bold uppercase text-amber-300 shrink-0">
                                  Legendario
                                </span>
                              </div>
                              <div className="text-[10px] font-mono-hud text-sky-300 mt-0.5">
                                Animación de entrada · Dúo / Escuadra
                              </div>
                            </div>
                          </div>

                          <p className="text-[11px] text-slate-300 leading-snug">
                            {item.description}
                          </p>

                          <div className="flex items-center gap-1.5 pt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                handlePreviewEntranceFromUi(item.id as EntranceId, 'store')
                              }
                              className="flex-1 py-1.5 px-2.5 rounded text-xs font-display font-bold bg-white/12 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center gap-1 transition-colors"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              Probar
                            </button>

                            {owned ? (
                              <button
                                type="button"
                                onClick={() => onToggleEquipCosmetic(item)}
                                className={`flex-1 py-1.5 px-2.5 rounded text-xs font-display font-bold flex items-center justify-center gap-1 transition-colors ${
                                  equipped
                                    ? 'bg-emerald-500 text-slate-950'
                                    : 'bg-sky-400 hover:bg-sky-300 text-slate-950'
                                }`}
                              >
                                {equipped && <Check className="w-3.5 h-3.5" />}
                                {equipped ? 'Equipado' : 'Equipar'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={!canPay}
                                onClick={() => onBuyCosmetic(item)}
                                className={`flex-1 py-1.5 px-2.5 rounded text-xs font-display font-bold tabular-nums flex items-center justify-center gap-1 transition-colors ${
                                  canPay
                                    ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                    : 'bg-slate-700 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                <Diamond className="w-3 h-3 fill-current" />
                                {diamondCost.toLocaleString('en-US')}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(Object.keys(CHARACTERS) as CharacterId[]).map((cid) => {
                      const c = CHARACTERS[cid];
                      const selected = profile.selectedCharacter === cid;
                      return (
                        <button
                          key={cid}
                          onClick={() => onSelectCharacter(cid)}
                          className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                            selected
                              ? 'bg-amber-500/18 border-amber-400 text-white'
                              : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-display font-bold text-sm">{c.name}</span>
                            <span className="text-[10px] font-mono-hud text-amber-400">{c.role}</span>
                          </div>
                          <div className="text-xs font-semibold text-sky-300 mt-0.5">{c.skillName}</div>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{c.skillDesc}</p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}

            {drawer === 'announcements' && (
              <div className="p-3.5 rounded-lg bg-gradient-to-br from-purple-950/60 to-slate-900/90 border border-purple-400/40 space-y-2.5">
                <div className="flex items-center gap-2 text-amber-300">
                  <Megaphone className="w-4 h-4 shrink-0" />
                  <span className="font-display text-sm font-bold uppercase tracking-wide">
                    Anuncios
                  </span>
                </div>
                <p className="text-sm font-semibold text-white">
                  El juego está en desarrollo
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Estamos trabajando en nuevos modos, recompensas y mejoras para próximas actualizaciones.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    changeDrawer('mail');
                    onRefreshMail();
                  }}
                  className="w-full py-2 px-3 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  <span>
                    Abrir Correo {mailBadgeCount > 0 ? `(${mailBadgeCount})` : ''}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Right Squad / Friends Strip (matching photo) */}
        <div className="pointer-events-auto ml-auto flex items-start gap-1">
          <button
            onClick={() => setSquadCollapsed((c) => !c)}
            className="mt-8 w-6 h-12 rounded-l bg-[#0c101b]/90 border border-r-0 border-white/15 flex items-center justify-center text-slate-300 hover:text-white"
            aria-label="Alternar lista de escuadra"
          >
            {squadCollapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </button>

          {!squadCollapsed && (
            <div className="flex flex-col gap-1.5 w-[144px] sm:w-[162px] bg-[#0a0d16]/88 border border-white/12 rounded-sm p-1.5 shadow-xl">
              <button
                type="button"
                onClick={() => openSocialModal('buscar')}
                className="w-full py-1.5 px-2 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-[11px] tracking-wide flex items-center justify-center gap-1.5 transition-colors"
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Buscar por ID</span>
              </button>

              {socialBadgeCount > 0 && (
                <button
                  type="button"
                  onClick={() => openSocialModal('solicitudes')}
                  className="w-full py-1 px-2 rounded-sm bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-200 font-display font-bold text-[10px] flex items-center justify-between transition-colors"
                >
                  <span>Solicitudes</span>
                  <span className="font-mono-hud tabular-nums text-white">{socialBadgeCount}</span>
                </button>
              )}

              {friendsList.length === 0 ? (
                <div className="px-1.5 py-2.5 text-center border-t border-white/10">
                  <div className="text-[10px] font-semibold text-slate-300">Sin amigos aún</div>
                  <div className="text-[9px] text-slate-400 mt-0.5 leading-snug">
                    Busca un ID para ver su perfil y agregarlo
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-1 border-t border-white/10 pt-1">
                  {friendsList.slice(0, 6).map((f) => {
                    const inMyParty = partyMemberIds.has(f.playerId);
                    const invited = !inMyParty && outgoingInviteTargets.has(f.playerId);
                    const busy = invitingFriendId === f.playerId;
                    const lockedByLeader = isInParty && !isPartyLeader && !inMyParty;
                    return (
                      <div
                        key={f.playerId}
                        className="flex items-center justify-between gap-1.5 p-1 rounded-sm bg-white/5 hover:bg-white/10 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => openSocialModal('buscar', f.playerId)}
                          className="flex items-center gap-1.5 min-w-0 flex-1 text-left"
                          title={`Ver perfil de ${f.nickname}`}
                        >
                          <img
                            src={resolvePublicAvatarUrl(f)}
                            alt={f.nickname}
                            onError={(e) => {
                              if (e.currentTarget.dataset.fallback !== '1') {
                                e.currentTarget.dataset.fallback = '1';
                                e.currentTarget.src =
                                  CHARACTER_AVATARS[f.selectedCharacter] ?? CHARACTER_AVATARS.kelly;
                              }
                            }}
                            className="w-7 h-7 rounded-sm object-cover object-top border border-white/15 bg-slate-900 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-[10px] font-bold text-white truncate">
                              {f.nickname}
                            </div>
                            <div
                              className={`text-[9px] truncate ${
                                inMyParty
                                  ? 'text-sky-300'
                                  : invited
                                    ? 'text-amber-300'
                                    : f.isOnline
                                      ? 'text-emerald-300'
                                      : 'text-slate-400'
                              }`}
                            >
                              {inMyParty
                                ? 'En tu equipo'
                                : invited
                                  ? 'Invitado'
                                  : f.isOnline
                                    ? 'En línea'
                                    : 'Desconectado'}
                            </div>
                          </div>
                        </button>
                        <button
                          type="button"
                          disabled={inMyParty || invited || busy || lockedByLeader}
                          onClick={() => void handleQuickInvite(f.playerId)}
                          className={`w-6 h-6 rounded-sm flex items-center justify-center shrink-0 transition-colors disabled:cursor-default ${
                            inMyParty
                              ? 'bg-sky-500 text-slate-950'
                              : invited
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-white/10 text-slate-200 hover:bg-amber-500 hover:text-slate-950 disabled:opacity-40'
                          }`}
                          aria-label={
                            inMyParty
                              ? `${f.nickname} ya está en tu equipo`
                              : invited
                                ? `Invitación enviada a ${f.nickname}`
                                : lockedByLeader
                                  ? 'Solo el líder puede invitar'
                                  : selectedMode === 'br_bermuda'
                                    ? `Invitar a ${f.nickname} a ${brTeamSize === 'squad' ? 'Escuadra' : 'Dúo'}`
                                    : `Invitar a ${f.nickname} a partida`
                          }
                          title={
                            inMyParty
                              ? 'En tu equipo'
                              : invited
                                ? 'Invitación enviada'
                                : lockedByLeader
                                  ? 'Solo el líder puede invitar'
                                  : selectedMode === 'br_bermuda'
                                    ? `Invitar a ${brTeamSize === 'squad' ? 'Escuadra' : 'Dúo'}`
                                    : 'Invitar a partida'
                          }
                        >
                          {inMyParty || invited ? (
                            <Check className="w-3.5 h-3.5" />
                          ) : (
                            <Swords className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    );
                  })}

                  {friendsList.length > 6 && (
                    <button
                      type="button"
                      onClick={() => openSocialModal('amigos')}
                      className="mt-0.5 py-1 text-[10px] font-display font-bold text-sky-300 hover:text-sky-200 text-center transition-colors"
                    >
                      Ver todos ({friendsList.length})
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM BAR: Left Navigation Strip + Emote Menu + Right Mode Selector & Glowing INICIAR */}
      <footer className="relative z-20 flex items-end justify-between gap-2 px-2.5 sm:px-4 pb-2 sm:pb-3">
        {/* Bottom-Left Bar (F | INVENTARIO | ARMAS | EMOTES | ESPECIAL) */}
        <div className="pointer-events-auto relative flex items-center max-w-[58%] sm:max-w-none">
          {emoteMenuOpen && (
            <div className="absolute bottom-full left-0 mb-2 w-64 rounded bg-[#0c101b]/96 border border-amber-400/55 p-2 shadow-2xl space-y-1.5 z-40">
              <div className="flex items-center justify-between border-b border-white/10 pb-1">
                <span className="font-display font-bold text-xs uppercase tracking-wider text-amber-400">
                  Menú de Emotes
                </span>
                <button
                  onClick={() => setEmoteMenuOpen(false)}
                  className="text-slate-400 hover:text-white"
                  aria-label="Cerrar emotes"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Equipped Emotes List */}
              {(() => {
                const visibleMenuEmotes = EMOTE_DEFS.filter((em) => {
                  if (em.id === 'ascenso_angelical' && !hasAscensoEmote) return false;
                  const linkedSkin = getEvoSkinForEmote(em.id);
                  const unlockedByEvo =
                    linkedSkin !== null &&
                    ownedWeaponSkinIds.includes(linkedSkin) &&
                    getEvoLevelForSkin(linkedSkin, profile.evoLevels) >= 7;
                  if (
                    em.source === 'store' &&
                    !hasUnlockedEmote(em.id, ownedEmoteIds, ownedWeaponSkinIds, profile.evoLevels)
                  ) {
                    return false;
                  }
                  return equippedEmotes.includes(em.id) || unlockedByEvo;
                });

                return (
                  <div className="space-y-1.5">
                    {visibleMenuEmotes.map((em) => (
                      <button
                        key={em.id}
                        onClick={() => {
                          onTriggerEmote(em.id);
                          setEmoteMenuOpen(false);
                        }}
                        className={`w-full p-2 rounded-sm border flex items-center justify-between gap-2 text-left transition-colors ${
                          em.id === 'abismo_cosmico_awm'
                            ? 'bg-gradient-to-r from-zinc-900/90 via-purple-700/40 to-fuchsia-600/30 border-purple-400 text-white'
                            : em.id === 'cromatico_mp40'
                              ? 'bg-gradient-to-r from-teal-500/20 to-purple-600/30 border-purple-400 text-white'
                              : em.id === 'ascenso_angelical'
                                ? 'bg-gradient-to-r from-amber-500/20 to-purple-700/25 border-amber-400 text-white'
                                : 'bg-white/8 hover:bg-white/15 border-white/12 text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {em.id === 'ascenso_angelical' && (
                            <Feather className="w-4 h-4 text-amber-300 shrink-0" />
                          )}
                          {(em.id === 'cromatico_mp40' || em.id === 'abismo_cosmico_awm') && (
                            <Sparkles className="w-4 h-4 text-purple-300 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <div className="font-display font-bold text-xs truncate">{em.name}</div>
                            <div className="text-[9px] text-slate-400">{em.subtitle}</div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded-sm bg-amber-500 text-slate-950 font-display font-bold text-[10px] shrink-0">
                          Usar
                        </span>
                      </button>
                    ))}

                    {visibleMenuEmotes.length === 0 && (
                      <div className="p-2 text-[11px] text-slate-400 text-center">
                        No tienes emotes equipados.
                      </div>
                    )}

                <button
                  onClick={() => {
                    setEmoteMenuOpen(false);
                    setInvInitialSection('emote');
                    changeDrawer('inventory');
                  }}
                  className="w-full py-1.5 rounded-sm bg-white/8 hover:bg-white/15 border border-white/10 text-[10px] font-semibold text-amber-300"
                >
                  Equipar / Quitar Emotes en Inventario
                </button>
                  </div>
                );
              })()}
            </div>
          )}

          <div className="flex items-center bg-[#0b0e18]/92 border border-white/15 rounded-sm overflow-x-auto shadow-lg">
            <div className="px-2.5 py-2 bg-gradient-to-br from-purple-600 to-indigo-700 font-display font-black italic text-white text-sm sm:text-base shrink-0">
              F
            </div>

            <button
              onClick={() => {
                setInvInitialSection('ropa');
                changeDrawer(drawer === 'inventory' ? 'none' : 'inventory');
              }}
              className={`px-2.5 sm:px-3 py-2 flex items-center gap-1.5 text-[11px] font-display font-bold tracking-wide whitespace-nowrap border-r border-white/10 transition-colors ${
                drawer === 'inventory' ? 'bg-amber-500/25 text-amber-300' : 'text-slate-200 hover:bg-white/8'
              }`}
            >
              <Package className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>INVENTARIO</span>
            </button>

            <button
              onClick={() => changeDrawer('armory')}
              className="px-2.5 sm:px-3 py-2 flex items-center gap-1.5 text-[11px] font-display font-bold tracking-wide whitespace-nowrap border-r border-white/10 transition-colors text-slate-200 hover:bg-white/8"
            >
              <Crosshair className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>ARMAS</span>
            </button>

            <button
              onClick={() => setEmoteMenuOpen((o) => !o)}
              className={`px-2.5 sm:px-3 py-2 flex items-center gap-1.5 text-[11px] font-display font-bold tracking-wide whitespace-nowrap border-r border-white/10 transition-colors ${
                emoteMenuOpen ? 'bg-amber-500/25 text-amber-300' : 'text-slate-200 hover:bg-white/8'
              }`}
            >
              <Smile className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>EMOTES</span>
            </button>

            <button
              onClick={() => changeDrawer('armory')}
              className="hidden sm:flex px-3 py-2 items-center gap-1.5 text-[11px] font-display font-bold tracking-wide whitespace-nowrap border-r border-white/10 text-slate-200 hover:bg-white/8 transition-colors"
            >
              <Layers className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              <span>PRESET</span>
            </button>

            <button
              onClick={() => changeDrawer(drawer === 'special' ? 'none' : 'special')}
              className={`px-2.5 sm:px-3 py-2 flex items-center gap-1.5 text-[11px] font-display font-bold tracking-wide whitespace-nowrap transition-colors ${
                drawer === 'special' ? 'bg-amber-500/25 text-amber-300' : 'text-slate-200 hover:bg-white/8'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>ESPECIAL</span>
            </button>
          </div>
        </div>

        {/* Bottom-Right: BR Team Size + Mode Picker Card stacked above Glowing INICIAR CTA */}
        <div className="pointer-events-auto relative flex flex-col items-end gap-1.5 shrink-0">
          {modeMenuOpen && (
            <div className="absolute bottom-full right-0 mb-2 w-60 rounded bg-[#0c101b]/96 border border-amber-400/50 p-1.5 shadow-2xl space-y-1 z-40">
              {(['br_bermuda', 'clash_squad', 'training'] as GameMode[]).map((mid) => {
                const info = MODE_META[mid];
                const active = selectedMode === mid;
                const isBrOption = mid === 'br_bermuda';
                return (
                  <div key={mid} className="space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectMode(mid);
                        setModeMenuOpen(false);
                      }}
                      className={`w-full text-left px-2.5 py-2 rounded-sm flex items-center justify-between transition-colors ${
                        active
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'bg-white/5 text-white hover:bg-white/12'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-display font-bold">{info.title}</div>
                        <div className={`text-[10px] ${active ? 'text-slate-900' : 'text-slate-400'}`}>
                          {isBrOption ? BR_TEAM_SIZE_META[brTeamSize].subtitle : info.subtitle}
                        </div>
                      </div>
                      <span className="text-[10px] font-mono-hud font-bold px-1.5 py-0.5 rounded bg-black/20">
                        {info.badge}
                      </span>
                    </button>
                    {isBrOption && (
                      <div className="grid grid-cols-3 gap-1 px-0.5 pb-0.5">
                        {(['solo', 'duo', 'squad'] as BrTeamSize[]).map((size) => {
                          const meta = BR_TEAM_SIZE_META[size];
                          const sizeActive = selectedMode === 'br_bermuda' && brTeamSize === size;
                          return (
                            <button
                              key={size}
                              type="button"
                              aria-pressed={sizeActive}
                              onClick={() => {
                                onSelectMode('br_bermuda');
                                onSelectBrTeamSize(size);
                                setModeMenuOpen(false);
                              }}
                              className={`min-h-[30px] px-1.5 py-1 rounded-sm text-[10px] font-display font-bold tracking-wide whitespace-nowrap border transition-colors ${
                                sizeActive
                                  ? 'bg-amber-400/20 border-amber-400 text-amber-300'
                                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/12 hover:text-white'
                              }`}
                            >
                              {meta.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* 4-Map Selector (Free Fire Maps) */}
              {onSelectMap && (
                <div className="pt-1.5 mt-1 border-t border-white/10 space-y-1">
                  <div className="px-1 flex items-center gap-1 text-[9px] font-mono-hud uppercase tracking-wider text-amber-300">
                    <MapIcon className="w-3 h-3" />
                    <span>Mapa Battle Royale</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {MAP_ORDER.map((mId) => {
                      const def = MAP_DEFS[mId];
                      const active = selectedMap === mId;
                      return (
                        <button
                          key={mId}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            onSelectMap(mId);
                          }}
                          className={`px-2 py-1.5 rounded-sm border text-left transition-colors ${
                            active
                              ? 'bg-amber-500 text-slate-950 border-yellow-200 font-bold'
                              : 'bg-white/5 text-slate-200 border-white/10 hover:bg-white/12'
                          }`}
                        >
                          <div className="text-[10px] font-display font-bold leading-tight truncate">
                            {def.name}
                          </div>
                          <div
                            className={`text-[9px] leading-tight truncate ${
                              active ? 'text-slate-900' : 'text-slate-400'
                            }`}
                          >
                            {def.subtitle}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Compact Party Roster (only visible when friends joined or BR invites are pending) */}
          {selectedMode === 'br_bermuda' && brTeamSize !== 'solo' && (() => {
            const maxMembers = brTeamSize === 'squad' ? 4 : 2;
            const maxAllies = maxMembers - 1;
            const shownAllies = partyAllies.slice(0, maxAllies);
            const shownPending = pendingBrInvites.slice(
              0,
              Math.max(0, maxAllies - shownAllies.length)
            );
            if (shownAllies.length === 0 && shownPending.length === 0) return null;
            const currentCount = 1 + shownAllies.length;

            return (
              <div className="w-[192px] sm:w-[224px] rounded-sm bg-[#0b0e18]/94 border border-white/15 p-1.5 shadow-lg space-y-1">
                <div className="flex items-center justify-between gap-1 px-0.5">
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="font-display font-bold text-[10px] tracking-wider uppercase text-amber-300 truncate">
                      {brTeamSize === 'squad' ? 'Escuadra' : 'Dúo'}
                    </span>
                    <span className="font-mono-hud tabular-nums text-[10px] text-slate-300">
                      {currentCount}/{maxMembers}
                    </span>
                  </div>
                  {isInParty && (
                    <button
                      type="button"
                      disabled={Boolean(partyBusyKey)}
                      onClick={() => void runPartyAction('leave', onLeaveParty)}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-sm text-[9px] font-display font-bold text-red-300 hover:bg-red-500/20 disabled:opacity-50 transition-colors"
                      title="Salir del equipo"
                    >
                      <LogOut className="w-2.5 h-2.5" />
                      <span>Salir</span>
                    </button>
                  )}
                </div>

                <div className="space-y-1">
                  {shownAllies.map((ally) => (
                    <div
                      key={ally.playerId}
                      className="h-7 px-1.5 rounded-sm bg-sky-500/12 border border-sky-400/30 flex items-center justify-between gap-1.5"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <img
                          src={resolvePublicAvatarUrl(ally)}
                          alt={ally.nickname}
                          onError={(e) => {
                            if (e.currentTarget.dataset.fallback !== '1') {
                              e.currentTarget.dataset.fallback = '1';
                              e.currentTarget.src =
                                CHARACTER_AVATARS[ally.selectedCharacter] ?? CHARACTER_AVATARS.kelly;
                            }
                          }}
                          className="w-5 h-5 rounded-sm object-cover object-top border border-sky-400/40 bg-slate-900 shrink-0"
                        />
                        <span className="text-[10px] font-bold text-white truncate">
                          {ally.nickname}
                        </span>
                        {ally.isLeader && (
                          <Crown
                            className="w-3 h-3 text-amber-400 shrink-0"
                            aria-label="Líder del equipo"
                          />
                        )}
                      </div>
                      {isPartyLeader && (
                        <button
                          type="button"
                          disabled={Boolean(partyBusyKey)}
                          onClick={() =>
                            void runPartyAction(`kick:${ally.playerId}`, () =>
                              onKickPartyMember(ally.playerId)
                            )
                          }
                          className="w-5 h-5 rounded-sm flex items-center justify-center text-slate-300 hover:text-red-200 hover:bg-red-500/25 disabled:opacity-50 shrink-0 transition-colors"
                          aria-label={`Retirar a ${ally.nickname} del equipo`}
                          title={`Retirar a ${ally.nickname}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))}

                  {shownPending.map((inv) => (
                    <div
                      key={inv.id}
                      className="h-7 px-1.5 rounded-sm bg-amber-500/10 border border-dashed border-amber-400/40 flex items-center justify-between gap-1"
                    >
                      <div className="min-w-0 flex items-center gap-1">
                        <span className="text-[10px] font-semibold text-amber-200 truncate">
                          {inv.otherPlayer.nickname}
                        </span>
                        <span className="text-[9px] text-amber-300/80 shrink-0">· Invitado</span>
                      </div>
                      <button
                        type="button"
                        disabled={Boolean(partyBusyKey)}
                        onClick={() =>
                          void runPartyAction(`cancel:${inv.id}`, () =>
                            onCancelMatchInvite(inv.id)
                          )
                        }
                        className="w-5 h-5 rounded-sm flex items-center justify-center text-amber-200 hover:text-red-200 hover:bg-red-500/25 disabled:opacity-50 shrink-0 transition-colors"
                        aria-label={`Cancelar invitación a ${inv.otherPlayer.nickname}`}
                        title="Cancelar invitación"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}

          {/* BR Team Size Segmented Selector (Solo / Dúo / Escuadra) */}
          {selectedMode === 'br_bermuda' && (
            <div
              role="group"
              aria-label="Tamaño de equipo en Battle Royale"
              className="flex items-center gap-0.5 p-0.5 rounded-sm bg-[#0b0e18]/94 border border-white/15 shadow-lg"
            >
              {(['solo', 'duo', 'squad'] as BrTeamSize[]).map((size) => {
                const meta = BR_TEAM_SIZE_META[size];
                const active = brTeamSize === size;
                const locked = isInParty && !isPartyLeader && !active && size !== 'solo';
                const Icon = size === 'solo' ? User : Users;
                return (
                  <button
                    key={size}
                    type="button"
                    aria-pressed={active}
                    disabled={locked}
                    onClick={() => onSelectBrTeamSize(size)}
                    title={
                      locked
                        ? 'Solo el líder puede cambiar entre Dúo y Escuadra'
                        : size === 'solo' && isInParty
                          ? 'Salir del equipo y jugar Solo'
                          : meta.label
                    }
                    className={`min-h-[34px] sm:min-h-[36px] px-2 sm:px-2.5 rounded-sm flex items-center justify-center gap-1 text-[10px] sm:text-[11px] font-display font-bold tracking-wide whitespace-nowrap transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span>{meta.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Mode Selector Pill-free Card */}
          <button
            type="button"
            onClick={() => setModeMenuOpen((o) => !o)}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-sm bg-gradient-to-r from-[#281b54]/95 to-[#16192e]/95 border border-purple-400/60 hover:border-amber-400 transition-colors shadow-lg"
          >
            <div
              style={{ borderColor: isClashSelected ? clashRank.color : rank.color }}
              className="w-7 h-7 rounded-sm border bg-black/40 flex items-center justify-center text-[10px] font-mono-hud font-bold text-amber-300 shrink-0"
            >
              {selectedMode === 'br_bermuda'
                ? `${BR_TEAM_SIZE_META[brTeamSize].teamSize}P`
                : modeInfo.badge}
            </div>
            <div className="text-left leading-tight">
              <div className="font-display font-bold text-[11px] sm:text-xs text-white tracking-wide">
                {modeInfo.title}
              </div>
              <div className="text-[10px] text-amber-300/90">
                {isClashSelected
                  ? `${clashRank.name} · ★ ${profile.clashStars ?? 0}`
                  : selectedMode === 'br_bermuda'
                    ? `${MAP_DEFS[selectedMap]?.name ?? 'Bermuda'} · ${BR_TEAM_SIZE_META[brTeamSize].shortLabel}`
                    : modeInfo.subtitle}
              </div>
            </div>
          </button>

          {/* Main Glowing Gold INICIAR Button */}
          {isInParty && !isPartyLeader && selectedMode === 'br_bermuda' ? (
            <button
              type="button"
              disabled
              className="min-w-[152px] sm:min-w-[186px] h-11 sm:h-12 px-4 rounded-sm bg-[#161b2c]/95 border border-amber-400/45 text-amber-200 font-display font-bold text-xs sm:text-sm tracking-wider flex items-center justify-center gap-1.5 cursor-not-allowed shadow-lg"
            >
              <Crown className="w-4 h-4 text-amber-400 shrink-0" />
              <span>ESPERANDO LÍDER</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onStartMatch()}
              className="min-w-[152px] sm:min-w-[186px] h-11 sm:h-12 px-5 rounded-sm bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 active:scale-[0.98] text-slate-950 font-display font-black text-base sm:text-lg tracking-widest flex items-center justify-center gap-2 shadow-[0_0_24px_rgba(245,158,11,0.55)] border border-yellow-200 transition-all"
            >
              <Play className="w-5 h-5 fill-slate-950" />
              INICIAR
            </button>
          )}
        </div>
      </footer>


      {drawer === 'special' && (
        <SpecialSkillsModal
          skillLoadout={
            profile.skillLoadout ?? {
              active: 'alok_sonido',
              passives: ['kelly_carrera', 'hayato_bushido', 'moco_ojo'],
            }
          }
          onUpdateSkillLoadout={onUpdateSkillLoadout}
          onClose={() => changeDrawer('none')}
        />
      )}

      {drawer === 'inventory' && (
        <InventoryModal
          profile={profile}
          initialSection={invInitialSection}
          rotated90={rotated90}
          onRotateCharacter={onRotateCharacter}
          onToggleEquipCosmetic={onToggleEquipCosmetic}
          onToggleEquipEmote={onToggleEquipEmote}
          onTriggerEmote={onTriggerEmote}
          onCancelEmote={onCancelEmote}
          onPreviewEntrance={(id) => handlePreviewEntranceFromUi(id, 'inventory')}
          onUpdateSkillLoadout={onUpdateSkillLoadout}
          onOpenStoreClothes={() => {
            setStoreTab('clothes');
            setStoreSlotFilter('ALL');
            changeDrawer('store');
          }}
          onOpenStoreEntrances={() => {
            setStoreTab('entrances');
            changeDrawer('store');
          }}
          onOpenLuckRoyale={() => openLuckRoyale(true)}
          onOpenProfile={() => changeDrawer('profile')}
          onClose={() => changeDrawer('none')}
        />
      )}

      {drawer === 'profile' && (
        <PlayerProfileModal
          profile={profile}
          selectedMode={selectedMode}
          linkingProvider={linkingProvider}
          linkError={linkError}
          onUpdateNickname={onUpdateNickname}
          onUpdateAvatar={(avatarId) => {
            setAvatarImgFailed(false);
            onUpdateAvatar(avatarId);
          }}
          onUpdateSignature={onUpdateSignature}
          onSelectCharacter={(cid) => {
            setAvatarImgFailed(false);
            onSelectCharacter(cid);
          }}
          onEquipSlotWeapon={onEquipSlotWeapon}
          onToggleEquipWeaponSkin={onToggleEquipWeaponSkin}
          onToggleEquipCosmetic={onToggleEquipCosmetic}
          onToggleEquipEmote={onToggleEquipEmote}
          onTriggerEmote={onTriggerEmote}
          onCancelEmote={onCancelEmote}
          onLinkProvider={onLinkProvider}
          onUnlinkProvider={onUnlinkProvider}
          onSwitchAccount={onSwitchAccount}
          onOpenArmory={() => changeDrawer('armory')}
          onOpenInventory={() => {
            setInvInitialSection('ropa');
            changeDrawer('inventory');
          }}
          onClose={() => changeDrawer('none')}
        />
      )}

      {drawer === 'mail' && (
        <MailModal
          profile={profile}
          inbox={inbox}
          loading={mailLoading}
          onSelectMessage={onSelectMailMessage}
          onClaimOne={onClaimMailOne}
          onClaimAll={onClaimMailAll}
          onDeleteOne={onDeleteMailOne}
          onClearRead={onClearReadMail}
          onSendMail={onSendModeratorMail}
          onToggleModerator={onToggleModeratorRole}
          onClose={() => changeDrawer('none')}
        />
      )}

      {visibleIncomingInvite && (
        <div className="pointer-events-auto absolute top-14 right-2.5 sm:right-4 z-40 w-[264px] sm:w-[300px] rounded-sm bg-[#0d1322]/96 border border-amber-400/55 p-2.5 shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-sm bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <Swords className="w-4 h-4" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="text-[10px] font-mono-hud uppercase tracking-wider text-amber-300">
                  Solicitud de partida
                </div>
                <div className="text-xs font-display font-bold text-white truncate">
                  {visibleIncomingInvite.otherPlayer.nickname}
                </div>
                <div className="text-[10px] text-slate-300 truncate">
                  {MODE_META[visibleIncomingInvite.mode]?.title ?? 'Partida'}
                  {visibleIncomingInvite.mode === 'br_bermuda'
                    ? ` · ${visibleIncomingInvite.teamSize === 'squad' ? 'Escuadra' : 'Dúo'}`
                    : ''}{' '}
                  · ID{' '}
                  <span className="font-mono-hud tabular-nums">
                    {visibleIncomingInvite.fromPlayerId}
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setDismissedInviteIds((prev) =>
                  prev.includes(visibleIncomingInvite.id)
                    ? prev
                    : [...prev, visibleIncomingInvite.id]
                )
              }
              className="w-6 h-6 rounded-sm flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 shrink-0"
              aria-label="Ocultar aviso de invitación"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-1.5">
            <button
              type="button"
              disabled={acceptingInviteId === visibleIncomingInvite.id}
              onClick={() =>
                void handleBannerAcceptInvite(
                  visibleIncomingInvite.id,
                  visibleIncomingInvite.mode,
                  visibleIncomingInvite.otherPlayer.nickname
                )
              }
              className="flex-1 py-1.5 px-2.5 rounded-sm bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-display font-bold text-xs flex items-center justify-center gap-1 transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{visibleIncomingInvite.mode === 'br_bermuda' ? 'Unirse' : 'Aceptar'}</span>
            </button>
            <button
              type="button"
              onClick={() => openSocialModal('solicitudes')}
              className="py-1.5 px-2.5 rounded-sm bg-white/10 hover:bg-white/15 border border-white/12 text-slate-200 font-display font-bold text-xs transition-colors"
            >
              Ver
            </button>
          </div>
        </div>
      )}

      {drawer === 'social' && (
        <FriendsSearchModal
          key={`${socialInitialTab}:${socialInitialSearchId}`}
          profile={profile}
          selectedMode={selectedMode}
          brTeamSize={brTeamSize}
          socialState={socialState}
          socialLoading={socialLoading}
          initialTab={socialInitialTab}
          initialSearchId={socialInitialSearchId}
          onRefreshSocial={onRefreshSocial}
          onInvitedBrTeamSize={(size) => {
            if (brTeamSize === 'solo' && size !== 'solo') {
              onSelectBrTeamSize(size, { silent: true });
            }
          }}
          onAcceptMatchInvite={(mode, fromNickname, options) => {
            setSocialInitialSearchId('');
            setDrawer('none');
            onAcceptMatchInvite(mode, fromNickname, options);
          }}
          onOpenOwnProfile={() => {
            setSocialInitialSearchId('');
            changeDrawer('profile');
          }}
          onCancelEmote={onCancelEmote}
          onClose={() => {
            setSocialInitialSearchId('');
            changeDrawer('none');
          }}
        />
      )}
    </div>
  );
}
