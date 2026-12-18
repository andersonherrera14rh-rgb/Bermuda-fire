export type WeaponId =
  // AR
  | 'm4a1'
  | 'scar'
  | 'ak47'
  | 'groza'
  | 'famas'
  | 'an94'
  | 'xm8'
  | 'aug'
  | 'parafal'
  | 'kingfisher'
  | 'g36'
  | 'm14'
  // SMG
  | 'mp40'
  | 'ump'
  | 'mp5'
  | 'p90'
  | 'thompson'
  | 'vector'
  | 'mac10'
  | 'bizon'
  | 'vss'
  // LMG
  | 'm249'
  | 'kord'
  | 'm60'
  // SG
  | 'm1887'
  | 'm1014'
  | 'spas12'
  | 'mag7'
  | 'charge_buster'
  | 'trogon'
  // SR
  | 'awm'
  | 'kar98k'
  | 'm82b'
  | 'm24'
  | 'vsk94'
  // MARKSMAN
  | 'sks'
  | 'svd'
  | 'woodpecker'
  | 'ac80'
  // PISTOL
  | 'deagle'
  | 'm1873'
  | 'usp'
  | 'g18'
  | 'm500'
  | 'mini_uzi'
  | 'm1917'
  // MELEE
  | 'fists'
  | 'pan'
  | 'cuchillo'
  | 'katana'
  | 'machete'
  | 'bat'
  | 'scythe';

export type WeaponCategory =
  | 'AR'
  | 'SMG'
  | 'LMG'
  | 'SG'
  | 'SR'
  | 'MARKSMAN'
  | 'PISTOL'
  | 'MELEE';

export interface WeaponDef {
  id: WeaponId;
  name: string;
  category: WeaponCategory;
  damage: number;
  headshotMult: number;
  fireRateMs: number;
  magSize: number;
  reloadTimeMs: number;
  range: number;
  spread: number;
  adsSpread: number;
  recoil: number;
  pellets: number;
  moveSpeedMult: number;
  auto: boolean;
  hasScope: boolean;
  scopeZoom: number;
  color: string;
  accentColor: string;
  description: string;
}

export type CharacterId = 'kelly' | 'alok' | 'hayato' | 'moco' | 'noel';

export interface CharacterDef {
  id: CharacterId;
  name: string;
  role: string;
  skillName: string;
  skillDesc: string;
  skillType: 'active' | 'passive';
  cooldownSec: number;
  primaryColor: string;
  secondaryColor: string;
  hairColor: string;
  skinColor: string;
  accentColor: string;
  speedBonus: number;
  armorPenBonus: number;
}

export type GameMode = 'br_bermuda' | 'clash_squad' | 'training';

export type MapId = 'bermuda' | 'purgatorio' | 'kalahari' | 'alpes';

export type AimMode = 'default' | 'precise_scope' | 'full_control';

export type CollabThemeId = 'none' | 'navidad' | 'halloween' | 'verano' | 'cyberpunk';

export interface MatchResultPlayerRow {
  id: string;
  name: string;
  status: 'alive' | 'eliminated_by_player';
  kills: number;
  damage: number;
  isPlayer: boolean;
  isAlly: boolean;
  placement?: number;
}

export type BrTeamSize = 'solo' | 'duo' | 'squad';

export type MatchPhase =
  | 'lobby'
  | 'plane'
  | 'skydiving'
  | 'parachute'
  | 'combat'
  | 'victory'
  | 'eliminated';

export type ScopeId = 'red_dot' | '2x' | '4x' | '6x' | 'thermal' | 'night';

export interface ScopeDef {
  id: ScopeId;
  name: string;
  shortName: string;
  zoomLabel: string;
  fov: number;
  spreadMult: number;
  color: string;
  ringColor: string;
  hint: string;
  idealLabel: string;
  tier: number;
  lootable: boolean;
}

export interface ScopeBagEntry {
  uid: string;
  scopeId: ScopeId;
}

export interface ScopeTargetMarker {
  id: string;
  screenX: number;
  topY: number;
  bottomY: number;
  distance: number;
  knocked: boolean;
  isEnemy: boolean;
}

export interface ScopeToast {
  label: string;
  scopeId: ScopeId;
  time: number;
}

export type LootType = 'weapon' | 'medkit' | 'gloo' | 'vest' | 'helmet' | 'ammo' | 'coin' | 'scope';

export interface LootItem {
  id: string;
  type: LootType;
  weaponId?: WeaponId;
  scopeId?: ScopeId;
  level?: 1 | 2 | 3;
  amount: number;
  x: number;
  y: number;
  z: number;
  label: string;
}

export interface WeaponSlotState {
  weaponId: WeaponId;
  magAmmo: number;
  reserveAmmo: number;
  scope?: ScopeId;
}

export interface KillFeedEntry {
  id: string;
  killer: string;
  victim: string;
  weaponName: string;
  weaponSkinId?: string;
  headshot: boolean;
  isPlayerInvolved: boolean;
  eventType?: 'kill' | 'knock' | 'finish';
  timestamp: number;
}

export interface FloatingDamage {
  id: string;
  amount: number;
  headshot: boolean;
  screenX: number;
  screenY: number;
  createdAt: number;
}

export interface MinimapActor {
  x: number;
  z: number;
  yaw: number;
  type: 'player' | 'ally' | 'enemy_firing' | 'enemy_downed' | 'airdrop' | 'vending';
}

export interface SpectateTeammate {
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  alive: boolean;
  knocked?: boolean;
}

export interface FinishTargetInfo {
  id: string;
  name: string;
  distance: number;
  bleedRatio: number;
}

export interface ActiveFinisherInfo {
  targetId: string;
  targetName: string;
  progress: number;
  canCancel: boolean;
}

export interface DownedMarkerInfo {
  id: string;
  name: string;
  team: 'enemy' | 'ally';
  screenX: number;
  screenY: number;
  distance: number;
  bleedRatio: number;
  inRange: boolean;
  beingFinished: boolean;
}

export interface SquadMemberHud {
  id: string;
  name: string;
  slotNumber: number;
  color: string;
  hp: number;
  maxHp: number;
  bleedRatio: number;
  alive: boolean;
  knocked: boolean;
  distance: number;
}

export interface AllyMarkerInfo {
  id: string;
  name: string;
  slotNumber: number;
  color: string;
  screenX: number;
  screenY: number;
  distance: number;
}

export interface CombatBannerInfo {
  type: 'knock' | 'finish' | 'evo_kill';
  victimName: string;
  headshot: boolean;
  weaponSkinId?: string;
  time: number;
}

export interface HudSnapshot {
  phase: MatchPhase;
  mode: GameMode;
  hp: number;
  maxHp: number;
  ep: number;
  maxEp: number;
  vestLevel: number;
  vestHp: number;
  helmetLevel: number;
  aliveCount: number;
  totalCount: number;
  kills: number;
  assists: number;
  damageDealt: number;
  headshots: number;
  medkits: number;
  glooWalls: number;
  activeSlot: 0 | 1 | 2;
  slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState];
  isReloading: boolean;
  reloadProgress: number;
  isHealing: boolean;
  healProgress: number;
  isAds: boolean;
  isCrouching: boolean;
  isSprinting: boolean;
  skillCooldownLeft: number;
  skillActiveLeft: number;
  altitude: number;
  speedKmh: number;
  zonePhase: number;
  zoneTimerSec: number;
  zoneShrinking: boolean;
  outsideZone: boolean;
  zoneCenter: { x: number; z: number };
  zoneRadius: number;
  nextZoneCenter: { x: number; z: number };
  nextZoneRadius: number;
  playerPos: { x: number; z: number; yaw: number };
  nearbyLoot: LootItem[];
  killFeed: KillFeedEntry[];
  minimapActors: MinimapActor[];
  hitDirectionDeg: number | null;
  lastHitmarker: { headshot: boolean; time: number } | null;
  placement: number;
  survivalTimeSec: number;
  squadScore?: {
    ally: number;
    enemy: number;
    round: number;
    allyName: string;
    enemyName: string;
    roundWinner?: 'ally' | 'enemy' | null;
    roundReason?: string | null;
  };
  clash?: ClashRoundHud;
  spectating?: {
    active: boolean;
    targetId: string | null;
    targetName: string | null;
    teammates: SpectateTeammate[];
  };
  canJumpFromPlane: boolean;
  autoOpenParachuteAlt: number;
  firstPerson: boolean;
  isFiringVisual?: boolean;
  activeEmote?: EmoteId | null;
  liveRankGain: number;
  rankEvent: { amount: number; label: string; time: number } | null;
  antiCheatAlert?: AntiCheatAlert | null;
  finishTarget?: FinishTargetInfo | null;
  finishing?: ActiveFinisherInfo | null;
  downedMarkers?: DownedMarkerInfo[];
  combatBanner?: CombatBannerInfo | null;
  brTeamSize?: BrTeamSize;
  teamsAlive?: number;
  totalTeams?: number;
  squadMembers?: SquadMemberHud[];
  allyMarkers?: AllyMarkerInfo[];
  brVending?: BrVendingHud;
  brDrop?: BrDropHud;
  activeScope?: ScopeId | null;
  scopeBag?: ScopeBagEntry[];
  scopeTargets?: ScopeTargetMarker[];
  scopeToast?: ScopeToast | null;
  isNightMode?: boolean;
}

export interface BrDropHud {
  stage: 'waiting' | 'flying';
  waitSecLeft: number;
  waitTotalSec: number;
  joinedCount: number;
  targetCount: number;
  onBoardCount: number;
  taglineVisible: boolean;
  planePos: { x: number; z: number; headingRad: number };
  flightStart?: { x: number; z: number };
  flightEnd?: { x: number; z: number };
}

export type AntiCheatCategory =
  | 'speed_hack'
  | 'wallhack'
  | 'aimbot'
  | 'rapid_fire'
  | 'fly_hack'
  | 'tamper';

export interface AntiCheatAlert {
  category: AntiCheatCategory;
  label: string;
  strikes: number;
  blocked: boolean;
  time: number;
}

export type OrientationMode = 'auto' | 'horizontal' | 'vertical';

export type HudControlId =
  | 'joystick'
  | 'fire'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'gloo'
  | 'medkit'
  | 'skill'
  | 'weapons';

export interface HudControlConfig {
  x: number; // percentage 0..100 from left
  y: number; // percentage 0..100 from top
  scale: number; // 0.65..1.5
}

export type HudLayoutMap = Partial<Record<HudControlId, HudControlConfig>>;

export type KeybindAction =
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'gloo'
  | 'medkit'
  | 'skill'
  | 'interact'
  | 'view3d';

export type KeybindMap = Record<KeybindAction, string>;

export interface GameSettings {
  generalSens: number;
  adsSens: number;
  scope2xSens?: number;
  scope4xSens?: number;
  scopeSens: number;
  freeLookSens?: number;
  aimMode: AimMode;
  aimAssist: boolean;
  autoPickup: boolean;
  graphicsQuality: 'suave' | 'estandar' | 'ultra';
  soundEnabled: boolean;
  musicEnabled?: boolean;
  hudOpacity: number;
  showDesktopHints: boolean;
  orientationMode: OrientationMode;
  hudLayout?: HudLayoutMap;
  keybinds?: KeybindMap;
}

export interface PlayerLoadout {
  primary: WeaponId | null;
  secondary: WeaponId | null;
  dropWithLoadout: boolean;
}

export type SkillId =
  | 'alok_sonido'
  | 'chrono_escudo'
  | 'k_maestro'
  | 'tatsuya_impulso'
  | 'kelly_carrera'
  | 'hayato_bushido'
  | 'moco_ojo'
  | 'andrew_chaleco'
  | 'jota_asalto'
  | 'laura_punteria'
  | 'maxim_glotonia';

export type SkillType = 'active' | 'passive';

export interface SkillDef {
  id: SkillId;
  name: string;
  characterName: string;
  type: SkillType;
  cooldownSec: number;
  durationSec: number;
  color: string;
  shortLabel: string;
  description: string;
}

export interface SkillLoadout {
  active: SkillId | null;
  passives: [SkillId | null, SkillId | null, SkillId | null];
}

export type CosmeticSlot =
  | 'mask'
  | 'shirt'
  | 'pants'
  | 'shoes'
  | 'wings'
  | 'board'
  | 'parachute'
  | 'backpack'
  | 'entrance';

export type EntranceId = 'entrance_escarcha_glacial';

export interface EntrancePlaybackState {
  active: boolean;
  actorName: string;
  isFriend: boolean;
}

export type EmoteId =
  | 'ascenso_angelical'
  | 'booyah'
  | 'saludo'
  | 'cromatico_mp40'
  | 'abismo_cosmico_awm'
  | 'nieve_navidena'
  | 'regalo_festivo'
  | 'destello_ak47_navidad';

export interface CosmeticItemDef {
  id: string;
  name: string;
  slot: CosmeticSlot;
  color: string;
  accentColor?: string;
  priceGold?: number;
  priceDiamonds?: number;
  rarity: 'rare' | 'epic' | 'legendary';
  source: 'store' | 'luck';
  description: string;
}

export interface EquippedCosmetics {
  mask?: string | null;
  shirt?: string | null;
  pants?: string | null;
  shoes?: string | null;
  wings?: string | null;
  board?: string | null;
  parachute?: string | null;
  backpack?: string | null;
  entrance?: string | null;
}

export interface WeaponSkinDef {
  id: string;
  name: string;
  weaponId: WeaponId;
  primaryColor: string;
  accentColor: string;
  emissiveColor?: string;
  metalness?: number;
  roughness?: number;
  priceGold?: number;
  priceDiamonds?: number;
  rarity: 'rare' | 'epic' | 'legendary';
  source: 'store' | 'luck';
  isEvolutive?: boolean;
  previewImage?: string;
  description: string;
}

export type EquippedWeaponSkins = Partial<Record<WeaponId, string | null>>;

export interface InventoryRecord {
  id: string;
  name: string;
  category: string;
  source: 'luck' | 'store' | 'mail';
  rarity: 'rare' | 'epic' | 'legendary';
  weaponId?: WeaponId;
  weaponSkinId?: string;
  cosmeticId?: string;
}

export type MailCategory = 'update' | 'gift';

export type MailAttachment =
  | {
      kind: 'diamonds';
      amount: number;
      label: string;
    }
  | {
      kind: 'gold';
      amount: number;
      label: string;
    }
  | {
      kind: 'weapon_skin';
      weaponSkinId: string;
      weaponId: WeaponId;
      label: string;
    }
  | {
      kind: 'cosmetic';
      cosmeticId: string;
      label: string;
    }
  | {
      kind: 'emote';
      emoteId: EmoteId;
      label: string;
    };

export interface GameMailMessage {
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
  read: boolean;
  claimed: boolean;
}

export interface PlayerBadgesState {
  verified: boolean;
  moderator: boolean;
  owner: boolean;
}

export interface PlayerBanInfo {
  banned: boolean;
  reason: string;
  bannedAt?: number;
}

export type OwnerGrantCommand =
  | {
      seq: number;
      kind: 'diamonds_delta';
      amount: number;
    }
  | {
      seq: number;
      kind: 'gold_delta';
      amount: number;
    }
  | {
      seq: number;
      kind: 'set_rank';
      rankPoints?: number;
      clashStars?: number;
      level?: number;
    }
  | {
      seq: number;
      kind: 'grant_skin' | 'revoke_skin';
      weaponSkinId: string;
    }
  | {
      seq: number;
      kind: 'grant_cosmetic' | 'revoke_cosmetic';
      cosmeticId: string;
    }
  | {
      seq: number;
      kind: 'grant_emote' | 'revoke_emote';
      emoteId: EmoteId;
    }
  | {
      seq: number;
      kind: 'evo_tokens_delta';
      amount: number;
    }
  | {
      seq: number;
      kind: 'christmas_crates_delta';
      amount: number;
    }
  | {
      seq: number;
      kind: 'luck_tickets_delta';
      amount: number;
    };

export interface OwnerPlayerSnapshot {
  playerId: string;
  nickname: string;
  level: number;
  diamonds: number;
  gold: number;
  evoTokens?: number;
  christmasCrates?: number;
  luckTickets?: number;
  rankPoints: number;
  clashStars: number;
  ownedWeaponSkinIds: string[];
  ownedCosmeticIds: string[];
  ownedEmoteIds: EmoteId[];
  badges: PlayerBadgesState;
  ban: PlayerBanInfo;
  updatedAt: number;
}

export type PlayerExperienceLevel = 'novice' | 'intermediate' | 'veteran';

export interface PlayerProfile {
  playerId: string;
  nickname: string;
  level: number;
  xp: number;
  rankPoints: number;
  clashStars: number;
  gold: number;
  diamonds: number;
  booyahs: number;
  matches: number;
  totalKills: number;
  selectedCharacter: CharacterId;
  avatarId?: CharacterId | 'google' | 'facebook';
  signature?: string;
  favoriteWeapon: WeaponId;
  loadout: PlayerLoadout;
  luckObtainedIds?: string[];
  luckEliminatedIds?: string[];
  hasAngelWings?: boolean;
  ownedCosmeticIds?: string[];
  equippedCosmetics?: EquippedCosmetics;
  ownedWeaponSkinIds?: string[];
  equippedWeaponSkins?: EquippedWeaponSkins;
  ownedEmoteIds?: EmoteId[];
  equippedEmotes?: EmoteId[];
  ownedCharacterIds?: CharacterId[];
  selectedMap?: MapId;
  evoTokens?: number;
  evoLevels?: Record<string, number>;
  christmasCrates?: number;
  luckTickets?: number;
  christmasLuckSpins?: number;
  christmasLuckObtainedIds?: string[];
  claimedMissionIds?: string[];
  missionProgress?: {
    dayKey: string;
    weekKey: string;
    dailyMatches: number;
    dailyKills: number;
    dailyDamage: number;
    weeklyMatches: number;
    weeklyKills: number;
    weeklyWins: number;
    weeklyHeadshots: number;
  };
  skillLoadout?: SkillLoadout;
  linkedAccounts?: import('../lib/oauthClient').LinkedAccountsMap;
  inventoryItems?: InventoryRecord[];
  badges?: PlayerBadgesState;
  experienceLevel?: PlayerExperienceLevel;
  onboardingCompleted?: boolean;
  tutorialCompleted?: boolean;
}

export interface LiveOpsCustomEvoDef {
  id: string;
  name: string;
  weaponId: WeaponId;
  primaryColor: string;
  accentColor: string;
  emissiveColor: string;
  fireEffectLabel: string;
  killEffectLabel: string;
  emoteName: string;
  attributes: Array<{ label: string; delta: string; positive: boolean }>;
  levels: Array<{ level: number; title: string; detail: string; tokenCost: number }>;
  createdAt: number;
}

export interface LiveOpsLuckPrizeConfig {
  id: string;
  name: string;
  tier: 'legendary' | 'epic' | 'rare';
  weight: number;
  rewardDiamonds?: number;
  rewardGold?: number;
  rewardTokens?: number;
  rewardCrates?: number;
  rewardSkinId?: string;
  rewardCosmeticId?: string;
  rewardEmoteId?: EmoteId;
}

export interface LiveOpsLuckConfig {
  id: string;
  name: string;
  theme: CollabThemeId;
  diamondCost: number;
  ticketCost: number;
  pitySpins: number;
  active: boolean;
  prizes: LiveOpsLuckPrizeConfig[];
}

export interface LiveOpsMissionDef {
  id: string;
  period: 'daily' | 'weekly';
  title: string;
  goal: number;
  metric: 'matches' | 'kills' | 'damage' | 'wins' | 'headshots';
  rewardLabel: string;
  rewardTokens?: number;
  rewardCrates?: number;
  rewardDiamonds?: number;
  rewardGold?: number;
  rewardTickets?: number;
}

export interface LiveOpsEventDef {
  id: string;
  title: string;
  kind: 'event' | 'mission' | 'crate' | 'pass';
  description: string;
  rewardSummary: string;
  active: boolean;
  createdAt: number;
}

export interface LiveOpsCollabConfig {
  active: boolean;
  name: string;
  theme: CollabThemeId;
  decorateLobby: boolean;
  decorateMaps: boolean;
  musicEnabled: boolean;
  specialItemsSummary: string;
  updatedAt: number;
  updatedBy: string;
}

export interface LiveOpsSnapshot {
  collab: LiveOpsCollabConfig;
  luckRoyale: LiveOpsLuckConfig;
  customEvos: LiveOpsCustomEvoDef[];
  missions: LiveOpsMissionDef[];
  events: LiveOpsEventDef[];
  updatedAt: number;
}

export interface LiveOpsBundle {
  production: LiveOpsSnapshot;
  staging: LiveOpsSnapshot;
}

export interface PublicPlayerProfile {
  playerId: string;
  nickname: string;
  level: number;
  xp: number;
  rankPoints: number;
  clashStars: number;
  booyahs: number;
  matches: number;
  totalKills: number;
  selectedCharacter: CharacterId;
  avatarId?: CharacterId | 'google' | 'facebook';
  avatarUrl?: string;
  signature: string;
  favoriteWeapon: WeaponId;
  loadout: PlayerLoadout;
  ownedWeaponSkinIds: string[];
  equippedWeaponSkins: EquippedWeaponSkins;
  ownedCosmeticIds: string[];
  equippedCosmetics: EquippedCosmetics;
  ownedEmoteIds: EmoteId[];
  equippedEmotes: EmoteId[];
  skillLoadout: SkillLoadout;
  badges: PlayerBadgesState;
  banned: boolean;
  isOnline: boolean;
  lastSeenAt: number;
  createdAt?: number;
  friendCount: number;
}

export type FriendshipRelation =
  | 'self'
  | 'none'
  | 'friends'
  | 'outgoing_pending'
  | 'incoming_pending';

export interface FriendSummary {
  playerId: string;
  nickname: string;
  level: number;
  rankPoints: number;
  clashStars: number;
  selectedCharacter: CharacterId;
  avatarId?: CharacterId | 'google' | 'facebook';
  avatarUrl?: string;
  badges: PlayerBadgesState;
  isOnline: boolean;
  lastSeenAt: number;
  since: number;
}

export interface FriendRequestItem {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  otherPlayer: {
    playerId: string;
    nickname: string;
    level: number;
    rankPoints: number;
    selectedCharacter: CharacterId;
    avatarId?: CharacterId | 'google' | 'facebook';
    avatarUrl?: string;
    badges: PlayerBadgesState;
    isOnline: boolean;
  };
  createdAt: number;
}

export interface MatchInviteItem {
  id: string;
  fromPlayerId: string;
  toPlayerId: string;
  mode: GameMode;
  teamSize?: BrTeamSize;
  otherPlayer: {
    playerId: string;
    nickname: string;
    level: number;
    rankPoints: number;
    selectedCharacter: CharacterId;
    avatarId?: CharacterId | 'google' | 'facebook';
    avatarUrl?: string;
    badges: PlayerBadgesState;
    isOnline: boolean;
  };
  createdAt: number;
  expiresAt: number;
}

export interface SquadAllyConfig {
  playerId: string;
  nickname: string;
  selectedCharacter: CharacterId;
  favoriteWeapon?: WeaponId;
  equippedCosmetics?: EquippedCosmetics;
  equippedWeaponSkins?: EquippedWeaponSkins;
}

export interface SquadPartyMember extends SquadAllyConfig {
  level: number;
  rankPoints: number;
  avatarId?: CharacterId | 'google' | 'facebook';
  avatarUrl?: string;
  badges: PlayerBadgesState;
  isOnline: boolean;
  isLeader: boolean;
}

export interface SquadPartyActiveMatch {
  matchId: string;
  mode: GameMode;
  teamSize: BrTeamSize;
  startedAt: number;
}

export interface SquadPartyState {
  id: string;
  leaderId: string;
  teamSize: 'duo' | 'squad';
  maxMembers: 2 | 4;
  members: SquadPartyMember[];
  activeMatch?: SquadPartyActiveMatch | null;
}

export interface SocialStateResponse {
  playerId: string;
  friends: FriendSummary[];
  incomingFriendRequests: FriendRequestItem[];
  outgoingFriendRequests: FriendRequestItem[];
  incomingMatchInvites: MatchInviteItem[];
  outgoingMatchInvites: MatchInviteItem[];
  party?: SquadPartyState | null;
}

export interface PlayerLookupResponse {
  ok: boolean;
  error?: string;
  player?: PublicPlayerProfile;
  relation?: FriendshipRelation;
  friendRequestId?: string;
  outgoingInvite?: MatchInviteItem | null;
  incomingInvite?: MatchInviteItem | null;
}

export interface POIDef {
  name: string;
  x: number;
  z: number;
  radius: number;
}

export type ClashRoundPhase = 'buy' | 'combat' | 'round_end';

export type ClashShopCategory = 'PISTOL' | 'SMG' | 'SG' | 'AR' | 'SR' | 'GEAR';

export type ClashGearKind =
  | 'vest'
  | 'helmet'
  | 'repair_kit'
  | 'medkit'
  | 'gloo'
  | 'ep'
  | 'melee'
  | 'scope';

export interface ClashShopItemDef {
  id: string;
  category: ClashShopCategory;
  name: string;
  price: number;
  weaponId?: WeaponId;
  gearKind?: ClashGearKind;
  scopeId?: ScopeId;
  level?: number;
  amount?: number;
  subtitle?: string;
}

export interface ClashBuyResult {
  ok: boolean;
  message: string;
}

export interface ClashArenaDef {
  name: string;
  cx: number;
  cz: number;
  halfSpan: number;
}

export interface ClashRoundHud {
  phase: ClashRoundPhase;
  timerSec: number;
  cash: number;
  arenaName: string;
  maxWins: number;
  allyAlive: number;
  enemyAlive: number;
  allyTotal: number;
  enemyTotal: number;
  fightBannerActive: boolean;
  lastReward: { amount: number; label: string; time: number } | null;
}

export type BrVendingCategory = 'REVIVE' | 'SMG' | 'SG' | 'AR' | 'SR' | 'GEAR';

export type BrVendingGearKind =
  | 'medkit'
  | 'gloo'
  | 'ammo'
  | 'vest'
  | 'helmet'
  | 'repair_kit'
  | 'ep'
  | 'uav'
  | 'skill_charge'
  | 'melee'
  | 'scope';

export interface BrShopItemDef {
  id: string;
  category: Exclude<BrVendingCategory, 'REVIVE'>;
  name: string;
  price: number;
  weaponId?: WeaponId;
  gearKind?: BrVendingGearKind;
  scopeId?: ScopeId;
  level?: number;
  amount?: number;
  subtitle?: string;
}

export interface BrVendingSpotDef {
  id: string;
  name: string;
  x: number;
  z: number;
}

export interface BrVendingNearbyInfo {
  id: string;
  name: string;
  distance: number;
}

export interface BrVendingMarkerInfo {
  id: string;
  name: string;
  screenX: number;
  screenY: number;
  distance: number;
  inRange: boolean;
}

export interface BrVendingFallenAlly {
  id: string;
  name: string;
  slotNumber: number;
  color: string;
  knocked: boolean;
}

export interface BrVendingHud {
  coins: number;
  reviveCost: number;
  nearby: BrVendingNearbyInfo | null;
  markers: BrVendingMarkerInfo[];
  lastCoinEvent: { amount: number; label: string; time: number } | null;
  reviveBanner: { allyName: string; droppedByParachute: boolean; time: number } | null;
  fallenAllies: BrVendingFallenAlly[];
  hasActiveSkill: boolean;
}

