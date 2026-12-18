import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ban } from 'lucide-react';
import { CollaborationsModal } from './components/CollaborationsModal';
import { CustomHudEditor } from './components/CustomHudEditor';
import { DevPanelModal } from './components/DevPanelModal';
import { GameHUD } from './components/GameHUD';
import { IntroSequence } from './components/IntroSequence';
import { LobbyScreen } from './components/LobbyScreen';
import { LuckPrize } from './components/LuckRoyaleView';
import { MatchSummaryModal } from './components/MatchSummaryModal';
import { NewAccountOnboardingModal } from './components/NewAccountOnboardingModal';
import { OwnerFloatingPanel } from './components/OwnerFloatingPanel';
import { SettingsModal } from './components/SettingsModal';
import { TutorialOverlay } from './components/TutorialOverlay';
import {
  COSMETIC_ITEMS,
  createEmptyMissionProgress,
  DEFAULT_HUD_LAYOUT,
  DEFAULT_KEYBINDS,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  EMOTE_DEFS,
  EmoteDef,
  EVO_UPGRADE_TOKEN_COSTS,
  GLACIAL_ENTRANCE_ID,
  MAP_DEFS,
  WEAPON_SKINS,
} from './game/constants';
import { soundEngine } from './game/audio';
import { BattleRoyaleEngine } from './game/engine';
import { type EvoSkinId, getEvoEmoteForSkin, getEvoLevelForSkin } from './game/evoWeapons';
import {
  BrTeamSize,
  CharacterId,
  CosmeticItemDef,
  EmoteId,
  EntranceId,
  EntrancePlaybackState,
  FloatingDamage,
  GameMailMessage,
  GameMode,
  GameSettings,
  HudSnapshot,
  InventoryRecord,
  LiveOpsSnapshot,
  MailAttachment,
  MailCategory,
  MapId,
  MatchResultPlayerRow,
  OwnerGrantCommand,
  PlayerBanInfo,
  PlayerExperienceLevel,
  PlayerProfile,
  SkillLoadout,
  SocialStateResponse,
  SquadAllyConfig,
  WeaponId,
  WeaponSkinDef,
} from './game/types';
import { resolveProfileAvatarUrl } from './lib/avatars';
import {
  fetchAuthStatus,
  launchOAuthPopup,
  LinkedAccountsMap,
  OAuthProvider,
  unlinkProviderAccount,
} from './lib/oauthClient';
import {
  registerNewAccountOnServer,
  updateAccountOnboardingOnServer,
} from './lib/accountClient';
import {
  saveProfileIntegrityTag,
  startVerifiedMatchSession,
  verifyMatchOnServer,
  verifyProfileIntegrity,
} from './lib/antiCheatClient';
import {
  claimAllMailGiftsOnServer,
  claimMailGiftOnServer,
  clearReadMailOnServer,
  deleteMailOnServer,
  fetchMailInbox,
  InboxStateResponse,
  markMailReadOnServer,
  sendModeratorMailOnServer,
  setModeratorRoleOnServer,
} from './lib/mailClient';
import { fetchPublicLiveOps } from './lib/liveOpsClient';
import { ackOwnerCommandsOnServer, syncOwnerPlayerState } from './lib/ownerClient';
import {
  fetchSocialState,
  kickPartyMemberOnServer,
  leavePartyOnServer,
  respondMatchInviteOnServer,
  sendMatchInviteOnServer,
  startPartyMatchOnServer,
  updatePartyTeamSizeOnServer,
} from './lib/socialClient';

const PROFILE_KEY = 'bermuda_fire_profile_v1';
const SAVED_ACCOUNTS_KEY = 'bermuda_fire_accounts_v1';
const SETTINGS_KEY = 'bermuda_fire_settings_v1';
const BR_TEAM_SIZE_KEY = 'bermuda_fire_br_team_size_v1';
const OWNER_SEQ_KEY = 'bermuda_fire_owner_seq_v1';

function getStoredOwnerAckSeq(playerId: string): number {
  if (!playerId) return 0;
  try {
    const raw = localStorage.getItem(OWNER_SEQ_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    return typeof map[playerId] === 'number' && Number.isFinite(map[playerId]) ? map[playerId] : 0;
  } catch {
    return 0;
  }
}

function setStoredOwnerAckSeq(playerId: string, seq: number): void {
  if (!playerId || seq <= 0) return;
  try {
    const raw = localStorage.getItem(OWNER_SEQ_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    map[playerId] = Math.max(map[playerId] || 0, seq);
    localStorage.setItem(OWNER_SEQ_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

const DIAMOND_GRANT_KEY = 'bermuda_fire_diamond_grant_1m';
const NICKNAME_GRANT_KEY = 'bermuda_fire_nickname_moderador_lite';
const ACCOUNT_SESSION_KEY = 'bermuda_fire_account_active_v1';
const CHANCLA_GRANT_KEY = 'bermuda_fire_chancla_skin_v1';
const AWM_BLACK_HOLE_GRANT_KEY = 'bermuda_fire_awm_black_hole_v1';
const COLLECTION_GRANT_KEY = 'bermuda_fire_collection_v1';

const VALID_PLAYER_ID_RE = /^\d{4,16}$/;

function isValidPlayerId(value: unknown): value is string {
  return typeof value === 'string' && VALID_PLAYER_ID_RE.test(value.trim());
}

function hasLegacyProfileProgress(base: Partial<PlayerProfile>): boolean {
  const matches = typeof base.matches === 'number' && base.matches > 0;
  const totalKills = typeof base.totalKills === 'number' && base.totalKills > 0;
  const booyahs = typeof base.booyahs === 'number' && base.booyahs > 0;
  const level = typeof base.level === 'number' && base.level > 1;
  const rankPoints = typeof base.rankPoints === 'number' && base.rankPoints > 0;
  const diamonds = typeof base.diamonds === 'number' && base.diamonds > DEFAULT_PROFILE.diamonds;
  const customName =
    typeof base.nickname === 'string' &&
    base.nickname.trim().length > 0 &&
    base.nickname.trim() !== DEFAULT_PROFILE.nickname;
  return matches || totalKills || booyahs || level || rankPoints || diamonds || customName;
}

function detectExistingAccount(initialProfile: PlayerProfile): boolean {
  try {
    if (isValidPlayerId(initialProfile.playerId)) {
      if (localStorage.getItem(ACCOUNT_SESSION_KEY) === '1') return true;
      const rawProfile = localStorage.getItem(PROFILE_KEY);
      if (rawProfile !== null) {
        const parsed = JSON.parse(rawProfile) as Partial<PlayerProfile> | null;
        if (parsed && isValidPlayerId(parsed.playerId)) {
          localStorage.setItem(ACCOUNT_SESSION_KEY, '1');
          return true;
        }
      }
    } else if (localStorage.getItem(ACCOUNT_SESSION_KEY) === '1') {
      localStorage.removeItem(ACCOUNT_SESSION_KEY);
    }
    return false;
  } catch {
    return false;
  }
}

function markAccountActive() {
  try {
    localStorage.setItem(ACCOUNT_SESSION_KEY, '1');
  } catch {
    // ignore storage errors
  }
}

function persistProfileNow(nextProfile: PlayerProfile) {
  if (!isValidPlayerId(nextProfile.playerId)) return;
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
    saveProfileIntegrityTag(nextProfile);
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    const map =
      raw && typeof raw === 'string' ? (JSON.parse(raw) as Record<string, PlayerProfile>) : {};
    const nextMap = map && typeof map === 'object' ? { ...map, [nextProfile.playerId]: nextProfile } : { [nextProfile.playerId]: nextProfile };
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(nextMap));
  } catch {
    // ignore storage quota errors
  }
}

function normalizeLoadedProfile(base: Partial<PlayerProfile>, isLegacySaved: boolean): PlayerProfile {
  const rawPlayerId = typeof base.playerId === 'string' ? base.playerId.trim() : '';
  const validRawId = isValidPlayerId(rawPlayerId) ? rawPlayerId : '';
  const playerId =
    validRawId || (isLegacySaved && hasLegacyProfileProgress(base) ? '100000001' : '');

  let diamonds = base.diamonds ?? DEFAULT_PROFILE.diamonds;
  let nickname = base.nickname || DEFAULT_PROFILE.nickname;

  if (playerId === '100000001') {
    try {
      if (!localStorage.getItem(DIAMOND_GRANT_KEY)) {
        diamonds = Math.max(diamonds, 1000000);
        localStorage.setItem(DIAMOND_GRANT_KEY, '1');
      }
      if (!localStorage.getItem(NICKNAME_GRANT_KEY)) {
        nickname = 'moderador_lite';
        localStorage.setItem(NICKNAME_GRANT_KEY, '1');
      }
    } catch {
      diamonds = Math.max(diamonds, 1000000);
      if (nickname === 'Sobreviviente') {
        nickname = 'moderador_lite';
      }
    }
  }

  const luckObtained = Array.isArray(base.luckObtainedIds) ? base.luckObtainedIds : [];
  const backfillMap: Record<string, { skinId: string; weaponId: WeaponId; name: string }> = {
    mp40_neon: { skinId: 'skin_mp40_neon', weaponId: 'mp40', name: 'MP40 Neón' },
    m1887_cobalto: { skinId: 'skin_m1887_cobalto', weaponId: 'm1887', name: 'M1887 Cobalto' },
    caja_elite: { skinId: 'skin_ak47_flama', weaponId: 'ak47', name: 'AK-47 Flama Verde' },
  };
  const ownedWeaponSkins = new Set<string>(
    Array.isArray(base.ownedWeaponSkinIds) ? base.ownedWeaponSkinIds : []
  );
  const equippedWeaponSkins = { ...(base.equippedWeaponSkins || {}) };
  try {
    if (!localStorage.getItem(CHANCLA_GRANT_KEY)) {
      ownedWeaponSkins.add('skin_cuchillo_chancla');
      if (equippedWeaponSkins.cuchillo === undefined) {
        equippedWeaponSkins.cuchillo = 'skin_cuchillo_chancla';
      }
      localStorage.setItem(CHANCLA_GRANT_KEY, '1');
    }
  } catch {
    ownedWeaponSkins.add('skin_cuchillo_chancla');
  }
  if (ownedWeaponSkins.size === 0) {
    ownedWeaponSkins.add('skin_cuchillo_chancla');
    if (equippedWeaponSkins.cuchillo === undefined) {
      equippedWeaponSkins.cuchillo = 'skin_cuchillo_chancla';
    }
  }
  try {
    if (!localStorage.getItem(AWM_BLACK_HOLE_GRANT_KEY)) {
      ownedWeaponSkins.add('skin_awm_agujero_negro');
      equippedWeaponSkins.awm = 'skin_awm_agujero_negro';
      localStorage.setItem(AWM_BLACK_HOLE_GRANT_KEY, '1');
    }
  } catch {
    ownedWeaponSkins.add('skin_awm_agujero_negro');
    if (equippedWeaponSkins.awm === undefined) {
      equippedWeaponSkins.awm = 'skin_awm_agujero_negro';
    }
  }

  const rawInventory = Array.isArray(base.inventoryItems) ? base.inventoryItems : [];
  const nextInventory = rawInventory.map((item) => {
    if (item.id === 'luck_mp40_neon' && !item.weaponSkinId) {
      return { ...item, category: 'Skin Arma', weaponSkinId: 'skin_mp40_neon' };
    }
    if (item.id === 'luck_m1887_cobalto' && !item.weaponSkinId) {
      return { ...item, category: 'Skin Arma', weaponSkinId: 'skin_m1887_cobalto' };
    }
    if (item.id === 'luck_caja_elite' && !item.weaponSkinId) {
      return { ...item, name: 'AK-47 Flama Verde', category: 'Skin Arma', weaponId: 'ak47' as WeaponId, weaponSkinId: 'skin_ak47_flama' };
    }
    return item;
  });
  for (const lid of luckObtained) {
    const bf = backfillMap[lid];
    if (bf) ownedWeaponSkins.add(bf.skinId);
  }

  const ownedCosmeticsSet = new Set<string>(
    Array.isArray(base.ownedCosmeticIds) ? base.ownedCosmeticIds : []
  );
  if (luckObtained.includes('ascenso_emote')) ownedCosmeticsSet.add('wings_angelical');
  if (luckObtained.includes('alas_celestiales')) ownedCosmeticsSet.add('wings_celestial');

  const equippedCosmetics = { ...(base.equippedCosmetics || {}) };
  if (equippedCosmetics.wings === undefined && base.hasAngelWings) {
    equippedCosmetics.wings = luckObtained.includes('alas_celestiales')
      ? 'wings_celestial'
      : 'wings_angelical';
  }
  try {
    if (!localStorage.getItem(COLLECTION_GRANT_KEY)) {
      ownedCosmeticsSet.add('board_shark');
      ownedCosmeticsSet.add('para_bermuda');
      ownedCosmeticsSet.add('bag_tactica');
      if (equippedCosmetics.board === undefined) equippedCosmetics.board = 'board_shark';
      if (equippedCosmetics.parachute === undefined) equippedCosmetics.parachute = 'para_bermuda';
      if (equippedCosmetics.backpack === undefined) equippedCosmetics.backpack = 'bag_tactica';
      localStorage.setItem(COLLECTION_GRANT_KEY, '1');
    }
  } catch {
    ownedCosmeticsSet.add('board_shark');
    ownedCosmeticsSet.add('para_bermuda');
    ownedCosmeticsSet.add('bag_tactica');
  }
  if (!ownedCosmeticsSet.has('board_shark')) ownedCosmeticsSet.add('board_shark');
  if (!ownedCosmeticsSet.has('para_bermuda')) ownedCosmeticsSet.add('para_bermuda');
  if (!ownedCosmeticsSet.has('bag_tactica')) ownedCosmeticsSet.add('bag_tactica');

  const validCosmeticIds = new Set(COSMETIC_ITEMS.map((c) => c.id));
  const validWeaponSkinIds = new Set(WEAPON_SKINS.map((s) => s.id));
  const validEmoteIds = new Set<EmoteId>(EMOTE_DEFS.map((e) => e.id));

  const cleanedOwnedWeaponSkins = Array.from(ownedWeaponSkins).filter((id) =>
    validWeaponSkinIds.has(id)
  );
  for (const [wid, sid] of Object.entries(equippedWeaponSkins)) {
    if (sid && !validWeaponSkinIds.has(sid)) {
      delete equippedWeaponSkins[wid as WeaponId];
    }
  }

  const cleanedOwnedCosmetics = Array.from(ownedCosmeticsSet).filter((id) =>
    validCosmeticIds.has(id)
  );
  for (const [slot, cid] of Object.entries(equippedCosmetics)) {
    if (cid && !validCosmeticIds.has(cid)) {
      delete equippedCosmetics[slot as keyof typeof equippedCosmetics];
    }
  }

  const defaultEmotes: EmoteId[] = ['booyah', 'saludo'];
  if (luckObtained.includes('ascenso_emote') || base.hasAngelWings) {
    defaultEmotes.push('ascenso_angelical');
  }
  const ownedEmotesSet = new Set<EmoteId>(defaultEmotes);
  if (Array.isArray(base.ownedEmoteIds)) {
    for (const eid of base.ownedEmoteIds) {
      if (validEmoteIds.has(eid)) ownedEmotesSet.add(eid);
    }
  }
  const equippedEmotes = (
    Array.isArray(base.equippedEmotes) ? base.equippedEmotes : defaultEmotes
  ).filter((eid) => validEmoteIds.has(eid));

  const cleanedInventory = nextInventory.filter(
    (item) =>
      (item.source as string) !== 'prime' &&
      !item.id.startsWith('prime_') &&
      !item.id.startsWith('elite_')
  );

  const { prime: _removedPrime, ...cleanBase } = base as Partial<PlayerProfile> & {
    prime?: unknown;
  };

  const experienceLevel: PlayerExperienceLevel | undefined =
    base.experienceLevel === 'novice' ||
    base.experienceLevel === 'intermediate' ||
    base.experienceLevel === 'veteran'
      ? base.experienceLevel
      : undefined;
  const onboardingCompleted =
    typeof base.onboardingCompleted === 'boolean'
      ? base.onboardingCompleted
      : isLegacySaved && Boolean(playerId);
  const tutorialCompleted =
    typeof base.tutorialCompleted === 'boolean' ? base.tutorialCompleted : onboardingCompleted;

  const rawEvoLevels =
    base.evoLevels && typeof base.evoLevels === 'object' ? base.evoLevels : {};
  const normalizedEvoLevels: Record<string, number> = {
    skin_mp40_cromatico: Math.max(1, Math.min(7, Math.floor(Number(rawEvoLevels.skin_mp40_cromatico) || 1))),
    skin_awm_agujero_negro: Math.max(1, Math.min(7, Math.floor(Number(rawEvoLevels.skin_awm_agujero_negro) || 1))),
  };
  for (const [k, v] of Object.entries(rawEvoLevels)) {
    if (k !== 'skin_ak47_navidad_evo' && !(k in normalizedEvoLevels) && typeof v === 'number' && Number.isFinite(v)) {
      normalizedEvoLevels[k] = Math.max(1, Math.min(7, Math.floor(v)));
    }
  }
  const selectedMap: MapId =
    base.selectedMap && base.selectedMap in MAP_DEFS ? (base.selectedMap as MapId) : 'bermuda';
  const safeSelectedCharacter: CharacterId =
    base.selectedCharacter === 'noel'
      ? 'kelly'
      : (base.selectedCharacter ?? DEFAULT_PROFILE.selectedCharacter);

  return {
    ...DEFAULT_PROFILE,
    ...cleanBase,
    selectedCharacter: safeSelectedCharacter,
    playerId,
    nickname,
    clashStars:
      typeof base.clashStars === 'number' && base.clashStars >= 0
        ? base.clashStars
        : DEFAULT_PROFILE.clashStars,
    diamonds,
    evoTokens:
      typeof base.evoTokens === 'number' && Number.isFinite(base.evoTokens) && base.evoTokens >= 0
        ? Math.floor(base.evoTokens)
        : (DEFAULT_PROFILE.evoTokens ?? 80),
    christmasCrates: 0,
    luckTickets:
      typeof base.luckTickets === 'number' && Number.isFinite(base.luckTickets) && base.luckTickets >= 0
        ? Math.floor(base.luckTickets)
        : (DEFAULT_PROFILE.luckTickets ?? 2),
    evoLevels: normalizedEvoLevels,
    christmasLuckSpins:
      typeof base.christmasLuckSpins === 'number' && Number.isFinite(base.christmasLuckSpins) && base.christmasLuckSpins >= 0
        ? Math.floor(base.christmasLuckSpins)
        : 0,
    christmasLuckObtainedIds: Array.isArray(base.christmasLuckObtainedIds)
      ? base.christmasLuckObtainedIds.filter((id): id is string => typeof id === 'string')
      : [],
    claimedMissionIds: Array.isArray(base.claimedMissionIds)
      ? base.claimedMissionIds.filter((id): id is string => typeof id === 'string')
      : [],
    missionProgress: (() => {
      const fallback = createEmptyMissionProgress();
      const raw = base.missionProgress;
      if (!raw || typeof raw !== 'object') return fallback;
      const sameDay = raw.dayKey === fallback.dayKey;
      const sameWeek = raw.weekKey === fallback.weekKey;
      return {
        dayKey: fallback.dayKey,
        weekKey: fallback.weekKey,
        dailyMatches: sameDay ? Math.max(0, Number(raw.dailyMatches) || 0) : 0,
        dailyKills: sameDay ? Math.max(0, Number(raw.dailyKills) || 0) : 0,
        dailyDamage: sameDay ? Math.max(0, Number(raw.dailyDamage) || 0) : 0,
        weeklyMatches: sameWeek ? Math.max(0, Number(raw.weeklyMatches) || 0) : 0,
        weeklyKills: sameWeek ? Math.max(0, Number(raw.weeklyKills) || 0) : 0,
        weeklyWins: sameWeek ? Math.max(0, Number(raw.weeklyWins) || 0) : 0,
        weeklyHeadshots: sameWeek ? Math.max(0, Number(raw.weeklyHeadshots) || 0) : 0,
      };
    })(),
    ownedCharacterIds: Array.isArray(base.ownedCharacterIds)
      ? base.ownedCharacterIds
      : (DEFAULT_PROFILE.ownedCharacterIds ?? ['kelly', 'alok', 'hayato', 'moco']),
    selectedMap,
    loadout: {
      ...DEFAULT_PROFILE.loadout,
      ...(base.loadout || {}),
    },
    ownedCosmeticIds: cleanedOwnedCosmetics,
    equippedCosmetics,
    ownedWeaponSkinIds: cleanedOwnedWeaponSkins,
    equippedWeaponSkins,
    ownedEmoteIds: Array.from(ownedEmotesSet),
    equippedEmotes,
    skillLoadout: base.skillLoadout
      ? {
          active: base.skillLoadout.active ?? null,
          passives: [
            base.skillLoadout.passives?.[0] ?? null,
            base.skillLoadout.passives?.[1] ?? null,
            base.skillLoadout.passives?.[2] ?? null,
          ],
        }
      : DEFAULT_PROFILE.skillLoadout,
    inventoryItems: cleanedInventory,
    ...(experienceLevel ? { experienceLevel } : {}),
    onboardingCompleted,
    tutorialCompleted,
  };
}

function createFreshProfile(
  playerId: string,
  nickname: string,
  linkedAccounts?: LinkedAccountsMap,
  options?: {
    experienceLevel?: PlayerExperienceLevel;
    onboardingCompleted?: boolean;
    tutorialCompleted?: boolean;
  }
): PlayerProfile {
  return normalizeLoadedProfile(
    {
      ...DEFAULT_PROFILE,
      playerId,
      nickname: nickname.trim().slice(0, 18) || 'Sobreviviente',
      linkedAccounts,
      experienceLevel: options?.experienceLevel,
      onboardingCompleted: options?.onboardingCompleted ?? false,
      tutorialCompleted: options?.tutorialCompleted ?? false,
    },
    false
  );
}

function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      return createFreshProfile('', 'Sobreviviente');
    }
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const normalized = normalizeLoadedProfile(parsed, true);
    const integrity = verifyProfileIntegrity(normalized);
    return integrity.sanitized;
  } catch {
    return createFreshProfile('', 'Sobreviviente');
  }
}

function loadSavedAccountsMap(activeProfile: PlayerProfile): Record<string, PlayerProfile> {
  const map: Record<string, PlayerProfile> = {};
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, Partial<PlayerProfile>>;
      if (parsed && typeof parsed === 'object') {
        for (const [id, prof] of Object.entries(parsed)) {
          if (!isValidPlayerId(id) || !prof || typeof prof !== 'object') continue;
          const cleanId = id.trim();
          const savedOnboarding =
            typeof prof.onboardingCompleted === 'boolean' ? prof.onboardingCompleted : true;
          const normalized = normalizeLoadedProfile(
            {
              ...prof,
              playerId: cleanId,
              onboardingCompleted: savedOnboarding,
              tutorialCompleted:
                typeof prof.tutorialCompleted === 'boolean'
                  ? prof.tutorialCompleted
                  : savedOnboarding,
            },
            false
          );
          if (normalized.playerId) {
            map[normalized.playerId] = normalized;
          }
        }
      }
    }
  } catch {
    // ignore corrupted accounts vault
  }
  if (isValidPlayerId(activeProfile.playerId)) {
    map[activeProfile.playerId] = activeProfile;
  }
  return map;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<BattleRoyaleEngine | null>(null);

  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [savedAccounts, setSavedAccounts] = useState<Record<string, PlayerProfile>>(() =>
    loadSavedAccountsMap(profile)
  );
  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadStorage(SETTINGS_KEY, DEFAULT_SETTINGS);
    return {
      ...DEFAULT_SETTINGS,
      ...loaded,
      aimMode:
        loaded.aimMode === 'precise_scope' || loaded.aimMode === 'full_control'
          ? loaded.aimMode
          : 'default',
      orientationMode: 'horizontal',
      hudLayout: {
        ...DEFAULT_HUD_LAYOUT,
        ...(loaded.hudLayout || {}),
      },
      keybinds: {
        ...DEFAULT_KEYBINDS,
        ...(loaded.keybinds || {}),
      },
    };
  });
  const [selectedMode, setSelectedMode] = useState<GameMode>('br_bermuda');
  const [brTeamSize, setBrTeamSize] = useState<BrTeamSize>(() => {
    try {
      const saved = localStorage.getItem(BR_TEAM_SIZE_KEY);
      if (saved === 'solo' || saved === 'duo' || saved === 'squad') return saved;
    } catch {
      // ignore
    }
    return 'solo';
  });
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [floatingDamages, setFloatingDamages] = useState<FloatingDamage[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [showHudEditor, setShowHudEditor] = useState(false);
  const [liveOps, setLiveOps] = useState<LiveOpsSnapshot | null>(null);
  const [showCollabsModal, setShowCollabsModal] = useState(false);
  const [showDevPanel, setShowDevPanel] = useState(false);
  const [showOwnerPanel, setShowOwnerPanel] = useState(false);
  const [hasSavedAccount, setHasSavedAccount] = useState<boolean>(() =>
    detectExistingAccount(profile)
  );
  const [introStartStage, setIntroStartStage] = useState<'splash' | 'entry'>('splash');
  const [bootDone, setBootDone] = useState(false);
  const [onboardingMode, setOnboardingMode] = useState<'manual' | 'guest' | null>(null);
  const [tutorialActive, setTutorialActive] = useState(false);
  const tutorialActiveRef = useRef(tutorialActive);
  tutorialActiveRef.current = tutorialActive;
  const [linkingProvider, setLinkingProvider] = useState<OAuthProvider | null>(null);
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [inbox, setInbox] = useState<InboxStateResponse | null>(null);
  const [mailLoading, setMailLoading] = useState(false);
  const [socialState, setSocialState] = useState<SocialStateResponse | null>(null);
  const [socialLoading, setSocialLoading] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [selfBan, setSelfBan] = useState<PlayerBanInfo>({ banned: false, reason: '' });
  const switchedAccountRef = useRef(false);
  const creatingAccountLockRef = useRef(false);
  const activeMatchTokenRef = useRef<string | undefined>(undefined);
  const storeToastTimerRef = useRef<number | null>(null);
  const [storeToast, setStoreToast] = useState<string | null>(null);
  const [entranceState, setEntranceState] = useState<EntrancePlaybackState | null>(null);
  const initializedAlliesForPlayerRef = useRef<string>('');
  const prevAllyIdsRef = useRef<Set<string>>(new Set());
  const lastPartyIdRef = useRef<string | null>(null);
  const bootDoneRef = useRef(bootDone);
  bootDoneRef.current = bootDone;
  const selfBannedRef = useRef(selfBan.banned);
  selfBannedRef.current = selfBan.banned;
  const inLobbyNowRef = useRef(true);
  const [winSize, setWinSize] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
  }));
  const [matchResult, setMatchResult] = useState<{
    victory: boolean;
    placement: number;
    kills: number;
    assists: number;
    damageDealt: number;
    headshots: number;
    survivalTimeSec: number;
    mode: GameMode;
    brTeamSize?: BrTeamSize;
    rankDelta: number;
    starsDelta: number;
    goldEarned: number;
    xpEarned?: number;
    antiCheatBlocked?: boolean;
    antiCheatReason?: string | null;
    resultsTable?: MatchResultPlayerRow[];
  } | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;

  const triggerStoreToast = useCallback((msg: string) => {
    setStoreToast(msg);
    if (storeToastTimerRef.current !== null) {
      window.clearTimeout(storeToastTimerRef.current);
    }
    storeToastTimerRef.current = window.setTimeout(() => {
      setStoreToast(null);
      storeToastTimerRef.current = null;
    }, 3400);
  }, []);
  const savedAccountsRef = useRef(savedAccounts);
  savedAccountsRef.current = savedAccounts;

  useEffect(() => {
    const onWinResize = () => {
      setWinSize({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', onWinResize);
    window.addEventListener('orientationchange', onWinResize);
    return () => {
      window.removeEventListener('resize', onWinResize);
      window.removeEventListener('orientationchange', onWinResize);
    };
  }, []);

  // Persist profile & settings locally (only once an account ID has been assigned)
  useEffect(() => {
    if (!profile.playerId) return;
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
      saveProfileIntegrityTag(profile);
      setSavedAccounts((prev) => {
        const next = { ...prev, [profile.playerId]: profile };
        try {
          localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(next));
        } catch {
          // ignore quota errors
        }
        return next;
      });
    } catch {
      // ignore quota errors
    }
  }, [profile]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore quota errors
    }
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  const applyProfileToEngine = useCallback((nextProfile: PlayerProfile) => {
    engineRef.current?.setLobbyLoadout(nextProfile.selectedCharacter, nextProfile.favoriteWeapon);
    engineRef.current?.setPlayerLoadout(nextProfile.loadout);
    engineRef.current?.setEquippedCosmetics(nextProfile.equippedCosmetics || {});
    engineRef.current?.setEquippedWeaponSkins(nextProfile.equippedWeaponSkins || {});
    if (nextProfile.skillLoadout) {
      engineRef.current?.setSkillLoadout(nextProfile.skillLoadout);
    }
    engineRef.current?.setLobbyFocus(
      'lobby',
      Boolean(nextProfile.hasAngelWings || nextProfile.equippedCosmetics?.wings)
    );
  }, []);

  const applyNativeLandscape = useCallback(async () => {
    try {
      const orientationApi = (
        screen as unknown as {
          orientation?: { lock?: (o: string) => Promise<void> };
        }
      ).orientation;
      if (!orientationApi) return;

      if (window.innerHeight > window.innerWidth && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.().catch(() => {});
      }

      await orientationApi.lock?.('landscape');
    } catch {
      // Fallback CSS 90deg rotation handles locked iframes and portrait mobile browsers
    }
  }, []);

  useEffect(() => {
    void applyNativeLandscape();
  }, [applyNativeLandscape]);

  const applyOwnerCommands = useCallback((playerId: string, commands: OwnerGrantCommand[]) => {
    const lastApplied = getStoredOwnerAckSeq(playerId);
    const pending = commands.filter((c) => c.seq > lastApplied).sort((a, b) => a.seq - b.seq);
    if (pending.length === 0) return;

    const maxSeq = pending[pending.length - 1].seq;
    setStoredOwnerAckSeq(playerId, maxSeq);

    setProfile((prev) => {
      if (prev.playerId !== playerId) return prev;
      let nextDiamonds = prev.diamonds;
      let nextGold = prev.gold;
      let nextEvoTokens = prev.evoTokens ?? 80;
      let nextChristmasCrates = prev.christmasCrates ?? 1;
      let nextLuckTickets = prev.luckTickets ?? 2;
      let nextRankPoints = prev.rankPoints;
      let nextClashStars = prev.clashStars;
      let nextLevel = prev.level;
      let nextWings = Boolean(prev.hasAngelWings);

      const ownedSkins = new Set<string>(prev.ownedWeaponSkinIds ?? []);
      const equippedSkins = { ...(prev.equippedWeaponSkins || {}) };
      const ownedCosmetics = new Set<string>(prev.ownedCosmeticIds ?? []);
      const equippedCosmetics = { ...(prev.equippedCosmetics || {}) };
      const ownedEmotes = new Set<EmoteId>(prev.ownedEmoteIds ?? ['booyah', 'saludo']);
      let equippedEmotes = [...(prev.equippedEmotes ?? ['booyah', 'saludo'])];
      let nextInv = [...(prev.inventoryItems ?? [])];

      for (const cmd of pending) {
        if (cmd.kind === 'diamonds_delta') {
          nextDiamonds = Math.max(0, nextDiamonds + cmd.amount);
        } else if (cmd.kind === 'gold_delta') {
          nextGold = Math.max(0, nextGold + cmd.amount);
        } else if (cmd.kind === 'evo_tokens_delta') {
          nextEvoTokens = Math.max(0, nextEvoTokens + cmd.amount);
        } else if (cmd.kind === 'christmas_crates_delta') {
          nextChristmasCrates = Math.max(0, nextChristmasCrates + cmd.amount);
        } else if (cmd.kind === 'luck_tickets_delta') {
          nextLuckTickets = Math.max(0, nextLuckTickets + cmd.amount);
        } else if (cmd.kind === 'set_rank') {
          if (typeof cmd.rankPoints === 'number') nextRankPoints = cmd.rankPoints;
          if (typeof cmd.clashStars === 'number') nextClashStars = cmd.clashStars;
          if (typeof cmd.level === 'number') nextLevel = cmd.level;
        } else if (cmd.kind === 'grant_skin') {
          const skin = WEAPON_SKINS.find((s) => s.id === cmd.weaponSkinId);
          if (skin) {
            ownedSkins.add(skin.id);
            const recId = `owner_${skin.id}`;
            if (!nextInv.some((it) => it.weaponSkinId === skin.id)) {
              nextInv.unshift({
                id: recId,
                name: skin.name,
                category: 'Skin Arma',
                source: 'mail',
                rarity: skin.rarity,
                weaponId: skin.weaponId,
                weaponSkinId: skin.id,
              });
            }
          }
        } else if (cmd.kind === 'revoke_skin') {
          ownedSkins.delete(cmd.weaponSkinId);
          for (const [wId, sId] of Object.entries(equippedSkins)) {
            if (sId === cmd.weaponSkinId) {
              equippedSkins[wId as WeaponId] = null;
            }
          }
          nextInv = nextInv.filter((it) => it.weaponSkinId !== cmd.weaponSkinId);
        } else if (cmd.kind === 'grant_cosmetic') {
          const item = COSMETIC_ITEMS.find((c) => c.id === cmd.cosmeticId);
          if (item) {
            ownedCosmetics.add(item.id);
            if (item.slot === 'wings') nextWings = true;
            if (!nextInv.some((it) => it.cosmeticId === item.id)) {
              nextInv.unshift({
                id: `owner_${item.id}`,
                name: item.name,
                category: item.slot.toUpperCase(),
                source: 'mail',
                rarity: item.rarity,
                cosmeticId: item.id,
              });
            }
          }
        } else if (cmd.kind === 'revoke_cosmetic') {
          ownedCosmetics.delete(cmd.cosmeticId);
          for (const [slotKey, cId] of Object.entries(equippedCosmetics)) {
            if (cId === cmd.cosmeticId) {
              (equippedCosmetics as Record<string, string | null>)[slotKey] = null;
              if (slotKey === 'wings') nextWings = false;
            }
          }
          nextInv = nextInv.filter((it) => it.cosmeticId !== cmd.cosmeticId);
        } else if (cmd.kind === 'grant_emote') {
          const em = EMOTE_DEFS.find((e) => e.id === cmd.emoteId);
          if (em) {
            ownedEmotes.add(em.id);
            if (!equippedEmotes.includes(em.id)) equippedEmotes.push(em.id);
            if (!nextInv.some((it) => it.id === `owner_emote_${em.id}` || it.name === em.name)) {
              nextInv.unshift({
                id: `owner_emote_${em.id}`,
                name: em.name,
                category: 'Emote',
                source: 'mail',
                rarity: 'legendary',
              });
            }
          }
        } else if (cmd.kind === 'revoke_emote') {
          ownedEmotes.delete(cmd.emoteId);
          equippedEmotes = equippedEmotes.filter((e) => e !== cmd.emoteId);
          const em = EMOTE_DEFS.find((e) => e.id === cmd.emoteId);
          if (em) {
            nextInv = nextInv.filter(
              (it) => it.id !== `owner_emote_${em.id}` && it.name !== em.name
            );
          }
        }
      }

      engineRef.current?.setEquippedWeaponSkins(equippedSkins);
      engineRef.current?.setEquippedCosmetics(equippedCosmetics);

      return {
        ...prev,
        diamonds: nextDiamonds,
        gold: nextGold,
        evoTokens: nextEvoTokens,
        christmasCrates: nextChristmasCrates,
        luckTickets: nextLuckTickets,
        rankPoints: nextRankPoints,
        clashStars: nextClashStars,
        level: nextLevel,
        hasAngelWings: nextWings,
        ownedWeaponSkinIds: Array.from(ownedSkins),
        equippedWeaponSkins: equippedSkins,
        ownedCosmeticIds: Array.from(ownedCosmetics),
        equippedCosmetics,
        ownedEmoteIds: Array.from(ownedEmotes),
        equippedEmotes,
        inventoryItems: nextInv,
      };
    });

    void ackOwnerCommandsOnServer(playerId, maxSeq);
    soundEngine.playPickup();
  }, []);

  const syncOwnerState = useCallback(async () => {
    const current = profileRef.current;
    if (!current.playerId) {
      setIsOwner(false);
      setSelfBan({ banned: false, reason: '' });
      return;
    }
    const ackedSeq = getStoredOwnerAckSeq(current.playerId);
    const res = await syncOwnerPlayerState(current, ackedSeq);
    if (!res) return;

    setIsOwner(Boolean(res.isOwner));
    setSelfBan(res.selfBan);

    if (res.selfBan.banned) {
      engineRef.current?.enterLobby();
    }

    setProfile((prev) => {
      if (prev.playerId !== current.playerId) return prev;
      const b = prev.badges;
      if (
        b &&
        b.verified === res.selfBadges.verified &&
        b.moderator === res.selfBadges.moderator &&
        b.owner === res.selfBadges.owner
      ) {
        return prev;
      }
      return {
        ...prev,
        badges: res.selfBadges,
      };
    });

    if (res.pendingCommands.length > 0) {
      applyOwnerCommands(current.playerId, res.pendingCommands);
    }
  }, [applyOwnerCommands]);

  const refreshMailInbox = useCallback(async () => {
    const pid = profileRef.current.playerId;
    if (!pid) return;
    setMailLoading(true);
    try {
      const data = await fetchMailInbox(pid);
      if (data) setInbox(data);
    } finally {
      setMailLoading(false);
    }
  }, []);

  const refreshSocialState = useCallback(async () => {
    const pid = profileRef.current.playerId;
    if (!pid) {
      setSocialState(null);
      return;
    }
    setSocialLoading(true);
    try {
      const data = await fetchSocialState(pid);
      if (data && profileRef.current.playerId === pid) {
        setSocialState(data);
      }
    } finally {
      setSocialLoading(false);
    }
  }, []);

  const socialStateRef = useRef<SocialStateResponse | null>(null);
  socialStateRef.current = socialState;
  const lastJoinedPartyMatchIdRef = useRef<string>('');
  const isInLobbyNow = !hud || hud.phase === 'lobby';

  useEffect(() => {
    if (!profile.playerId) {
      setSocialState(null);
      return;
    }
    void refreshMailInbox();
    void refreshSocialState();
    void syncOwnerState();
    const timer = window.setInterval(() => {
      void syncOwnerState();
      void refreshSocialState();
    }, 10000);
    return () => window.clearInterval(timer);
  }, [profile.playerId, bootDone, refreshMailInbox, refreshSocialState, syncOwnerState]);

  // Poll social & party state more frequently in the lobby so invited friends and match starts sync promptly
  useEffect(() => {
    if (!profile.playerId || !bootDone || !isInLobbyNow) return;
    const fastTimer = window.setInterval(() => {
      void refreshSocialState();
    }, 3500);
    return () => window.clearInterval(fastTimer);
  }, [profile.playerId, bootDone, isInLobbyNow, refreshSocialState]);

  const publicProfileSyncKey = profile.playerId
    ? JSON.stringify([
        profile.playerId,
        profile.nickname,
        profile.signature ?? '',
        profile.avatarId ?? '',
        profile.selectedCharacter,
        profile.favoriteWeapon,
        profile.level,
        profile.xp,
        profile.rankPoints,
        profile.clashStars ?? 0,
        profile.booyahs,
        profile.matches,
        profile.totalKills,
        profile.loadout.primary ?? '',
        profile.loadout.secondary ?? '',
        profile.equippedWeaponSkins ?? {},
        profile.equippedCosmetics ?? {},
        profile.equippedEmotes ?? [],
        profile.skillLoadout ?? {},
      ])
    : '';
  const lastPublicSyncKeyRef = useRef('');

  useEffect(() => {
    if (!publicProfileSyncKey) return;
    if (!lastPublicSyncKeyRef.current) {
      lastPublicSyncKeyRef.current = publicProfileSyncKey;
      return;
    }
    if (lastPublicSyncKeyRef.current === publicProfileSyncKey) return;
    lastPublicSyncKeyRef.current = publicProfileSyncKey;
    const timer = window.setTimeout(() => {
      void syncOwnerState();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [publicProfileSyncKey, syncOwnerState]);

  useEffect(() => {
    let active = true;
    void fetchAuthStatus().then((status) => {
      if (!active || !status) return;
      const hasLinkedOAuth = Boolean(status.linked.google || status.linked.facebook);
      if (hasLinkedOAuth && !switchedAccountRef.current && profileRef.current.playerId) {
        markAccountActive();
        setHasSavedAccount(true);
      }
      setProfile((prev) => ({
        ...prev,
        linkedAccounts: status.linked,
      }));
      void refreshMailInbox();
      void refreshSocialState();
      void syncOwnerState();
    });
    return () => {
      active = false;
    };
  }, [refreshMailInbox, refreshSocialState, syncOwnerState]);

  const needsExistingOnboarding = Boolean(
    bootDone && !selfBan.banned && profile.playerId && profile.onboardingCompleted === false
  );
  const showOnboarding = onboardingMode !== null || needsExistingOnboarding;

  const startTutorialSession = useCallback(
    (nextProfile: PlayerProfile) => {
      setMatchResult(null);
      setShowSettings(false);
      setShowHudEditor(false);
      setSelectedMode('br_bermuda');
      setTutorialActive(true);
      activeMatchTokenRef.current = undefined;
      void applyNativeLandscape();
      engineRef.current?.setEquippedWeaponSkins(nextProfile.equippedWeaponSkins || {});
      engineRef.current?.setPlayerLoadout(nextProfile.loadout);
      engineRef.current?.startMatch('training', 'solo', []);
    },
    [applyNativeLandscape]
  );

  const handleStartNewAccountOnboarding = useCallback((mode: 'manual' | 'guest') => {
    setLinkError(null);
    setOnboardingMode(mode);
  }, []);

  const handleCancelOnboarding = useCallback(() => {
    if (creatingAccountLockRef.current) return;
    setLinkError(null);
    setOnboardingMode(null);
    setIntroStartStage('entry');
  }, []);

  const handleCompleteOnboarding = useCallback(
    async ({
      nickname,
      experienceLevel,
    }: {
      nickname: string;
      experienceLevel: PlayerExperienceLevel;
    }) => {
      const cleanName = nickname.trim().slice(0, 18);
      if (cleanName.length < 3) {
        setLinkError('Escribe al menos 3 caracteres para tu nombre.');
        return;
      }

      const isCompletingExisting =
        onboardingMode === null &&
        Boolean(profileRef.current.playerId) &&
        profileRef.current.onboardingCompleted === false;

      if (isCompletingExisting) {
        const updated: PlayerProfile = {
          ...profileRef.current,
          nickname: cleanName,
          experienceLevel,
          onboardingCompleted: true,
          tutorialCompleted: experienceLevel !== 'novice',
        };
        persistProfileNow(updated);
        profileRef.current = updated;
        switchedAccountRef.current = false;
        markAccountActive();
        setHasSavedAccount(true);
        setSavedAccounts((prev) => ({ ...prev, [updated.playerId]: updated }));
        setProfile(updated);
        applyProfileToEngine(updated);
        setLinkError(null);
        setOnboardingMode(null);
        void updateAccountOnboardingOnServer({
          playerId: updated.playerId,
          nickname: cleanName,
          experienceLevel,
        });
        if (experienceLevel === 'novice') {
          startTutorialSession(updated);
        } else {
          setTutorialActive(false);
          triggerStoreToast(`¡Bienvenido, ${cleanName}!`);
        }
        return;
      }

      if (creatingAccountLockRef.current) return;
      creatingAccountLockRef.current = true;
      setCreatingAccount(true);
      setLinkError(null);
      try {
        const registered = await registerNewAccountOnServer({
          nickname: cleanName,
          experienceLevel,
          forceNew: true,
        });
        const fresh = createFreshProfile(registered.playerId, registered.nickname, undefined, {
          experienceLevel,
          onboardingCompleted: true,
          tutorialCompleted: experienceLevel !== 'novice',
        });
        persistProfileNow(fresh);
        profileRef.current = fresh;
        switchedAccountRef.current = false;
        markAccountActive();
        setHasSavedAccount(true);
        setSavedAccounts((prev) => ({ ...prev, [fresh.playerId]: fresh }));
        setProfile(fresh);
        applyProfileToEngine(fresh);
        setOnboardingMode(null);
        setBootDone(true);
        if (experienceLevel === 'novice') {
          startTutorialSession(fresh);
        } else {
          setTutorialActive(false);
          triggerStoreToast(`Cuenta creada · Tu ID único es ${registered.playerId}`);
        }
      } catch (err) {
        setLinkError(
          err instanceof Error ? err.message : 'No se pudo crear la cuenta nueva'
        );
      } finally {
        creatingAccountLockRef.current = false;
        setCreatingAccount(false);
      }
    },
    [applyProfileToEngine, onboardingMode, startTutorialSession, triggerStoreToast]
  );

  const handleSelectSavedAccount = useCallback(
    (targetPlayerId: string) => {
      const target = savedAccountsRef.current[targetPlayerId];
      if (!target) return;
      switchedAccountRef.current = false;
      markAccountActive();
      setTutorialActive(false);
      setOnboardingMode(null);
      setHasSavedAccount(true);
      profileRef.current = target;
      setProfile(target);
      applyProfileToEngine(target);
      setBootDone(true);
    },
    [applyProfileToEngine]
  );

  const handleCompleteEntry = useCallback(() => {
    if (!profileRef.current.playerId) {
      handleStartNewAccountOnboarding('guest');
      return;
    }
    switchedAccountRef.current = false;
    markAccountActive();
    setHasSavedAccount(true);
    setBootDone(true);
  }, [handleStartNewAccountOnboarding]);

  const handleGuestEntry = useCallback(() => {
    if (!profileRef.current.playerId || switchedAccountRef.current) {
      handleStartNewAccountOnboarding('guest');
      return;
    }
    handleCompleteEntry();
  }, [handleCompleteEntry, handleStartNewAccountOnboarding]);

  const handleCancelEmote = useCallback(() => {
    engineRef.current?.cancelEmote();
  }, []);

  const handleOpenSettings = useCallback(() => {
    engineRef.current?.cancelEntrance();
    engineRef.current?.cancelEmote();
    setShowSettings(true);
  }, []);

  const handleSwitchAccount = useCallback(() => {
    engineRef.current?.cancelEntrance();
    engineRef.current?.cancelEmote();
    switchedAccountRef.current = true;
    try {
      localStorage.removeItem(ACCOUNT_SESSION_KEY);
    } catch {
      // ignore storage errors
    }
    lastJoinedPartyMatchIdRef.current = '';
    initializedAlliesForPlayerRef.current = '';
    prevAllyIdsRef.current = new Set();
    lastPartyIdRef.current = null;
    setTutorialActive(false);
    setOnboardingMode(null);
    setSocialState(null);
    setHasSavedAccount(false);
    setIntroStartStage('entry');
    setBootDone(false);
  }, []);

  const handleLinkProvider = useCallback(
    (provider: OAuthProvider, enterAfter = false) => {
      setLinkError(null);
      setLinkingProvider(provider);
      void launchOAuthPopup(provider, {
        onSuccess: async (linked) => {
          const linkedAccount = linked[provider];
          const needsAccountCreation =
            enterAfter && (!profileRef.current.playerId || switchedAccountRef.current);

          if (needsAccountCreation) {
            if (creatingAccountLockRef.current) return;
            creatingAccountLockRef.current = true;
            setCreatingAccount(true);
            try {
              const registered = await registerNewAccountOnServer({
                nickname: linkedAccount?.name,
                provider,
              });
              const existingLocal = savedAccountsRef.current[registered.playerId];
              const nextProfile = existingLocal
                ? {
                    ...existingLocal,
                    linkedAccounts: linked,
                    ...(registered.experienceLevel && !existingLocal.experienceLevel
                      ? { experienceLevel: registered.experienceLevel }
                      : {}),
                  }
                : createFreshProfile(
                    registered.playerId,
                    registered.nickname,
                    linked,
                    registered.isNew
                      ? { onboardingCompleted: false, tutorialCompleted: false }
                      : {
                          experienceLevel: registered.experienceLevel,
                          onboardingCompleted: true,
                          tutorialCompleted: true,
                        }
                  );
              persistProfileNow(nextProfile);
              profileRef.current = nextProfile;
              switchedAccountRef.current = false;
              markAccountActive();
              setHasSavedAccount(true);
              setSavedAccounts((prev) => ({ ...prev, [nextProfile.playerId]: nextProfile }));
              setProfile(nextProfile);
              applyProfileToEngine(nextProfile);
              setLinkError(null);
              setBootDone(true);
              if (registered.isNew) {
                triggerStoreToast(`Cuenta creada · Tu ID único es ${registered.playerId}`);
              }
            } catch (err) {
              setLinkError(
                err instanceof Error ? err.message : 'No se pudo asignar ID de jugador'
              );
            } finally {
              creatingAccountLockRef.current = false;
              setCreatingAccount(false);
            }
            return;
          }

          switchedAccountRef.current = false;
          markAccountActive();
          setHasSavedAccount(true);
          setProfile((prev) => {
            const shouldAdoptName =
              linkedAccount?.name && (!prev.nickname || prev.nickname === 'Sobreviviente');
            return {
              ...prev,
              nickname: shouldAdoptName ? linkedAccount.name.slice(0, 18) : prev.nickname,
              linkedAccounts: linked,
            };
          });
          setLinkError(null);
          if (enterAfter) {
            setBootDone(true);
          }
        },
        onError: (msg) => {
          setLinkError(msg);
        },
        onSettled: () => {
          setLinkingProvider(null);
        },
      });
    },
    [applyProfileToEngine, triggerStoreToast]
  );

  const handleEnterLinkedProvider = useCallback(
    async (provider: OAuthProvider) => {
      const linked = profileRef.current.linkedAccounts;
      const linkedAccount = linked?.[provider];
      if (!linkedAccount) {
        handleLinkProvider(provider, true);
        return;
      }

      if (profileRef.current.playerId && !switchedAccountRef.current) {
        handleCompleteEntry();
        return;
      }

      if (creatingAccountLockRef.current) return;
      creatingAccountLockRef.current = true;
      setCreatingAccount(true);
      setLinkError(null);
      try {
        const registered = await registerNewAccountOnServer({
          nickname: linkedAccount.name,
          provider,
        });
        const existingLocal = savedAccountsRef.current[registered.playerId];
        const nextProfile = existingLocal
          ? {
              ...existingLocal,
              linkedAccounts: linked,
              ...(registered.experienceLevel && !existingLocal.experienceLevel
                ? { experienceLevel: registered.experienceLevel }
                : {}),
            }
          : createFreshProfile(
              registered.playerId,
              registered.nickname,
              linked,
              registered.isNew
                ? { onboardingCompleted: false, tutorialCompleted: false }
                : {
                    experienceLevel: registered.experienceLevel,
                    onboardingCompleted: true,
                    tutorialCompleted: true,
                  }
            );
        persistProfileNow(nextProfile);
        profileRef.current = nextProfile;
        switchedAccountRef.current = false;
        markAccountActive();
        setHasSavedAccount(true);
        setSavedAccounts((prev) => ({ ...prev, [nextProfile.playerId]: nextProfile }));
        setProfile(nextProfile);
        applyProfileToEngine(nextProfile);
        setBootDone(true);
        if (registered.isNew) {
          triggerStoreToast(`Cuenta creada · Tu ID único es ${registered.playerId}`);
        }
      } catch (err) {
        setLinkError(err instanceof Error ? err.message : 'No se pudo asignar ID de jugador');
      } finally {
        creatingAccountLockRef.current = false;
        setCreatingAccount(false);
      }
    },
    [applyProfileToEngine, handleCompleteEntry, handleLinkProvider, triggerStoreToast]
  );

  const handleUnlinkProvider = useCallback((provider: OAuthProvider) => {
    setLinkError(null);
    void unlinkProviderAccount(provider)
      .then((linked) => {
        setProfile((prev) => ({
          ...prev,
          linkedAccounts: linked ?? prev.linkedAccounts,
        }));
      })
      .catch((err) => {
        setLinkError(err instanceof Error ? err.message : 'No se pudo desvincular la cuenta');
      });
  }, []);

  const handleUpdateAvatar = useCallback((avatarId: CharacterId | 'google' | 'facebook') => {
    setProfile((prev) => ({ ...prev, avatarId }));
  }, []);

  const handleUpdateSignature = useCallback((signature: string) => {
    const clean = signature.trim().slice(0, 48);
    setProfile((prev) => ({ ...prev, signature: clean || 'Rumbo a Gran Maestro en Bermuda' }));
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings({
      ...DEFAULT_SETTINGS,
      ...next,
      orientationMode: 'horizontal',
      hudLayout: {
        ...DEFAULT_HUD_LAYOUT,
        ...(next.hudLayout || {}),
      },
      keybinds: {
        ...DEFAULT_KEYBINDS,
        ...(next.keybinds || {}),
      },
    });
  }, []);

  const isPortraitWindow = winSize.h > winSize.w;
  const isLandscapeLayout = true;
  const rotated90 = isPortraitWindow;

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      engineRef.current?.resize();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [rotated90, winSize.w, winSize.h]);

  const handleMatchEnd = useCallback(
    (res: {
      victory: boolean;
      placement: number;
      kills: number;
      assists: number;
      damageDealt: number;
      headshots: number;
      survivalTimeSec: number;
      mode: GameMode;
      brTeamSize?: BrTeamSize;
      rankDelta: number;
      starsDelta: number;
      antiCheatBlocked?: boolean;
      antiCheatReason?: string | null;
      violationCount?: number;
      resultsTable?: MatchResultPlayerRow[];
    }) => {
      const blocked = Boolean(res.antiCheatBlocked);

      const rankDelta = blocked ? 0 : res.rankDelta;
      const appliedStarsDelta = blocked
        ? 0
        : res.mode === 'clash_squad'
          ? Math.max(0, res.starsDelta)
          : 0;
      const goldEarned = blocked
        ? 0
        : res.mode === 'training'
          ? 15
          : (res.victory ? 180 : 45) + res.kills * 20;
      const diamondsEarned = blocked
        ? 0
        : res.mode === 'training'
          ? 2
          : res.victory
            ? 25
            : 5;

      const xpGain = blocked ? 0 : 120 + res.kills * 25;
      const booyahGain = !blocked && res.victory && res.mode !== 'training' ? 1 : 0;
      const matchCountGain = !blocked && res.mode !== 'training' ? 1 : 0;
      const killsGain = blocked ? 0 : res.kills;

      setProfile((prev) => {
        let nextXp = prev.xp + xpGain;
        let nextLevel = prev.level;
        while (nextXp >= 1000) {
          nextLevel += 1;
          nextXp -= 1000;
        }

        return {
          ...prev,
          matches: prev.matches + matchCountGain,
          booyahs: prev.booyahs + booyahGain,
          totalKills: prev.totalKills + killsGain,
          rankPoints: Math.max(0, prev.rankPoints + rankDelta),
          clashStars: Math.max(0, (prev.clashStars ?? 0) + appliedStarsDelta),
          gold: prev.gold + goldEarned,
          diamonds: prev.diamonds + diamondsEarned,
          xp: nextXp,
          level: nextLevel,
        };
      });

      setMatchResult({
        ...res,
        victory: blocked ? false : res.victory,
        rankDelta,
        starsDelta: appliedStarsDelta,
        goldEarned,
        xpEarned: xpGain,
        antiCheatBlocked: blocked,
        antiCheatReason: res.antiCheatReason ?? null,
      });

      const token = activeMatchTokenRef.current;
      activeMatchTokenRef.current = undefined;
      void verifyMatchOnServer({
        matchToken: token,
        playerId: profileRef.current.playerId || 'guest',
        mode: res.mode,
        victory: res.victory,
        kills: res.kills,
        assists: res.assists,
        damageDealt: res.damageDealt,
        headshots: res.headshots,
        survivalTimeSec: res.survivalTimeSec,
        rankDelta,
        starsDelta: appliedStarsDelta,
        antiCheatBlocked: blocked,
        antiCheatReason: res.antiCheatReason ?? null,
        violationCount: res.violationCount ?? 0,
      }).then((serverVerdict) => {
        if (!serverVerdict) return;
        if (serverVerdict.blocked && !blocked) {
          // Server rejected manipulated stats — revert match rewards and display block screen
          setProfile((prev) => ({
            ...prev,
            matches: Math.max(0, prev.matches - matchCountGain),
            booyahs: Math.max(0, prev.booyahs - booyahGain),
            totalKills: Math.max(0, prev.totalKills - killsGain),
            rankPoints: Math.max(0, prev.rankPoints - rankDelta),
            clashStars: Math.max(0, (prev.clashStars ?? 0) - appliedStarsDelta),
            gold: Math.max(0, prev.gold - goldEarned),
            diamonds: Math.max(0, prev.diamonds - diamondsEarned),
          }));
          setMatchResult((curr) =>
            curr
              ? {
                  ...curr,
                  victory: false,
                  rankDelta: 0,
                  starsDelta: 0,
                  goldEarned: 0,
                  xpEarned: 0,
                  antiCheatBlocked: true,
                  antiCheatReason: serverVerdict.reason || 'Validación Anti-Trampas rechazada',
                }
              : curr
          );
        }
      });
    },
    []
  );

  // Mount Three.js engine once
  useEffect(() => {
    if (!mountRef.current) return;

    const engine = new BattleRoyaleEngine(
      mountRef.current,
      profile.selectedCharacter,
      profile.favoriteWeapon,
      profile.loadout,
      settings,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onFloatingDamage: (dmg) => {
          setFloatingDamages((prev) => [...prev.slice(-8), dmg]);
          window.setTimeout(() => {
            setFloatingDamages((prev) => prev.filter((item) => item.id !== dmg.id));
          }, 680);
        },
        onMatchEnd: handleMatchEnd,
        onEntranceStateChange: (state) => setEntranceState(state),
      },
      profile.equippedCosmetics || {},
      profile.equippedWeaponSkins || {}
    );
    engine.setLobbyFocus('lobby', Boolean(profile.hasAngelWings || profile.equippedCosmetics?.wings));
    engine.setLobbyTeamPreview(brTeamSize, selectedMode === 'br_bermuda', []);
    engine.setEvoLevels(profile.evoLevels ?? {});
    engine.setSelectedMap(profile.selectedMap ?? 'bermuda');
    if (profile.skillLoadout) {
      engine.setSkillLoadout(profile.skillLoadout);
    }
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const joinedBrAllies = useMemo<SquadAllyConfig[]>(() => {
    const members = socialState?.party?.members;
    if (!members || members.length <= 1 || !profile.playerId) return [];
    return members
      .filter((m) => m.playerId !== profile.playerId)
      .map((m) => ({
        playerId: m.playerId,
        nickname: m.nickname,
        selectedCharacter: m.selectedCharacter,
        favoriteWeapon: m.favoriteWeapon,
        equippedCosmetics: m.equippedCosmetics,
        equippedWeaponSkins: m.equippedWeaponSkins,
      }));
  }, [socialState?.party, profile.playerId]);

  useEffect(() => {
    try {
      localStorage.setItem(BR_TEAM_SIZE_KEY, brTeamSize);
    } catch {
      // ignore
    }
    engineRef.current?.setLobbyTeamPreview(
      brTeamSize,
      selectedMode === 'br_bermuda',
      joinedBrAllies
    );
  }, [brTeamSize, selectedMode, joinedBrAllies]);

  inLobbyNowRef.current = isInLobbyNow;

  const maybePlayOwnEntrance = useCallback(() => {
    if (!bootDoneRef.current || selfBannedRef.current || !inLobbyNowRef.current) return;
    if (profileRef.current.equippedCosmetics?.entrance === GLACIAL_ENTRANCE_ID) {
      engineRef.current?.playEntrance(GLACIAL_ENTRANCE_ID, {
        actorName: profileRef.current.nickname,
      });
    }
  }, []);

  const handlePreviewEntrance = useCallback((id: EntranceId) => {
    engineRef.current?.playEntrance(id, {
      actorName: profileRef.current.nickname,
    });
  }, []);

  const handleCancelEntrance = useCallback(() => {
    engineRef.current?.cancelEntrance();
  }, []);

  // Play a friend's equipped entrance when they newly join our current BR squad
  useEffect(() => {
    const pid = profile.playerId;
    if (!pid || !socialState) return;
    const party = socialState.party ?? null;
    const nextPartyId = party?.id ?? null;
    const currentIds = new Set(joinedBrAllies.map((a) => a.playerId));

    if (initializedAlliesForPlayerRef.current !== pid) {
      initializedAlliesForPlayerRef.current = pid;
      prevAllyIdsRef.current = currentIds;
      lastPartyIdRef.current = nextPartyId;
      return;
    }

    const prevPartyId = lastPartyIdRef.current;
    const prevIds = prevAllyIdsRef.current;
    prevAllyIdsRef.current = currentIds;
    lastPartyIdRef.current = nextPartyId;

    if (!party || currentIds.size === 0) return;
    // Skip replaying existing host/members when we ourselves just switched into someone else's party
    const joinedSomeoneElsesParty = nextPartyId !== prevPartyId && party.leaderId !== pid;
    if (joinedSomeoneElsesParty) return;
    if (!bootDone || selfBan.banned || !isInLobbyNow || selectedMode !== 'br_bermuda') return;

    const entrant = joinedBrAllies.find(
      (ally) =>
        !prevIds.has(ally.playerId) &&
        ally.equippedCosmetics?.entrance === GLACIAL_ENTRANCE_ID
    );
    if (entrant) {
      engineRef.current?.playEntrance(GLACIAL_ENTRANCE_ID, {
        actorName: entrant.nickname,
        ally: entrant,
      });
    }
  }, [
    profile.playerId,
    socialState,
    joinedBrAllies,
    bootDone,
    selfBan.banned,
    isInLobbyNow,
    selectedMode,
  ]);

  const handleSelectCharacter = (id: CharacterId) => {
    setProfile((prev) => ({ ...prev, selectedCharacter: id }));
    engineRef.current?.setLobbyLoadout(id, profile.favoriteWeapon);
  };

  const handleSelectMap = useCallback(
    (mapId: MapId) => {
      if (!(mapId in MAP_DEFS)) return;
      setProfile((prev) => ({ ...prev, selectedMap: mapId }));
      engineRef.current?.setSelectedMap(mapId);
      triggerStoreToast(`Mapa seleccionado: ${MAP_DEFS[mapId].name}`);
    },
    [triggerStoreToast]
  );

  const handleUpgradeEvoWeapon = useCallback(
    (skinId: EvoSkinId) => {
      const current = profileRef.current;
      const owned = current.ownedWeaponSkinIds ?? [];
      if (!owned.includes(skinId)) {
        triggerStoreToast('Primero obtén esta arma evolutiva');
        return;
      }
      const curLv = getEvoLevelForSkin(skinId, current.evoLevels);
      if (curLv >= 7) {
        triggerStoreToast('¡Esta arma ya está en Nivel 7 máximo!');
        return;
      }
      const nextLv = curLv + 1;
      const cost = EVO_UPGRADE_TOKEN_COSTS[nextLv] ?? 220;
      const tokens = current.evoTokens ?? 0;
      if (tokens < cost) {
        triggerStoreToast(`Necesitas ${cost} Tokens Evolutivos (tienes ${tokens})`);
        return;
      }
      setProfile((prev) => {
        const nextLevels = { ...(prev.evoLevels || {}), [skinId]: nextLv };
        engineRef.current?.setEvoLevels(nextLevels);
        const linkedEmote = nextLv >= 7 ? getEvoEmoteForSkin(skinId) : null;
        const prevOwnedEmotes = prev.ownedEmoteIds ?? ['booyah', 'saludo'];
        const prevEquippedEmotes = prev.equippedEmotes ?? ['booyah', 'saludo'];
        const nextOwnedEmotes =
          linkedEmote && !prevOwnedEmotes.includes(linkedEmote)
            ? [...prevOwnedEmotes, linkedEmote]
            : prevOwnedEmotes;
        const nextEquippedEmotes =
          linkedEmote && !prevEquippedEmotes.includes(linkedEmote)
            ? [...prevEquippedEmotes, linkedEmote]
            : prevEquippedEmotes;
        return {
          ...prev,
          evoTokens: Math.max(0, (prev.evoTokens ?? 0) - cost),
          evoLevels: nextLevels,
          ownedEmoteIds: nextOwnedEmotes,
          equippedEmotes: nextEquippedEmotes,
        };
      });
      soundEngine.playPickup();
      triggerStoreToast(
        nextLv >= 7
          ? '¡Nivel 7 MAX desbloqueado! Emote exclusivo añadido'
          : `Arma evolutiva mejorada a Nivel ${nextLv}`
      );
    },
    [triggerStoreToast]
  );

  const handleUpdateNickname = (nickname: string) => {
    const clean = nickname.trim().slice(0, 18);
    if (!clean) return;
    setProfile((prev) => ({ ...prev, nickname: clean }));
  };

  const handleUpdateSkillLoadout = (next: SkillLoadout) => {
    engineRef.current?.setSkillLoadout(next);
    setProfile((prev) => ({ ...prev, skillLoadout: next }));
  };

  const handleSelectWeapon = (id: WeaponId) => {
    setProfile((prev) => ({ ...prev, favoriteWeapon: id }));
    engineRef.current?.setLobbyLoadout(profile.selectedCharacter, id);
  };

  const handleEquipSlotWeapon = (slot: 0 | 1, id: WeaponId) => {
    setProfile((prev) => {
      const nextLoadout = {
        ...prev.loadout,
        primary: slot === 0 ? id : prev.loadout.primary,
        secondary: slot === 1 ? id : prev.loadout.secondary,
      };
      engineRef.current?.setPlayerLoadout(nextLoadout);
      if (hud && hud.phase === 'combat') {
        engineRef.current?.equipWeaponToSlot(slot, id);
      } else {
        engineRef.current?.setLobbyLoadout(
          prev.selectedCharacter,
          nextLoadout.primary || nextLoadout.secondary || 'pan'
        );
      }
      return {
        ...prev,
        favoriteWeapon: slot === 0 ? id : prev.favoriteWeapon,
        loadout: nextLoadout,
      };
    });
  };

  const handleUnequipSlotWeapon = (slot: 0 | 1) => {
    setProfile((prev) => {
      const nextLoadout = {
        ...prev.loadout,
        primary: slot === 0 ? null : prev.loadout.primary,
        secondary: slot === 1 ? null : prev.loadout.secondary,
      };
      engineRef.current?.setPlayerLoadout(nextLoadout);
      if (hud && hud.phase === 'combat') {
        engineRef.current?.clearSlotWeapon(slot);
      } else {
        engineRef.current?.setLobbyLoadout(
          prev.selectedCharacter,
          nextLoadout.primary || nextLoadout.secondary || 'pan'
        );
      }
      return {
        ...prev,
        favoriteWeapon: nextLoadout.primary || nextLoadout.secondary || 'pan',
        loadout: nextLoadout,
      };
    });
  };

  const handleToggleDropLoadout = () => {
    setProfile((prev) => {
      const nextLoadout = {
        ...prev.loadout,
        dropWithLoadout: !prev.loadout.dropWithLoadout,
      };
      engineRef.current?.setPlayerLoadout(nextLoadout);
      return { ...prev, loadout: nextLoadout };
    });
  };

  const rememberLaunchedPartyMatch = (playerId: string, matchId: string) => {
    lastJoinedPartyMatchIdRef.current = matchId;
    try {
      sessionStorage.setItem(`bermuda_last_party_match_${playerId}`, matchId);
    } catch {
      // ignore
    }
  };

  const handleStartMatch = (
    modeOverride?: GameMode,
    teamSizeOverride?: BrTeamSize,
    options?: { skipServerPartyStart?: boolean }
  ) => {
    if (selfBan.banned) return;
    setTutorialActive(false);
    const current = profileRef.current;
    const party = socialStateRef.current?.party ?? null;
    const isInParty = Boolean(party && party.members.length > 1);

    if (isInParty && party && party.leaderId !== current.playerId && !options?.skipServerPartyStart) {
      triggerStoreToast('Solo el líder del equipo puede iniciar la partida.');
      return;
    }

    const targetMode: GameMode =
      modeOverride === 'br_bermuda' ||
      modeOverride === 'clash_squad' ||
      modeOverride === 'training'
        ? modeOverride
        : selectedMode;
    let targetTeamSize: BrTeamSize =
      teamSizeOverride === 'solo' || teamSizeOverride === 'duo' || teamSizeOverride === 'squad'
        ? teamSizeOverride
        : brTeamSize;

    if (isInParty && party && targetMode === 'br_bermuda') {
      if (party.members.length > 2) {
        targetTeamSize = 'squad';
      } else if (targetTeamSize === 'solo') {
        targetTeamSize = party.teamSize;
      }
    }

    if (targetMode !== selectedMode) {
      setSelectedMode(targetMode);
    }
    if (targetTeamSize !== brTeamSize) {
      setBrTeamSize(targetTeamSize);
    }

    const alliesForMatch: SquadAllyConfig[] =
      targetMode === 'br_bermuda' && targetTeamSize !== 'solo' && party
        ? party.members
            .filter((m) => m.playerId !== current.playerId)
            .map((m) => ({
              playerId: m.playerId,
              nickname: m.nickname,
              selectedCharacter: m.selectedCharacter,
              favoriteWeapon: m.favoriteWeapon,
              equippedCosmetics: m.equippedCosmetics,
              equippedWeaponSkins: m.equippedWeaponSkins,
            }))
        : [];

    if (
      isInParty &&
      party &&
      party.leaderId === current.playerId &&
      !options?.skipServerPartyStart &&
      current.playerId
    ) {
      void startPartyMatchOnServer(current.playerId, targetMode, targetTeamSize).then((res) => {
        if (res.ok && res.matchId) {
          rememberLaunchedPartyMatch(current.playerId, res.matchId);
        }
      });
    }

    void applyNativeLandscape();
    setMatchResult(null);
    activeMatchTokenRef.current = undefined;
    void startVerifiedMatchSession(current.playerId || 'guest', targetMode).then((session) => {
      if (session?.matchToken) {
        activeMatchTokenRef.current = session.matchToken;
      }
    });
    engineRef.current?.setEquippedWeaponSkins(current.equippedWeaponSkins || {});
    engineRef.current?.setPlayerLoadout(current.loadout);
    engineRef.current?.startMatch(targetMode, targetTeamSize, alliesForMatch);
  };

  // Sync non-leader lobby mode/size with the party and enter together when the leader starts
  useEffect(() => {
    const party = socialState?.party;
    if (!party || party.members.length <= 1 || !profile.playerId) return;
    if (party.leaderId === profile.playerId) return;
    if (!bootDone || selfBan.banned || !isInLobbyNow || showOnboarding) return;

    if (selectedMode !== 'br_bermuda') {
      setSelectedMode('br_bermuda');
    }
    if (brTeamSize !== party.teamSize) {
      setBrTeamSize(party.teamSize);
    }

    const active = party.activeMatch;
    if (!active || !active.matchId) return;
    if (Date.now() - active.startedAt > 45_000) return;
    if (lastJoinedPartyMatchIdRef.current === active.matchId) return;
    try {
      if (sessionStorage.getItem(`bermuda_last_party_match_${profile.playerId}`) === active.matchId) {
        lastJoinedPartyMatchIdRef.current = active.matchId;
        return;
      }
    } catch {
      // ignore
    }

    rememberLaunchedPartyMatch(profile.playerId, active.matchId);
    const leaderName =
      party.members.find((m) => m.playerId === party.leaderId)?.nickname || 'El líder';
    triggerStoreToast(`¡${leaderName} inició la partida!`);
    handleStartMatch(active.mode, active.teamSize, { skipServerPartyStart: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socialState?.party, profile.playerId, bootDone, selfBan.banned, isInLobbyNow, showOnboarding]);

  const handleSelectMode = async (nextMode: GameMode) => {
    if (nextMode === selectedMode) return;
    const pid = profileRef.current.playerId;
    const party = socialStateRef.current?.party;
    if (party && party.members.length > 1 && nextMode !== 'br_bermuda') {
      if (party.leaderId !== pid) {
        triggerStoreToast('Sal del equipo primero para cambiar de modo.');
        return;
      }
      if (pid) {
        await leavePartyOnServer(pid);
        await refreshSocialState();
      }
    }
    setSelectedMode(nextMode);
    if (nextMode === 'br_bermuda' && brTeamSize !== 'solo') {
      maybePlayOwnEntrance();
    }
  };

  const handleSelectBrTeamSize = async (
    nextSize: BrTeamSize,
    options?: { silent?: boolean }
  ) => {
    if (nextSize === brTeamSize) return;
    const pid = profileRef.current.playerId;
    const party = socialStateRef.current?.party;
    if (!party || party.members.length <= 1 || !pid) {
      setBrTeamSize(nextSize);
      if (!options?.silent && (nextSize === 'duo' || nextSize === 'squad')) {
        maybePlayOwnEntrance();
      }
      return;
    }
    const res = await updatePartyTeamSizeOnServer(pid, nextSize);
    if (!res.ok) {
      triggerStoreToast(res.error || 'No se pudo cambiar el tamaño del equipo.');
      return;
    }
    const resolvedSize = res.teamSize ?? nextSize;
    setBrTeamSize(resolvedSize);
    if (nextSize === 'solo' && res.message) {
      triggerStoreToast(res.message);
    } else if (!options?.silent && (resolvedSize === 'duo' || resolvedSize === 'squad')) {
      maybePlayOwnEntrance();
    }
    await refreshSocialState();
  };

  const handleLeaveParty = async () => {
    const pid = profileRef.current.playerId;
    if (!pid) return;
    const res = await leavePartyOnServer(pid);
    if (!res.ok) {
      triggerStoreToast(res.error || 'No se pudo salir del equipo.');
      return;
    }
    triggerStoreToast(res.message || 'Saliste del equipo.');
    await refreshSocialState();
  };

  const handleKickPartyMember = async (targetPlayerId: string) => {
    const pid = profileRef.current.playerId;
    if (!pid) return;
    const res = await kickPartyMemberOnServer(pid, targetPlayerId);
    if (!res.ok) {
      triggerStoreToast(res.error || 'No se pudo retirar al jugador.');
      return;
    }
    triggerStoreToast(res.message || 'Jugador retirado del equipo.');
    await refreshSocialState();
  };

  const handleCancelMatchInvite = async (inviteId: string) => {
    const pid = profileRef.current.playerId;
    if (!pid) return;
    const res = await respondMatchInviteOnServer(pid, inviteId, 'cancel');
    if (!res.ok) {
      triggerStoreToast(res.error || 'No se pudo cancelar la invitación.');
      return;
    }
    triggerStoreToast(res.message || 'Invitación cancelada.');
    await refreshSocialState();
  };

  const handleAcceptMatchInvite = (
    mode: GameMode,
    fromNickname: string,
    options?: { teamSize?: BrTeamSize; joinedParty?: boolean }
  ) => {
    const safeName = fromNickname.trim() || 'Jugador';
    if (options?.joinedParty && mode === 'br_bermuda') {
      const nextTeamSize: BrTeamSize = options.teamSize === 'squad' ? 'squad' : 'duo';
      setSelectedMode('br_bermuda');
      setBrTeamSize(nextTeamSize);
      triggerStoreToast(
        `Te uniste al equipo de ${safeName} (${nextTeamSize === 'squad' ? 'Escuadra' : 'Dúo'})`
      );
      maybePlayOwnEntrance();
      return;
    }
    triggerStoreToast(`Invitación aceptada · Iniciando partida con ${safeName}`);
    const nextTeamSize: BrTeamSize =
      options?.teamSize === 'squad' || options?.teamSize === 'duo'
        ? options.teamSize
        : mode === 'br_bermuda' && brTeamSize === 'solo'
          ? 'duo'
          : brTeamSize;
    handleStartMatch(mode, nextTeamSize, { skipServerPartyStart: true });
  };

  const handleAcceptIncomingInviteBanner = async (
    inviteId: string,
    mode: GameMode,
    fromNickname: string
  ) => {
    const pid = profileRef.current.playerId;
    if (!pid) return;
    const res = await respondMatchInviteOnServer(pid, inviteId, 'accept');
    await refreshSocialState();
    if (!res.ok) {
      triggerStoreToast(res.error || 'No se pudo aceptar la invitación.');
      return;
    }
    handleAcceptMatchInvite(res.mode ?? mode, res.fromNickname ?? fromNickname, {
      teamSize: res.teamSize,
      joinedParty: res.joinedParty,
    });
  };

  const handleQuickInviteFriend = async (targetPlayerId: string) => {
    const pid = profileRef.current.playerId;
    if (!pid) return;
    const inviteTeamSize: BrTeamSize | undefined =
      selectedMode === 'br_bermuda' ? (brTeamSize === 'squad' ? 'squad' : 'duo') : undefined;
    const res = await sendMatchInviteOnServer(pid, targetPlayerId, selectedMode, inviteTeamSize);
    if (!res.ok) {
      triggerStoreToast(res.error || 'No se pudo enviar la invitación.');
      return;
    }
    if (selectedMode === 'br_bermuda' && res.teamSize && res.teamSize !== 'solo' && brTeamSize === 'solo') {
      setBrTeamSize(res.teamSize);
    }
    triggerStoreToast(res.message || 'Solicitud de partida enviada.');
    await refreshSocialState();
  };

  const markTutorialCompleted = useCallback(() => {
    setTutorialActive(false);
    const current = profileRef.current;
    if (!current.playerId || current.tutorialCompleted === true) return;
    const updated: PlayerProfile = { ...current, tutorialCompleted: true };
    persistProfileNow(updated);
    profileRef.current = updated;
    setProfile(updated);
    setSavedAccounts((prev) => ({ ...prev, [updated.playerId]: updated }));
  }, []);

  const handlePauseTutorialInputs = useCallback(() => {
    engineRef.current?.setFiring(false);
    engineRef.current?.setMoveAxis(0, 0, false);
    engineRef.current?.toggleAds(false);
  }, []);

  const handleFinishTutorial = useCallback(
    (returnToLobby: boolean, skipped = false) => {
      markTutorialCompleted();
      if (returnToLobby) {
        setMatchResult(null);
        setShowSettings(false);
        setShowHudEditor(false);
        engineRef.current?.enterLobby();
        engineRef.current?.setLobbyFocus('lobby', profileRef.current.hasAngelWings);
        const nick = profileRef.current.nickname || 'Jugador';
        triggerStoreToast(
          skipped ? `Bienvenido al lobby, ${nick}` : `¡Listo para jugar, ${nick}!`
        );
      } else {
        triggerStoreToast('Tutorial completado · Puedes seguir practicando.');
      }
    },
    [markTutorialCompleted, triggerStoreToast]
  );

  const handleReturnLobby = () => {
    if (tutorialActiveRef.current) {
      markTutorialCompleted();
    }
    setMatchResult(null);
    setShowSettings(false);
    setShowHudEditor(false);
    engineRef.current?.enterLobby();
    engineRef.current?.setLobbyFocus('lobby', profile.hasAngelWings);
  };

  const handleDiamondSpin = (costDiamonds: number, prize: LuckPrize) => {
    setProfile((prev) => {
      if (prev.diamonds < costDiamonds) return prev;
      const prevObtained = prev.luckObtainedIds ?? [];
      if (prevObtained.includes(prize.id)) return prev;

      const unlockedWings = Boolean(prev.hasAngelWings || prize.unlockWings);
      const nextLoadout = prize.rewardWeapon
        ? { ...prev.loadout, primary: prize.rewardWeapon }
        : prev.loadout;
      const nextFav = prize.rewardWeapon ?? prev.favoriteWeapon;

      const rewardWingCosmeticId =
        prize.id === 'alas_celestiales'
          ? 'wings_celestial'
          : prize.unlockWings
            ? 'wings_angelical'
            : undefined;

      const prevOwned = prev.ownedCosmeticIds ?? [];
      const nextOwned =
        rewardWingCosmeticId && !prevOwned.includes(rewardWingCosmeticId)
          ? [...prevOwned, rewardWingCosmeticId]
          : prevOwned;

      const nextEquipped = {
        ...(prev.equippedCosmetics || {}),
        ...(rewardWingCosmeticId ? { wings: rewardWingCosmeticId } : {}),
      };

      const prevOwnedWeaponSkins = prev.ownedWeaponSkinIds ?? [];
      const nextOwnedWeaponSkins =
        prize.rewardSkinId && !prevOwnedWeaponSkins.includes(prize.rewardSkinId)
          ? [...prevOwnedWeaponSkins, prize.rewardSkinId]
          : prevOwnedWeaponSkins;

      const nextEquippedWeaponSkins = {
        ...(prev.equippedWeaponSkins || {}),
        ...(prize.rewardWeapon && prize.rewardSkinId
          ? { [prize.rewardWeapon]: prize.rewardSkinId }
          : {}),
      };

      const newRecord: InventoryRecord = {
        id: `luck_${prize.id}`,
        name: prize.name,
        category: prize.unlockWings
          ? 'Alas / Emote'
          : prize.rewardSkinId
            ? 'Skin Arma'
            : prize.rewardWeapon
              ? 'Arma Especial'
              : 'Luck Royale',
        source: 'luck',
        rarity: prize.tier,
        weaponId: prize.rewardWeapon,
        weaponSkinId: prize.rewardSkinId,
        cosmeticId: rewardWingCosmeticId,
      };
      const prevInventory = prev.inventoryItems ?? [];
      const nextInventory = prevInventory.some((it) => it.id === newRecord.id)
        ? prevInventory
        : [newRecord, ...prevInventory];

      if (prize.rewardSkinId) {
        engineRef.current?.setEquippedWeaponSkins(nextEquippedWeaponSkins);
      }
      if (prize.rewardWeapon) {
        engineRef.current?.setPlayerLoadout(nextLoadout);
        engineRef.current?.setLobbyLoadout(prev.selectedCharacter, prize.rewardWeapon);
      }
      if (rewardWingCosmeticId) {
        engineRef.current?.setEquippedCosmetics(nextEquipped);
        engineRef.current?.setLobbyFocus('luck', true);
      }

      const prevEmotes = prev.equippedEmotes ?? ['booyah', 'saludo'];
      const nextEquippedEmotes =
        prize.id === 'ascenso_emote' && !prevEmotes.includes('ascenso_angelical')
          ? [...prevEmotes, 'ascenso_angelical' as EmoteId]
          : prevEmotes;

      return {
        ...prev,
        diamonds: prev.diamonds - costDiamonds,
        gold: prev.gold + (prize.rewardGold ?? 0),
        hasAngelWings: unlockedWings,
        favoriteWeapon: nextFav,
        loadout: nextLoadout,
        luckObtainedIds: [...prevObtained, prize.id],
        ownedCosmeticIds: nextOwned,
        equippedCosmetics: nextEquipped,
        ownedWeaponSkinIds: nextOwnedWeaponSkins,
        equippedWeaponSkins: nextEquippedWeaponSkins,
        equippedEmotes: nextEquippedEmotes,
        inventoryItems: nextInventory,
      };
    });
  };

  const handleBuyCosmetic = (item: CosmeticItemDef) => {
    const goldCost = item.priceGold ?? 0;
    const diamondCost = item.priceDiamonds ?? 0;
    const ownedNow = profileRef.current.ownedCosmeticIds ?? [];
    if (ownedNow.includes(item.id)) return;
    if (profileRef.current.gold < goldCost || profileRef.current.diamonds < diamondCost) return;

    setProfile((prev) => {
      const owned = prev.ownedCosmeticIds ?? [];
      if (owned.includes(item.id)) return prev;
      if (prev.gold < goldCost || prev.diamonds < diamondCost) return prev;

      const nextEquipped = {
        ...(prev.equippedCosmetics || {}),
        [item.slot]: item.id,
      };
      engineRef.current?.setEquippedCosmetics(nextEquipped);

      const slotLabel =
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
                    : item.slot === 'backpack'
                      ? 'Bolo / Mochila'
                      : item.slot === 'entrance'
                        ? 'Entrada'
                        : 'Alas';

      const newRecord: InventoryRecord = {
        id: `store_${item.id}`,
        name: item.name,
        category: slotLabel,
        source: 'store',
        rarity: item.rarity,
        cosmeticId: item.id,
      };
      const prevInv = prev.inventoryItems ?? [];
      const nextInv = prevInv.some((r) => r.id === newRecord.id) ? prevInv : [newRecord, ...prevInv];

      return {
        ...prev,
        gold: prev.gold - goldCost,
        diamonds: prev.diamonds - diamondCost,
        ownedCosmeticIds: [...owned, item.id],
        equippedCosmetics: nextEquipped,
        inventoryItems: nextInv,
      };
    });

    soundEngine.playPickup();
    triggerStoreToast(`Compra completada: ${item.name}`);
  };

  const handleToggleEquipCosmetic = (item: CosmeticItemDef) => {
    setProfile((prev) => {
      const currentEquipped = prev.equippedCosmetics || {};
      const isEquipped = currentEquipped[item.slot] === item.id;
      const nextEquipped = {
        ...currentEquipped,
        [item.slot]: isEquipped ? null : item.id,
      };
      engineRef.current?.setEquippedCosmetics(nextEquipped);
      return {
        ...prev,
        hasAngelWings: item.slot === 'wings' ? !isEquipped : prev.hasAngelWings,
        equippedCosmetics: nextEquipped,
      };
    });
  };

  const handleBuyEmote = (em: EmoteDef) => {
    const goldCost = em.priceGold ?? 0;
    const diamondCost = em.priceDiamonds ?? 0;
    const ownedNow = profileRef.current.ownedEmoteIds ?? ['booyah', 'saludo'];
    if (ownedNow.includes(em.id)) return;
    if (profileRef.current.gold < goldCost || profileRef.current.diamonds < diamondCost) return;

    setProfile((prev) => {
      const owned = prev.ownedEmoteIds ?? ['booyah', 'saludo'];
      if (owned.includes(em.id)) return prev;
      if (prev.gold < goldCost || prev.diamonds < diamondCost) return prev;

      const prevEquipped = prev.equippedEmotes ?? ['booyah', 'saludo'];
      const nextEquipped = prevEquipped.includes(em.id) ? prevEquipped : [...prevEquipped, em.id];

      const newRecord: InventoryRecord = {
        id: `store_emote_${em.id}`,
        name: em.name,
        category: 'Emote',
        source: 'store',
        rarity: 'legendary',
      };
      const prevInv = prev.inventoryItems ?? [];
      const nextInv = prevInv.some((r) => r.id === newRecord.id) ? prevInv : [newRecord, ...prevInv];

      engineRef.current?.triggerEmote(em.id);

      return {
        ...prev,
        gold: prev.gold - goldCost,
        diamonds: prev.diamonds - diamondCost,
        ownedEmoteIds: [...owned, em.id],
        equippedEmotes: nextEquipped,
        inventoryItems: nextInv,
      };
    });

    triggerStoreToast(`Emote desbloqueado: ${em.name}`);
  };

  const handleToggleEquipEmote = (id: EmoteId) => {
    setProfile((prev) => {
      const current = prev.equippedEmotes ?? ['booyah', 'saludo'];
      const next = current.includes(id)
        ? current.filter((e) => e !== id)
        : [...current, id];
      return {
        ...prev,
        equippedEmotes: next,
      };
    });
  };

  const handleBuyWeaponSkin = (skin: WeaponSkinDef) => {
    const goldCost = skin.priceGold ?? 0;
    const diamondCost = skin.priceDiamonds ?? 0;
    const ownedNow = profileRef.current.ownedWeaponSkinIds ?? [];
    if (ownedNow.includes(skin.id)) return;
    if (profileRef.current.gold < goldCost || profileRef.current.diamonds < diamondCost) return;

    setProfile((prev) => {
      const owned = prev.ownedWeaponSkinIds ?? [];
      if (owned.includes(skin.id)) return prev;
      if (prev.gold < goldCost || prev.diamonds < diamondCost) return prev;

      const nextEquippedSkins = {
        ...(prev.equippedWeaponSkins || {}),
        [skin.weaponId]: skin.id,
      };
      engineRef.current?.setEquippedWeaponSkins(nextEquippedSkins);
      engineRef.current?.setLobbyLoadout(prev.selectedCharacter, skin.weaponId);

      const newRecord: InventoryRecord = {
        id: `store_${skin.id}`,
        name: skin.name,
        category: 'Skin Arma',
        source: 'store',
        rarity: skin.rarity,
        weaponId: skin.weaponId,
        weaponSkinId: skin.id,
      };
      const prevInv = prev.inventoryItems ?? [];
      const nextInv = prevInv.some((r) => r.id === newRecord.id) ? prevInv : [newRecord, ...prevInv];

      const linkedEmote = getEvoEmoteForSkin(skin.id);
      const nextEvoLevels = { ...(prev.evoLevels || {}) };
      if (linkedEmote && !(skin.id in nextEvoLevels)) {
        nextEvoLevels[skin.id] = 1;
      }
      engineRef.current?.setEvoLevels(nextEvoLevels);
      // Evo weapon emotes unlock progressively once upgraded to Level 7
      const unlockedAtMax = linkedEmote && (nextEvoLevels[skin.id] ?? 1) >= 7;
      const prevOwnedEmotes = prev.ownedEmoteIds ?? ['booyah', 'saludo'];
      const prevEquippedEmotes = prev.equippedEmotes ?? ['booyah', 'saludo'];
      const nextOwnedEmotes =
        unlockedAtMax && !prevOwnedEmotes.includes(linkedEmote)
          ? [...prevOwnedEmotes, linkedEmote]
          : prevOwnedEmotes;
      const nextEquippedEmotes =
        unlockedAtMax && !prevEquippedEmotes.includes(linkedEmote)
          ? [...prevEquippedEmotes, linkedEmote]
          : prevEquippedEmotes;

      return {
        ...prev,
        gold: prev.gold - goldCost,
        diamonds: prev.diamonds - diamondCost,
        favoriteWeapon: skin.weaponId,
        ownedWeaponSkinIds: [...owned, skin.id],
        equippedWeaponSkins: nextEquippedSkins,
        evoLevels: nextEvoLevels,
        ownedEmoteIds: nextOwnedEmotes,
        equippedEmotes: nextEquippedEmotes,
        inventoryItems: nextInv,
      };
    });

    soundEngine.playPickup();
    const includesEmote = Boolean(getEvoEmoteForSkin(skin.id));
    triggerStoreToast(
      includesEmote
        ? `Skin adquirida: ${skin.name} · ¡Incluye su emote exclusivo!`
        : `Skin adquirida: ${skin.name}`
    );
  };

  const handleToggleEquipWeaponSkin = (skin: WeaponSkinDef) => {
    setProfile((prev) => {
      const currentSkins = prev.equippedWeaponSkins || {};
      const isEquipped = currentSkins[skin.weaponId] === skin.id;
      const nextEquippedSkins = {
        ...currentSkins,
        [skin.weaponId]: isEquipped ? null : skin.id,
      };
      engineRef.current?.setEquippedWeaponSkins(nextEquippedSkins);
      if (!isEquipped) {
        engineRef.current?.setLobbyLoadout(prev.selectedCharacter, skin.weaponId);
      }
      return {
        ...prev,
        favoriteWeapon: !isEquipped ? skin.weaponId : prev.favoriteWeapon,
        equippedWeaponSkins: nextEquippedSkins,
      };
    });
  };



  const applyClaimedAttachmentsToProfile = useCallback((attachments: MailAttachment[]) => {
    if (!attachments || attachments.length === 0) return;

    setProfile((prev) => {
      let nextDiamonds = prev.diamonds;
      let nextGold = prev.gold;
      let nextWings = prev.hasAngelWings;
      const ownedSkins = new Set<string>(prev.ownedWeaponSkinIds ?? []);
      const ownedCosmetics = new Set<string>(prev.ownedCosmeticIds ?? []);
      const ownedEmotes = new Set<EmoteId>(prev.ownedEmoteIds ?? ['booyah', 'saludo']);
      const equippedEmotes = [...(prev.equippedEmotes ?? ['booyah', 'saludo'])];
      const nextInventory = [...(prev.inventoryItems ?? [])];

      for (const att of attachments) {
        if (att.kind === 'diamonds') {
          nextDiamonds += att.amount;
        } else if (att.kind === 'gold') {
          nextGold += att.amount;
        } else if (att.kind === 'weapon_skin') {
          const skin = WEAPON_SKINS.find((s) => s.id === att.weaponSkinId);
          if (skin) {
            ownedSkins.add(skin.id);
            const recId = `mail_${skin.id}`;
            if (!nextInventory.some((it) => it.id === recId)) {
              nextInventory.unshift({
                id: recId,
                name: skin.name,
                category: 'Skin Arma',
                source: 'mail',
                rarity: skin.rarity,
                weaponId: skin.weaponId,
                weaponSkinId: skin.id,
              });
            }
          }
        } else if (att.kind === 'cosmetic') {
          const item = COSMETIC_ITEMS.find((c) => c.id === att.cosmeticId);
          if (item) {
            ownedCosmetics.add(item.id);
            if (item.slot === 'wings') {
              nextWings = true;
            }
            const slotLabel =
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
                          : item.slot === 'backpack'
                            ? 'Bolo / Mochila'
                            : 'Alas';
            const recId = `mail_${item.id}`;
            if (!nextInventory.some((it) => it.id === recId)) {
              nextInventory.unshift({
                id: recId,
                name: item.name,
                category: slotLabel,
                source: 'mail',
                rarity: item.rarity,
                cosmeticId: item.id,
              });
            }
          }
        } else if (att.kind === 'emote') {
          const em = EMOTE_DEFS.find((e) => e.id === att.emoteId);
          if (em) {
            ownedEmotes.add(em.id);
            if (!equippedEmotes.includes(em.id)) {
              equippedEmotes.push(em.id);
            }
            const recId = `mail_emote_${em.id}`;
            if (!nextInventory.some((it) => it.id === recId)) {
              nextInventory.unshift({
                id: recId,
                name: em.name,
                category: 'Emote',
                source: 'mail',
                rarity: 'legendary',
              });
            }
          }
        }
      }

      return {
        ...prev,
        diamonds: nextDiamonds,
        gold: nextGold,
        hasAngelWings: nextWings,
        ownedWeaponSkinIds: Array.from(ownedSkins),
        ownedCosmeticIds: Array.from(ownedCosmetics),
        ownedEmoteIds: Array.from(ownedEmotes),
        equippedEmotes,
        inventoryItems: nextInventory,
      };
    });

    soundEngine.playBooyah();
  }, []);

  const handleSelectMailMessage = useCallback(async (msg: GameMailMessage) => {
    if (msg.read) return;
    setInbox((prev) => {
      if (!prev) return prev;
      const nextMsgs = prev.messages.map((m) => (m.id === msg.id ? { ...m, read: true } : m));
      return {
        ...prev,
        messages: nextMsgs,
        unreadCount: nextMsgs.filter((m) => !m.read).length,
      };
    });
    if (profileRef.current.playerId) {
      await markMailReadOnServer(profileRef.current.playerId, msg.id);
    }
  }, []);

  const handleClaimMailOne = useCallback(
    async (mailId: string) => {
      const pid = profileRef.current.playerId;
      if (!pid) return;
      const res = await claimMailGiftOnServer(pid, mailId);
      if (res?.ok && res.attachments.length > 0) {
        applyClaimedAttachmentsToProfile(res.attachments);
      }
      await refreshMailInbox();
    },
    [applyClaimedAttachmentsToProfile, refreshMailInbox]
  );

  const handleClaimMailAll = useCallback(async () => {
    const pid = profileRef.current.playerId;
    if (!pid) return;
    const res = await claimAllMailGiftsOnServer(pid);
    if (res?.ok && res.attachments.length > 0) {
      applyClaimedAttachmentsToProfile(res.attachments);
    }
    await refreshMailInbox();
  }, [applyClaimedAttachmentsToProfile, refreshMailInbox]);

  const handleDeleteMailOne = useCallback(
    async (mailId: string) => {
      const pid = profileRef.current.playerId;
      if (!pid) return;
      await deleteMailOnServer(pid, mailId);
      await refreshMailInbox();
    },
    [refreshMailInbox]
  );

  const handleClearReadMail = useCallback(async () => {
    const pid = profileRef.current.playerId;
    if (!pid) return;
    await clearReadMailOnServer(pid);
    await refreshMailInbox();
  }, [refreshMailInbox]);

  const handleSendModeratorMail = useCallback(
    async (payload: {
      title: string;
      body: string;
      category: MailCategory;
      targetPlayerId: string;
      attachments: MailAttachment[];
    }) => {
      const pid = profileRef.current.playerId;
      const nick = profileRef.current.nickname;
      const res = await sendModeratorMailOnServer({
        actorPlayerId: pid,
        actorNickname: nick,
        ...payload,
      });
      if (res.ok) {
        await refreshMailInbox();
      }
      return res;
    },
    [refreshMailInbox]
  );

  const handleToggleModeratorRole = useCallback(
    async (targetPlayerId: string, isModerator: boolean) => {
      const pid = profileRef.current.playerId;
      const res = await setModeratorRoleOnServer({
        actorPlayerId: pid,
        targetPlayerId,
        isModerator,
      });
      if (res.ok) {
        await refreshMailInbox();
      }
      return res;
    },
    [refreshMailInbox]
  );

  const inLobby = !hud || hud.phase === 'lobby';
  const isStaff = isOwner || Boolean(profile.badges?.moderator);

  useEffect(() => {
    let active = true;
    void fetchPublicLiveOps().then((snap) => {
      if (active && snap) setLiveOps(snap);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const collab = liveOps?.collab;
    const theme = collab?.active ? collab.theme : 'none';
    const decorateLobby = Boolean(collab?.active && collab.decorateLobby);
    const decorateMaps = Boolean(collab?.active && collab.decorateMaps);
    engineRef.current?.setCollabTheme(theme, decorateLobby, decorateMaps);
  }, [liveOps]);

  useEffect(() => {
    const collab = liveOps?.collab;
    const shouldPlay =
      inLobby &&
      bootDone &&
      !selfBan.banned &&
      settings.soundEnabled &&
      settings.musicEnabled !== false &&
      Boolean(collab?.active && collab.musicEnabled && collab.theme !== 'none');
    if (shouldPlay && collab) {
      soundEngine.startThemeMusic(collab.theme, true);
    } else {
      soundEngine.stopThemeMusic();
    }
    return () => {
      soundEngine.stopThemeMusic();
    };
  }, [liveOps, inLobby, bootDone, selfBan.banned, settings.soundEnabled, settings.musicEnabled]);

  useEffect(() => {
    engineRef.current?.setEvoLevels(profile.evoLevels ?? {});
  }, [profile.evoLevels]);

  useEffect(() => {
    engineRef.current?.setSelectedMap(profile.selectedMap ?? 'bermuda');
  }, [profile.selectedMap]);

  const stageStyle: React.CSSProperties | undefined = rotated90
    ? {
        width: `${winSize.h}px`,
        height: `${winSize.w}px`,
        position: 'absolute',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%) rotate(90deg)',
        transformOrigin: 'center center',
      }
    : undefined;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#05080F] flex items-center justify-center">
      <div
        style={stageStyle}
        className={`relative overflow-hidden bg-[#0B0F17] ${rotated90 ? '' : 'w-full h-full'}`}
      >
        {/* Dedicated WebGL Mount Container */}
        <div ref={mountRef} className="absolute inset-0 w-full h-full" />

        {!bootDone && inLobby && !showOnboarding && (
          <IntroSequence
            profile={profile}
            savedAccounts={Object.values(savedAccounts)}
            soundEnabled={settings.soundEnabled}
            hasSavedAccount={hasSavedAccount}
            initialStage={introStartStage}
            linkedAccounts={profile.linkedAccounts}
            linkingProvider={linkingProvider}
            creatingAccount={creatingAccount}
            linkError={linkError}
            onToggleSound={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
            onUpdateNickname={handleUpdateNickname}
            onLinkProvider={handleLinkProvider}
            onEnterLinkedProvider={(p) => void handleEnterLinkedProvider(p)}
            onCompleteEntry={handleCompleteEntry}
            onGuestEntry={handleGuestEntry}
            onCreateNewAccount={() => handleStartNewAccountOnboarding('manual')}
            onSelectSavedAccount={handleSelectSavedAccount}
          />
        )}

        {showOnboarding && inLobby && !selfBan.banned && (
          <NewAccountOnboardingModal
            initialNickname={needsExistingOnboarding ? profile.nickname : ''}
            allowBack={onboardingMode !== null && !needsExistingOnboarding}
            isExistingOAuthAccount={needsExistingOnboarding}
            submitting={creatingAccount}
            error={linkError}
            onCancel={handleCancelOnboarding}
            onComplete={(result) => void handleCompleteOnboarding(result)}
          />
        )}

        {bootDone && selfBan.banned && (
          <div className="absolute inset-0 z-[80] pointer-events-auto bg-[#070a12]/96 flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-sm bg-[#0e1525] border border-red-500/60 p-6 text-center space-y-4 shadow-2xl">
              <div className="w-14 h-14 mx-auto rounded-sm bg-red-600/20 border border-red-400/50 flex items-center justify-center">
                <Ban className="w-7 h-7 text-red-400" />
              </div>
              <div className="space-y-1.5">
                <h2 className="font-display font-black text-2xl text-red-400">
                  CUENTA BANEADA
                </h2>
                <p className="text-xs font-mono-hud text-slate-400">
                  ID {profile.playerId} · {profile.nickname}
                </p>
                <p className="text-sm text-slate-200 pt-1">
                  Motivo: {selfBan.reason || 'Cuenta suspendida por administración del dueño.'}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSwitchAccount}
                className="w-full py-2.5 px-4 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm"
              >
                Cambiar de Cuenta
              </button>
            </div>
          </div>
        )}

        {bootDone && !selfBan.banned && inLobby && !showOnboarding && (
          <LobbyScreen
            profile={profile}
            selectedMode={selectedMode}
            brTeamSize={brTeamSize}
            settings={settings}
            isLandscapeLayout={isLandscapeLayout}
            rotated90={rotated90}
            linkingProvider={linkingProvider}
            linkError={linkError}
            onSelectMode={(m) => {
              void handleSelectMode(m);
            }}
            onSelectBrTeamSize={(size, options) => {
              void handleSelectBrTeamSize(size, options);
            }}
            onSelectCharacter={handleSelectCharacter}
            onSelectWeapon={handleSelectWeapon}
            onEquipSlotWeapon={handleEquipSlotWeapon}
            onUnequipSlotWeapon={handleUnequipSlotWeapon}
            onToggleDropLoadout={handleToggleDropLoadout}
            onRotateCharacter={(dx, dy) => engineRef.current?.rotateLobbyCharacter(dx, dy)}
            onStartMatch={() => handleStartMatch()}
            onOpenSettings={handleOpenSettings}
            onToggleSound={() => setSettings((s) => ({ ...s, soundEnabled: !s.soundEnabled }))}
            onUpdateNickname={handleUpdateNickname}
            onUpdateAvatar={handleUpdateAvatar}
            onUpdateSignature={handleUpdateSignature}
            onLinkProvider={(p) => handleLinkProvider(p, false)}
            onUnlinkProvider={handleUnlinkProvider}
            onDiamondSpin={handleDiamondSpin}
            onBuyCosmetic={handleBuyCosmetic}
            onToggleEquipCosmetic={handleToggleEquipCosmetic}
            onBuyWeaponSkin={handleBuyWeaponSkin}
            onToggleEquipWeaponSkin={handleToggleEquipWeaponSkin}
            onBuyEmote={handleBuyEmote}
            onToggleEquipEmote={handleToggleEquipEmote}
            onTriggerEmote={(emoteId) => engineRef.current?.triggerEmote(emoteId)}
            onCancelEmote={handleCancelEmote}
            onUpdateSkillLoadout={handleUpdateSkillLoadout}
            onLuckFocusChange={(open) =>
              engineRef.current?.setLobbyFocus(
                open ? 'luck' : 'lobby',
                Boolean(profile.equippedCosmetics?.wings)
              )
            }
            onEvoShowcaseChange={(skinId, level) =>
              engineRef.current?.setEvoShowcase(skinId, level)
            }
            onPreviewEvoFire={() => engineRef.current?.previewEvoFire()}
            onPreviewEvoKill={() => engineRef.current?.previewEvoKill()}
            onSwitchAccount={handleSwitchAccount}
            inbox={inbox}
            mailLoading={mailLoading}
            onRefreshMail={() => {
              void refreshMailInbox();
            }}
            onSelectMailMessage={(msg) => {
              void handleSelectMailMessage(msg);
            }}
            onClaimMailOne={handleClaimMailOne}
            onClaimMailAll={handleClaimMailAll}
            onDeleteMailOne={handleDeleteMailOne}
            onClearReadMail={handleClearReadMail}
            onSendModeratorMail={handleSendModeratorMail}
            onToggleModeratorRole={handleToggleModeratorRole}
            storeToast={storeToast}
            socialState={socialState}
            socialLoading={socialLoading}
            onRefreshSocial={refreshSocialState}
            onAcceptMatchInvite={handleAcceptMatchInvite}
            onAcceptIncomingInvite={handleAcceptIncomingInviteBanner}
            onQuickInviteFriend={handleQuickInviteFriend}
            onLeaveParty={handleLeaveParty}
            onKickPartyMember={handleKickPartyMember}
            onCancelMatchInvite={handleCancelMatchInvite}
            entranceState={entranceState}
            onPreviewEntrance={handlePreviewEntrance}
            onCancelEntrance={handleCancelEntrance}
            liveOps={liveOps}
            isOwner={isOwner}
            isStaff={isStaff}
            selectedMap={profile.selectedMap ?? 'bermuda'}
            onSelectMap={handleSelectMap}
            onUpgradeEvoWeapon={handleUpgradeEvoWeapon}
            onOpenOwnerPanel={() => {
              handleCancelEmote();
              setShowOwnerPanel(true);
            }}
            onOpenCollabs={() => {
              handleCancelEmote();
              setShowCollabsModal(true);
            }}
            onOpenDevPanel={() => {
              handleCancelEmote();
              setShowDevPanel(true);
            }}
          />
        )}

        {!inLobby && !selfBan.banned && hud && (
          <GameHUD
            hud={hud}
            playerName={profile.nickname}
            playerAvatarUrl={resolveProfileAvatarUrl(profile)}
            playerBadges={profile.badges}
            selectedChar={profile.selectedCharacter}
            skillLoadout={profile.skillLoadout}
            rankPoints={profile.rankPoints}
            clashStars={profile.clashStars ?? 0}
            hasAscensoEmote={Boolean(
              profile.luckObtainedIds?.includes('ascenso_emote') || profile.hasAngelWings
            )}
            ownedEmotes={profile.ownedEmoteIds ?? ['booyah', 'saludo']}
            equippedEmotes={profile.equippedEmotes ?? ['booyah', 'saludo']}
            ownedWeaponSkinIds={profile.ownedWeaponSkinIds ?? []}
            equippedWeaponSkins={profile.equippedWeaponSkins}
            evoLevels={profile.evoLevels}
            mapId={profile.selectedMap ?? 'bermuda'}
            settings={settings}
            isLandscapeLayout={isLandscapeLayout}
            rotated90={rotated90}
            floatingDamages={floatingDamages}
            engineRef={engineRef}
            onOpenSettings={handleOpenSettings}
            onEquipWeapon={handleEquipSlotWeapon}
          />
        )}

        {!inLobby && !selfBan.banned && hud && hud.mode === 'training' && tutorialActive && (
          <TutorialOverlay
            hud={hud}
            nickname={profile.nickname}
            settings={settings}
            onPauseInputs={handlePauseTutorialInputs}
            onCompleteToLobby={() => handleFinishTutorial(true, false)}
            onKeepPracticing={() => handleFinishTutorial(false, false)}
            onSkip={() => handleFinishTutorial(true, true)}
          />
        )}

        {bootDone && isOwner && !selfBan.banned && !showOnboarding && (
          <OwnerFloatingPanel
            profile={profile}
            externalOpen={showOwnerPanel}
            onExternalClose={() => setShowOwnerPanel(false)}
            hideFloatingButton
            onOpen={handleCancelEmote}
            onSyncAfterAction={async () => {
              await syncOwnerState();
              await refreshMailInbox();
              await refreshSocialState();
            }}
          />
        )}

        {showCollabsModal && isStaff && bootDone && !selfBan.banned && (
          <CollaborationsModal
            actorPlayerId={profile.playerId}
            liveOps={liveOps}
            onUpdated={(next) => {
              setLiveOps(next);
              triggerStoreToast('Colaboración actualizada en vivo');
            }}
            onClose={() => setShowCollabsModal(false)}
          />
        )}

        {showDevPanel && isStaff && bootDone && !selfBan.banned && (
          <DevPanelModal
            actorPlayerId={profile.playerId}
            onLiveOpsUpdated={(prod) => {
              setLiveOps(prod);
              triggerStoreToast('Cambios publicados en producción');
            }}
            onOpenOwnerPanel={() => {
              setShowDevPanel(false);
              setShowOwnerPanel(true);
            }}
            onClose={() => setShowDevPanel(false)}
          />
        )}

        {showSettings && (
          <SettingsModal
            settings={settings}
            onChange={handleUpdateSettings}
            onClose={() => setShowSettings(false)}
            onOpenHudEditor={() => {
              engineRef.current?.cancelEmote();
              setShowSettings(false);
              setShowHudEditor(true);
            }}
            inMatch={!inLobby}
            onExitMatch={handleReturnLobby}
          />
        )}

        {showHudEditor && (
          <CustomHudEditor
            settings={settings}
            rotated90={rotated90}
            onSave={(next) => {
              handleUpdateSettings(next);
              setShowHudEditor(false);
            }}
            onCancel={() => setShowHudEditor(false)}
          />
        )}

        {matchResult && (
          <MatchSummaryModal
            result={matchResult}
            playerName={profile.nickname}
            playerAvatarUrl={resolveProfileAvatarUrl(profile)}
            playerBadges={profile.badges}
            rankDelta={matchResult.rankDelta}
            rankPoints={profile.rankPoints}
            starsDelta={matchResult.starsDelta}
            clashStars={profile.clashStars ?? 0}
            goldEarned={matchResult.goldEarned}
            xpEarned={matchResult.xpEarned}
            onPlayAgain={() => handleStartMatch()}
            onReturnLobby={handleReturnLobby}
          />
        )}
      </div>
    </div>
  );
}

