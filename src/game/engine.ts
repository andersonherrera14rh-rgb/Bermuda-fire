import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BOT_NAMES,
  BR_ASSIST_COINS,
  BR_KILL_COINS,
  BR_MAX_COINS,
  BR_MAX_GLOO,
  BR_MAX_MEDKITS,
  BR_REVIVE_COST,
  BR_SHOP_ITEMS,
  BR_START_COINS,
  BR_TEAM_SIZE_META,
  BR_UAV_DURATION_MS,
  BR_UAV_MAX_TARGETS,
  BR_VENDING_MARKER_RANGE,
  BR_VENDING_RANGE,
  BR_VENDING_SPOTS,
  canEquipScope,
  CHARACTERS,
  CLASH_ARENAS,
  CLASH_ASSIST_REWARD,
  CLASH_BUY_DURATION_SEC,
  CLASH_COMBAT_DURATION_SEC,
  CLASH_KILL_REWARD,
  CLASH_LOSS_REWARDS,
  CLASH_MAX_CASH,
  CLASH_MAX_GLOO,
  CLASH_MAX_MEDKITS,
  CLASH_MAX_WINS,
  CLASH_SHOP_ITEMS,
  CLASH_START_CASH,
  CLASH_VEST_MAX_HP,
  CLASH_WIN_REWARD,
  DEFAULT_KEYBINDS,
  DEFAULT_PROFILE,
  EQUIPPABLE_WEAPONS,
  getDefaultScopeForWeapon,
  LOOTABLE_SCOPES,
  MAP_DEFS,
  MAP_HALF_SIZE,
  MAP_POIS,
  resolveSlotScope,
  SCOPE_BAG_MAX,
  SCOPES,
  SKILLS_CATALOG,
  SQUAD_SLOT_COLORS,
  WEAPON_SKINS,
  WEAPONS,
} from './constants';
import {
  animateCharacterRig,
  animateDropPlane,
  buildBermudaIsland,
  buildBlackHoleKillEffect,
  buildCharacterRig,
  buildChromaticKillEffect,
  buildDropPlane,
  buildFinisherKillEffect,
  buildGlooWallMesh,
  buildLobbyArena,
  buildScopeMesh,
  buildScopePickupLabelSprite,
  buildSmokeCloudMesh,
  buildVendingMachineMesh,
  buildWeaponMesh,
  CharacterRig,
  ChromaticKillEffectHandle,
  ColliderBox,
  getTerrainHeight,
  LobbyArenaBuildResult,
} from './models';
import {
  createContactShadowTexture,
  createContainerTexture,
  createCrateTexture,
  createGrassTerrainTexture,
  createPortalVortexTexture,
  createRoadTexture,
  createSunsetArenaSkyTexture,
  createWallConcreteTexture,
} from './textures';
import {
  ActiveFinisherInfo,
  AllyMarkerInfo,
  BrDropHud,
  BrTeamSize,
  BrVendingMarkerInfo,
  CharacterId,
  ClashBuyResult,
  ClashRoundPhase,
  CombatBannerInfo,
  DownedMarkerInfo,
  EmoteId,
  EntranceId,
  EntrancePlaybackState,
  EquippedCosmetics,
  EquippedWeaponSkins,
  FinishTargetInfo,
  FloatingDamage,
  CollabThemeId,
  GameMode,
  GameSettings,
  HudSnapshot,
  KillFeedEntry,
  LootItem,
  MapId,
  MatchPhase,
  MatchResultPlayerRow,
  MinimapActor,
  PlayerLoadout,
  ScopeBagEntry,
  ScopeId,
  ScopeTargetMarker,
  ScopeToast,
  SkillId,
  SkillLoadout,
  SquadAllyConfig,
  SquadMemberHud,
  WeaponId,
  WeaponSkinDef,
  WeaponSlotState,
} from './types';
import { soundEngine } from './audio';
import { AntiCheatGuard } from './antiCheat';
import {
  createGlacialEntranceRig,
  ENTRANCE_DURATION_SEC,
  GlacialEntranceHandle,
  resetRigAfterEntrance,
  updateGlacialEntrance,
} from './entrances';
import {
  animateEvoWeaponMesh,
  buildEvoHitImpact,
  buildEvoMuzzleFlash,
  buildEvoShowcasePedestal,
  buildEvoTracerGroup,
  disposeEvoObject3D,
  EVO_WEAPON_META,
  EvoSkinId,
  EvoTransientVfxHandle,
  getEvoLevelForSkin,
  isEvoSkinId,
} from './evoWeapons';
import {
  buildLobbyThemeDecor,
  buildMapThemeDecor,
  ThemeDecorHandle,
} from './themeDecor';

// Module-scope reusable math temporaries (zero GC in tick loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camGoal = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _projHead = new THREE.Vector3();
const _ray = new THREE.Raycaster();
const _skyDay = new THREE.Color('#8dc7ee');
const _skyNight = new THREE.Color('#07101f');
const _fogDay = new THREE.Color('#9ad0f2');
const _fogNight = new THREE.Color('#0a1529');
const _fogNv = new THREE.Color('#143320');
const _hemiDay = new THREE.Color('#bfe4ff');
const _hemiNight = new THREE.Color('#27406b');
const _hemiNv = new THREE.Color('#a7f3d0');
const _hemiGndDay = new THREE.Color('#6a5b44');
const _hemiGndNight = new THREE.Color('#111827');
const _hemiGndNv = new THREE.Color('#1f4d31');
const _sunDay = new THREE.Color('#fff2d6');
const _sunNight = new THREE.Color('#7aa2d6');
const CLASH_SPAWN_HALF_X = 11;
const CLASH_SPAWN_HALF_Z = 6;

const FINISH_RANGE = 3.6;
const FINISH_MAX_DY = 2.2;
const FINISHER_DURATION_MS = 1050;
const FINISHER_IMPACT_P = 0.48;
const FINISHER_KILL_P = 0.56;
const KNOCK_GRACE_MS = 850;

interface BotEntity {
  id: string;
  name: string;
  team: 'enemy' | 'ally';
  squadId: string;
  squadSlot: number;
  squadColor: string;
  charId: CharacterId;
  rig: CharacterRig;
  shadowMesh: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  vy: number;
  yaw: number;
  hp: number;
  maxHp: number;
  vestHp: number;
  alive: boolean;
  weaponId: WeaponId;
  state: 'riding_plane' | 'skydiving' | 'parachute' | 'roam' | 'combat' | 'heal';
  targetX: number;
  targetZ: number;
  nextDecisionTime: number;
  lastShotTime: number;
  lastFiringTime: number;
  markedUntil: number;
  glooCooldown: number;
  recoilKick: number;
  glideVx: number;
  glideVz: number;
  planeJumpAt: number;
  dropTargetX: number;
  dropTargetZ: number;
  joinedAtSec: number;
  playerDamageDealt: number;
  knocked: boolean;
  knockedAt: number;
  bleedHp: number;
  maxBleedHp: number;
  knockedBy: string | null;
  knockedByPlayer: boolean;
  knockedWeapon: string;
  knockedHeadshot: boolean;
  beingFinished: boolean;
  downedRingMesh: THREE.Mesh;
}

interface GlooEntity {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  spawnedAt: number;
  collider: ColliderBox;
}

interface LootEntity {
  item: LootItem;
  mesh: THREE.Group;
  spinTarget?: THREE.Object3D;
  baseY?: number;
  phase?: number;
}

interface TracerEntity {
  line: THREE.Line;
  expiresAt: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onFloatingDamage: (dmg: FloatingDamage) => void;
  onMatchEnd: (result: {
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
    resultsTable: MatchResultPlayerRow[];
  }) => void;
  onEntranceStateChange?: (state: EntrancePlaybackState | null) => void;
}

export class BattleRoyaleEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private isSoftwareGl = false;

  private colliders: ColliderBox[] = [];
  private wallMeshes: THREE.Object3D[] = [];
  private spawnPoints: THREE.Vector3[] = [];
  private contactShadowTex!: THREE.CanvasTexture;

  private playerRig!: CharacterRig;
  private playerShadow!: THREE.Mesh;
  private lobbyArena!: LobbyArenaBuildResult;
  private hemiLight!: THREE.HemisphereLight;
  private alokAuraMesh!: THREE.Mesh;
  private dropPlane!: THREE.Group;
  private zoneMesh!: THREE.Mesh;
  private clashBarrierGroup!: THREE.Group;
  private clashAllyBarrier!: THREE.Group;
  private clashEnemyBarrier!: THREE.Group;
  private clashBarrierMats: THREE.MeshBasicMaterial[] = [];
  private airdropMesh: THREE.Group | null = null;
  private airdropDropped = false;
  private firstPerson = false;

  private bots: BotEntity[] = [];
  private gloos: GlooEntity[] = [];
  private loots: LootEntity[] = [];
  private smokeClouds: THREE.Group[] = [];
  private pendingScopeRespawns: Array<{ at: number; scopeId: ScopeId; x: number; z: number; id: string }> = [];
  private scopeBag: ScopeBagEntry[] = [];
  private scopeToast: ScopeToast | null = null;
  private scopeUidSeq = 1;
  private isNightMode = false;
  private activeCanvasFilter = '';
  private vendingMachines: Array<{
    id: string;
    name: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    mesh: THREE.Group;
    collider: ColliderBox;
    ringMesh: THREE.Object3D | null;
  }> = [];
  private tracers: TracerEntity[] = [];
  private killEffects: Array<{
    handle: ChromaticKillEffectHandle;
    startedAt: number;
    duration: number;
  }> = [];
  private evoVfxEffects: Array<{
    handle: EvoTransientVfxHandle;
    startedAt: number;
    duration: number;
  }> = [];
  private evoShowcaseGroup: THREE.Group | null = null;
  private evoShowcasePedestal: THREE.Group | null = null;
  private evoShowcaseWeapon: THREE.Group | null = null;
  private evoShowcasePivot: THREE.Group | null = null;
  private evoShowcaseSkinId: EvoSkinId | null = null;
  private evoShowcaseLevel = 7;
  private evoShowcaseYaw = Math.PI * 0.42;
  private evoShowcaseRecoil = 0;
  private evoShowcaseAutoSpinResumeAt = 0;
  private killFeed: KillFeedEntry[] = [];

  private settings: GameSettings;
  private selectedChar: CharacterId = 'kelly';
  private lobbyWeapon: WeaponId = 'm4a1';
  private loadout: PlayerLoadout;
  private equippedCosmetics: EquippedCosmetics = {};
  private equippedWeaponSkins: EquippedWeaponSkins = {};
  private evoLevels: Record<string, number> = {};
  private currentMapId: MapId = 'bermuda';
  private collabTheme: CollabThemeId = 'navidad';
  private collabDecorateLobby = true;
  private collabDecorateMaps = true;
  private lobbyDecorHandle: ThemeDecorHandle | null = null;
  private mapDecorHandle: ThemeDecorHandle | null = null;
  private playerEliminatedRows: MatchResultPlayerRow[] = [];
  private skillLoadout: SkillLoadout = {
    active: DEFAULT_PROFILE.skillLoadout?.active ?? 'alok_sonido',
    passives: [
      DEFAULT_PROFILE.skillLoadout?.passives[0] ?? 'kelly_carrera',
      DEFAULT_PROFILE.skillLoadout?.passives[1] ?? 'hayato_bushido',
      DEFAULT_PROFILE.skillLoadout?.passives[2] ?? 'moco_ojo',
    ],
  };
  private lobbyOrbitYaw = 0.06;
  private lobbyOrbitYawCur = 0.06;
  private lobbyOrbitPitch = 0;
  private lobbyOrbitPitchCur = 0;
  private lobbyEmoteOrbitReturn = false;
  private emoteLockedYaw = 0;
  private emoteCamYaw = 0;
  private emoteCamYawCur = 0;
  private emoteCamPitch = 0;
  private emoteCamPitchCur = 0;
  private emoteCamReturnActive = false;
  private lobbyFocus: 'lobby' | 'luck' | 'evo' = 'lobby';
  private lobbyTeamPreview: {
    size: BrTeamSize;
    enabled: boolean;
    allies: SquadAllyConfig[];
  } = {
    size: 'solo',
    enabled: true,
    allies: [],
  };
  private lobbySquadSig = '';
  private lobbySquadRigs: Array<{
    playerId: string;
    rig: CharacterRig;
    shadow: THREE.Mesh;
    weaponId: WeaponId;
    phaseOffset: number;
    slotYaw: number;
  }> = [];
  private hasAngelWings = false;
  private activeEmote: { id: EmoteId; startedAt: number; endsAt: number } | null = null;
  private glacialEntrance: GlacialEntranceHandle | null = null;
  private activeEntrance: {
    id: EntranceId;
    startedAt: number;
    durationSec: number;
    isFriend: boolean;
    allyPlayerId: string | null;
    actorName: string;
    friendRig: CharacterRig | null;
    friendHasWings: boolean;
  } | null = null;
  private activeFinisher: {
    targetId: string;
    targetName: string;
    targetX: number;
    targetY: number;
    targetZ: number;
    startedAt: number;
    duration: number;
    impactDone: boolean;
    killDone: boolean;
    useFirearm: boolean;
    weaponId: WeaponId;
    weaponName: string;
  } | null = null;
  private combatBanner: CombatBannerInfo | null = null;

  // Match state
  private phase: MatchPhase = 'lobby';
  private mode: GameMode = 'br_bermuda';
  private brTeamSize: BrTeamSize = 'solo';
  private brAllies: SquadAllyConfig[] = [];
  private matchStartTime = 0;
  private elapsedMatchSec = 0;
  private hudEmitAccum = 0;

  // Player state
  private px = 0;
  private py = 0;
  private pz = 14;
  private pvy = 0;
  private pyaw = Math.PI;
  private ppitch = 0.12;
  private onGround = true;
  private hp = 200;
  private maxHp = 200;
  private ep = 50;
  private maxEp = 200;
  private vestLevel = 0;
  private vestHp = 0;
  private helmetLevel = 0;
  private medkits = 2;
  private glooWalls = 2;
  private activeSlot: 0 | 1 | 2 = 2;
  private slots: [WeaponSlotState | null, WeaponSlotState | null, WeaponSlotState] = [
    null,
    null,
    { weaponId: 'fists', magAmmo: 1, reserveAmmo: 0 },
  ];
  private kills = 0;
  private assists = 0;
  private damageDealt = 0;
  private headshots = 0;
  private isReloading = false;
  private reloadEndTime = 0;
  private isHealing = false;
  private healEndTime = 0;
  private isAds = false;
  private isCrouching = false;
  private isFiring = false;
  private lastFireTime = 0;
  private fireThirdPersonUntil = 0;
  private recoilKick = 0;
  private footstepAccum = 0;
  private skillCooldownEnd = 0;
  private skillActiveEnd = 0;
  private hitDirectionDeg: number | null = null;
  private hitDirectionTime = 0;
  private lastHitmarker: { headshot: boolean; time: number } | null = null;
  private matchRankGain = 0;
  private awardedDamagePoints = 0;
  private lastRankEvent: { amount: number; label: string; time: number } | null = null;
  private antiCheat = new AntiCheatGuard();

  // Plane & Zone
  private readonly brWaitTotalSec = 40;
  private brPlaneStage: 'waiting' | 'flying' = 'waiting';
  private brWaitLeftSec = 0;
  private brJoinedCount = 1;
  private brTargetPlayers = 30;
  private brLastCountdownTick = -1;
  private brLastWaitEmitSec = -1;
  private brLastJoinedEmit = -1;
  private brWaitOrbitAngle = 0;
  private brPlaneRampOpen = 0;
  private brTaglineBannerUntil = 0;
  private brPlaneHeadingRad = 0;
  private brPlaneWasActive = false;
  private planeProgress = 0;
  private planeStart = new THREE.Vector3(-300, 118, -145);
  private planeEnd = new THREE.Vector3(300, 118, 145);
  private zonePhase = 1;
  private zoneTimerSec = 28;
  private zoneShrinking = false;
  private zoneCenter = { x: 0, z: 0 };
  private zoneRadius = 350;
  private nextZoneCenter = { x: 0, z: 0 };
  private nextZoneRadius = 195;
  private lastZoneDamageTime = 0;

  // Clash Squad
  private squadScore = { ally: 0, enemy: 0, round: 1 };
  private roundResetAt = 0;
  private roundWinner: 'ally' | 'enemy' | null = null;
  private roundReason: string | null = null;
  private clashPhase: ClashRoundPhase = 'combat';
  private clashPhaseTimerSec = 0;
  private clashCash = CLASH_START_CASH;
  private clashLossStreak = 0;
  private clashSurvivedPrevRound = false;
  private clashArenaName = CLASH_ARENAS[0].name;
  private clashArenaCenter = { x: 0, z: 0 };
  private clashAllySpawn = { x: 0, z: 30 };
  private clashEnemySpawn = { x: 0, z: -30 };
  private clashFightBannerUntil = 0;
  private clashLastReward: { amount: number; label: string; time: number } | null = null;
  private brCoins = BR_START_COINS;
  private brLastCoinEvent: { amount: number; label: string; time: number } | null = null;
  private brReviveBanner: { allyName: string; droppedByParachute: boolean; time: number } | null = null;
  private spectatingBotId: string | null = null;

  // Input state
  private keys: Record<string, boolean> = {};
  private moveAxis = { x: 0, y: 0 }; // x: -1..1 right, y: -1..1 forward
  private sprintLocked = false;

  private frameId = 0;
  private disposed = false;
  private clock = new THREE.Clock();
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    initialChar: CharacterId,
    initialWeapon: WeaponId,
    initialLoadout: PlayerLoadout,
    settings: GameSettings,
    callbacks: EngineCallbacks,
    initialCosmetics: EquippedCosmetics = {},
    initialWeaponSkins: EquippedWeaponSkins = {}
  ) {
    this.container = container;
    this.selectedChar = initialChar;
    this.lobbyWeapon = initialWeapon;
    this.loadout = { ...initialLoadout };
    this.equippedCosmetics = { ...initialCosmetics };
    this.equippedWeaponSkins = { ...initialWeaponSkins };
    this.hasAngelWings = Boolean(initialCosmetics.wings);
    this.settings = { ...settings };
    this.callbacks = callbacks;

    this.initScene();
    this.bindInput();
    this.enterLobby();
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  }

  private initScene() {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'suave',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl
        ? 1
        : this.settings.graphicsQuality === 'ultra'
          ? Math.min(window.devicePixelRatio, 2)
          : Math.min(window.devicePixelRatio, 1.5)
    );
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'suave';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#8dc7ee');
    this.scene.fog = new THREE.FogExp2('#9ad0f2', 0.0024);

    this.camera = new THREE.PerspectiveCamera(
      58,
      Math.max(1, this.container.clientWidth) / Math.max(1, this.container.clientHeight),
      0.2,
      840
    );

    // Procedural Studio IBL
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Warm sun + cool hemisphere
    this.hemiLight = new THREE.HemisphereLight('#bfe4ff', '#6a5b44', 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d6', 1.65);
    this.sunLight.position.set(70, 110, 55);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 65;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.contactShadowTex = createContactShadowTexture();

    const island = buildBermudaIsland(this.scene, {
      grass: createGrassTerrainTexture(maxAniso),
      road: createRoadTexture(maxAniso),
      wallWarm: createWallConcreteTexture('#d6c6ae', maxAniso),
      wallCool: createWallConcreteTexture('#b6c2cf', maxAniso),
      containerRed: createContainerTexture('#b91c1c', maxAniso),
      containerBlue: createContainerTexture('#1d4ed8', maxAniso),
      crate: createCrateTexture(maxAniso),
    });
    this.colliders = island.colliders;
    this.wallMeshes = island.wallMeshes;
    this.spawnPoints = island.spawnPoints;

    // Drop Plane
    this.dropPlane = buildDropPlane();
    this.dropPlane.visible = false;
    this.scene.add(this.dropPlane);

    // Safe Zone Cylinder Wall
    const zoneGeo = new THREE.CylinderGeometry(1, 1, 90, 48, 1, true);
    const zoneMat = new THREE.MeshBasicMaterial({
      color: '#3b82f6',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.zoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
    this.zoneMesh.visible = false;
    this.scene.add(this.zoneMesh);

    // Alok healing aura ring
    this.alokAuraMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.1, 32),
      new THREE.MeshBasicMaterial({
        color: '#06b6d4',
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.alokAuraMesh.rotation.x = -Math.PI / 2;
    this.alokAuraMesh.visible = false;
    this.scene.add(this.alokAuraMesh);

    // Clash Squad Buy-Phase Protective Spawn Barriers
    this.buildClashBarrierGroup();

    // 3D Futuristic Stadium Lobby Arena + Portal + Pug Pet
    this.lobbyArena = buildLobbyArena(
      createPortalVortexTexture(),
      createSunsetArenaSkyTexture()
    );
    this.lobbyArena.group.position.set(0, getTerrainHeight(0, 14), 14);
    this.scene.add(this.lobbyArena.group);

    this.rebuildPlayerRig(this.selectedChar, this.lobbyWeapon);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private getEquippedSkinDef(weaponId: WeaponId): WeaponSkinDef | undefined {
    const skinId = this.equippedWeaponSkins[weaponId];
    if (!skinId) return undefined;
    return WEAPON_SKINS.find((s) => s.id === skinId && s.weaponId === weaponId);
  }

  private getDefaultMeleeWeapon(): WeaponId {
    const meleeIds: WeaponId[] = ['katana', 'scythe', 'machete', 'bat', 'cuchillo', 'pan'];
    for (const candidate of [this.lobbyWeapon, this.loadout.primary, this.loadout.secondary]) {
      if (candidate && meleeIds.includes(candidate)) {
        return candidate;
      }
    }
    if (this.equippedWeaponSkins.cuchillo) {
      return 'cuchillo';
    }
    return 'pan';
  }

  private rebuildPlayerRig(charId: CharacterId, weaponId: WeaponId) {
    if (this.playerRig) {
      this.scene.remove(this.playerRig.root);
    }
    if (this.playerShadow) {
      this.scene.remove(this.playerShadow);
    }
    this.playerRig = buildCharacterRig(
      CHARACTERS[charId],
      weaponId,
      false,
      this.equippedCosmetics,
      this.equippedWeaponSkins
    );
    this.playerRig.vestMesh.visible = this.phase !== 'lobby' && this.vestLevel > 0;
    this.playerRig.angelWings.visible =
      Boolean(this.equippedCosmetics.wings) ||
      (this.phase === 'lobby' && this.lobbyFocus === 'luck');
    this.scene.add(this.playerRig.root);

    this.playerShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.15, 1.15),
      new THREE.MeshBasicMaterial({
        map: this.contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.playerShadow);
  }

  private getEvoLevelForWeapon(weaponId: WeaponId): number {
    const skin = this.getEquippedSkinDef(weaponId);
    if (!skin || !isEvoSkinId(skin.id)) return 1;
    return getEvoLevelForSkin(skin.id, this.evoLevels);
  }

  public setEvoLevels(levels: Record<string, number>) {
    this.evoLevels = { ...levels };
    if (this.phase === 'lobby') {
      this.rebuildPlayerRig(this.selectedChar, this.lobbyWeapon);
    } else if (this.phase === 'combat') {
      const wep = this.slots[this.activeSlot];
      if (wep) {
        this.setPlayerEquippedMesh(wep.weaponId, wep.scope);
      }
    }
  }

  public setSelectedMap(mapId: MapId) {
    if (!MAP_DEFS[mapId]) return;
    this.currentMapId = mapId;
    if (this.phase !== 'lobby') {
      this.applyMatchLighting(0, true);
      this.rebuildMapThemeDecor();
    }
  }

  public setCollabTheme(
    theme: CollabThemeId,
    decorateLobby: boolean,
    decorateMaps: boolean
  ) {
    this.collabTheme = theme;
    this.collabDecorateLobby = decorateLobby;
    this.collabDecorateMaps = decorateMaps;
    this.rebuildLobbyThemeDecor();
    this.rebuildMapThemeDecor();
  }

  private rebuildLobbyThemeDecor() {
    if (this.lobbyDecorHandle) {
      this.scene.remove(this.lobbyDecorHandle.group);
      this.lobbyDecorHandle.dispose();
      this.lobbyDecorHandle = null;
    }
    if (!this.collabDecorateLobby || this.collabTheme === 'none') return;
    this.lobbyDecorHandle = buildLobbyThemeDecor(this.collabTheme);
    this.lobbyDecorHandle.group.visible = this.phase === 'lobby';
    this.scene.add(this.lobbyDecorHandle.group);
  }

  private rebuildMapThemeDecor() {
    if (this.mapDecorHandle) {
      this.scene.remove(this.mapDecorHandle.group);
      this.mapDecorHandle.dispose();
      this.mapDecorHandle = null;
    }
    if (!this.collabDecorateMaps || this.collabTheme === 'none' || this.phase === 'lobby') return;
    const pois = MAP_DEFS[this.currentMapId]?.pois ?? MAP_POIS;
    this.mapDecorHandle = buildMapThemeDecor(this.collabTheme, pois, getTerrainHeight);
    this.scene.add(this.mapDecorHandle.group);
  }

  private setPlayerEquippedMesh(weaponId: WeaponId, scopeOverride?: ScopeId) {
    if (!this.playerRig) return;
    while (this.playerRig.weaponSocket.children.length > 0) {
      this.playerRig.weaponSocket.remove(this.playerRig.weaponSocket.children[0]);
    }
    const activeSlotObj = this.phase === 'lobby' ? null : this.slots[this.activeSlot];
    const attachedScope =
      scopeOverride ??
      (activeSlotObj && activeSlotObj.weaponId === weaponId ? activeSlotObj.scope : undefined);
    const evoLv = this.getEvoLevelForWeapon(weaponId);
    this.playerRig.weaponSocket.add(
      buildWeaponMesh(weaponId, this.getEquippedSkinDef(weaponId), evoLv, attachedScope)
    );
  }

  public updateSettings(next: GameSettings) {
    this.settings = { ...next };
    soundEngine.setEnabled(next.soundEnabled);
    if (this.renderer) {
      this.renderer.setPixelRatio(
        this.isSoftwareGl
          ? 1
          : next.graphicsQuality === 'ultra'
            ? Math.min(window.devicePixelRatio, 2)
            : Math.min(window.devicePixelRatio, 1.5)
      );
      this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.graphicsQuality !== 'suave';
    }
  }

  public setLobbyLoadout(charId: CharacterId, weaponId: WeaponId) {
    this.selectedChar = charId;
    this.lobbyWeapon = weaponId;
    if (this.phase === 'lobby') {
      this.rebuildPlayerRig(charId, weaponId);
      this.syncLobbySquadRigs();
    }
  }

  public setPlayerLoadout(loadout: PlayerLoadout) {
    this.loadout = { ...loadout };
  }

  public setSkillLoadout(loadout: SkillLoadout) {
    this.skillLoadout = {
      active: loadout.active ?? null,
      passives: [
        loadout.passives[0] ?? null,
        loadout.passives[1] ?? null,
        loadout.passives[2] ?? null,
      ],
    };
  }

  private hasPassiveSkill(id: SkillId): boolean {
    return this.skillLoadout.passives.includes(id);
  }

  private pushScopeToast(label: string, scopeId: ScopeId) {
    this.scopeToast = { label, scopeId, time: performance.now() };
  }

  private stashScopeInBag(scopeId: ScopeId): boolean {
    if (scopeId === 'red_dot' || !SCOPES[scopeId]?.lootable) return false;
    if (this.scopeBag.length >= SCOPE_BAG_MAX) return false;
    this.scopeBag.push({ uid: `sc_${this.scopeUidSeq++}`, scopeId });
    return true;
  }

  private dropScopeOnGround(scopeId: ScopeId) {
    const def = SCOPES[scopeId];
    if (!def || !def.lootable) return;
    const ang = Math.random() * Math.PI * 2;
    const dx = THREE.MathUtils.clamp(this.px + Math.cos(ang) * 1.15, -MAP_HALF_SIZE + 14, MAP_HALF_SIZE - 14);
    const dz = THREE.MathUtils.clamp(this.pz + Math.sin(ang) * 1.15, -MAP_HALF_SIZE + 14, MAP_HALF_SIZE - 14);
    this.createLootDrop({
      id: `scope_drop_${this.scopeUidSeq++}_${Date.now()}`,
      type: 'scope',
      scopeId,
      amount: 1,
      x: dx,
      y: getTerrainHeight(dx, dz),
      z: dz,
      label: def.name,
    });
  }

  private createWeaponSlot(
    weaponId: WeaponId,
    reserveMult: number,
    replacedSlot?: WeaponSlotState | null
  ): WeaponSlotState {
    const def = WEAPONS[weaponId];
    const defaultScope = getDefaultScopeForWeapon(weaponId);
    let scope: ScopeId | undefined = defaultScope;

    if (replacedSlot && replacedSlot.scope && replacedSlot.scope !== 'red_dot') {
      const prevDefault = getDefaultScopeForWeapon(replacedSlot.weaponId);
      const prevWasLooted = replacedSlot.scope !== prevDefault;
      if (prevWasLooted && canEquipScope(weaponId, replacedSlot.scope)) {
        const prevTier = SCOPES[replacedSlot.scope]?.tier ?? 0;
        const newDefaultTier = defaultScope ? SCOPES[defaultScope]?.tier ?? 0 : 0;
        if (prevTier > newDefaultTier) {
          scope = replacedSlot.scope;
        } else if (!this.stashScopeInBag(replacedSlot.scope)) {
          this.dropScopeOnGround(replacedSlot.scope);
        }
      } else if (prevWasLooted) {
        if (!this.stashScopeInBag(replacedSlot.scope)) {
          this.dropScopeOnGround(replacedSlot.scope);
        }
      }
    }

    // If a higher-tier compatible scope is waiting in the backpack (e.g. picked up before grabbing a gun), auto-attach it
    if (def.category !== 'MELEE' && this.scopeBag.length > 0) {
      const currentTier = scope ? SCOPES[scope]?.tier ?? 0 : 0;
      let bestIdx = -1;
      let bestTier = currentTier;
      for (let i = 0; i < this.scopeBag.length; i++) {
        const entry = this.scopeBag[i];
        if (!canEquipScope(weaponId, entry.scopeId)) continue;
        const t = SCOPES[entry.scopeId]?.tier ?? 0;
        if (t > bestTier) {
          bestTier = t;
          bestIdx = i;
        }
      }
      if (bestIdx !== -1) {
        const [taken] = this.scopeBag.splice(bestIdx, 1);
        const prevDefault = defaultScope;
        if (scope && scope !== 'red_dot' && scope !== prevDefault) {
          if (!this.stashScopeInBag(scope)) {
            this.dropScopeOnGround(scope);
          }
        }
        scope = taken.scopeId;
        this.pushScopeToast(`${SCOPES[taken.scopeId].name} equipada en ${def.name}`, taken.scopeId);
      }
    }

    return {
      weaponId,
      magAmmo: def.magSize,
      reserveAmmo: def.magSize * reserveMult,
      ...(scope ? { scope } : {}),
    };
  }

  private shouldAutoPickupScope(scopeId: ScopeId, itemId: string): boolean {
    if (itemId.startsWith('scope_drop_')) return false;
    const incoming = SCOPES[scopeId];
    if (!incoming || !incoming.lootable || incoming.tier > 3) return false;
    let hasEmptyFirearmSlot = false;
    for (const idx of [0, 1] as const) {
      const slot = this.slots[idx];
      if (!slot) {
        hasEmptyFirearmSlot = true;
        continue;
      }
      if (!canEquipScope(slot.weaponId, scopeId)) continue;
      const cur = SCOPES[resolveSlotScope(slot)];
      if (cur.tier < 3 && incoming.tier > cur.tier) return true;
    }
    // Right after landing with an empty gun slot, auto-collect 1 copy of each standard scope (2x/4x/6x) into the bag
    if (
      hasEmptyFirearmSlot &&
      this.scopeBag.length < SCOPE_BAG_MAX &&
      !this.scopeBag.some((e) => e.scopeId === scopeId)
    ) {
      return true;
    }
    return false;
  }

  private attachScopeToSlot(slotIdx: 0 | 1, scopeId: ScopeId) {
    const slot = this.slots[slotIdx];
    if (!slot || !canEquipScope(slot.weaponId, scopeId)) return;
    const prevScope = slot.scope;
    const defaultScope = getDefaultScopeForWeapon(slot.weaponId);
    if (prevScope && prevScope !== 'red_dot' && prevScope !== defaultScope && prevScope !== scopeId) {
      if (!this.stashScopeInBag(prevScope)) {
        this.dropScopeOnGround(prevScope);
      }
    }
    slot.scope = scopeId;
    if (this.phase === 'combat' && this.activeSlot === slotIdx) {
      this.setPlayerEquippedMesh(slot.weaponId, scopeId);
    }
  }

  private acquireScope(
    scopeId: ScopeId,
    manual: boolean,
    preferredSlot?: 0 | 1
  ): { ok: boolean; message: string } {
    const scDef = SCOPES[scopeId];
    if (!scDef || !scDef.lootable) {
      return { ok: false, message: 'Mira no disponible' };
    }
    const order: Array<0 | 1> =
      preferredSlot !== undefined ? [preferredSlot] : this.activeSlot === 1 ? [1, 0] : [0, 1];

    // Prefer equipping directly onto a compatible slot when it's an upgrade or explicitly targeted
    for (const idx of order) {
      const slot = this.slots[idx];
      if (!slot || !canEquipScope(slot.weaponId, scopeId)) continue;
      const curId = resolveSlotScope(slot);
      if (curId === scopeId) continue;
      const curTier = SCOPES[curId]?.tier ?? 0;
      const shouldEquip =
        preferredSlot !== undefined ||
        scDef.tier > curTier ||
        (manual && scDef.tier === 4 && curTier === 4 && idx === this.activeSlot);
      if (shouldEquip) {
        this.attachScopeToSlot(idx, scopeId);
        const msg = `${scDef.name} equipada en ${WEAPONS[slot.weaponId].name}`;
        this.pushScopeToast(msg, scopeId);
        return { ok: true, message: msg };
      }
    }

    // Otherwise stash into the player's scope backpack for manual assignment
    if (this.stashScopeInBag(scopeId)) {
      const msg = `${scDef.name} guardada en mochila`;
      this.pushScopeToast(msg, scopeId);
      return { ok: true, message: msg };
    }

    return { ok: false, message: 'Mochila de miras llena' };
  }

  public equipScopeFromBag(uid: string, slotIdx: 0 | 1): boolean {
    const slot = this.slots[slotIdx];
    if (!slot) return false;
    const bagIdx = this.scopeBag.findIndex((entry) => entry.uid === uid);
    if (bagIdx === -1) return false;
    const entry = this.scopeBag[bagIdx];
    if (!canEquipScope(slot.weaponId, entry.scopeId)) return false;
    if (resolveSlotScope(slot) === entry.scopeId) return false;
    this.scopeBag.splice(bagIdx, 1);
    this.attachScopeToSlot(slotIdx, entry.scopeId);
    const scDef = SCOPES[entry.scopeId];
    this.pushScopeToast(`${scDef.name} equipada en ${WEAPONS[slot.weaponId].name}`, entry.scopeId);
    soundEngine.playPickup();
    this.emitHud();
    return true;
  }

  public unequipScopeFromSlot(slotIdx: 0 | 1): boolean {
    const slot = this.slots[slotIdx];
    if (!slot || !slot.scope || slot.scope === 'red_dot') return false;
    const defaultScope = getDefaultScopeForWeapon(slot.weaponId);
    if (slot.scope === defaultScope) return false;
    const removed = slot.scope;
    slot.scope = defaultScope;
    if (!this.stashScopeInBag(removed)) {
      this.dropScopeOnGround(removed);
      this.pushScopeToast(`${SCOPES[removed].name} soltada (mochila llena)`, removed);
    } else {
      this.pushScopeToast(`${SCOPES[removed].name} movida a mochila`, removed);
    }
    if (this.phase === 'combat' && this.activeSlot === slotIdx) {
      this.setPlayerEquippedMesh(slot.weaponId, slot.scope);
    }
    soundEngine.playScopeToggle(false);
    this.emitHud();
    return true;
  }

  public dropScopeFromBag(uid: string): boolean {
    const bagIdx = this.scopeBag.findIndex((entry) => entry.uid === uid);
    if (bagIdx === -1) return false;
    const [removed] = this.scopeBag.splice(bagIdx, 1);
    this.dropScopeOnGround(removed.scopeId);
    this.pushScopeToast(`${SCOPES[removed.scopeId].name} soltada`, removed.scopeId);
    soundEngine.playScopeToggle(false);
    this.emitHud();
    return true;
  }

  public grantScopeToSlot(scopeId: ScopeId, slotIdx?: 0 | 1): boolean {
    if (this.mode !== 'training' || this.phase !== 'combat') return false;
    const res = this.acquireScope(scopeId, true, slotIdx);
    if (!res.ok) return false;
    soundEngine.unlock();
    soundEngine.playPickup();
    this.emitHud();
    return true;
  }

  public toggleNightMode() {
    if (this.phase === 'lobby') return;
    this.isNightMode = !this.isNightMode;
    this.applyMatchLighting(0, true);
    this.emitHud();
  }

  private setCanvasFilter(filter: string) {
    if (this.activeCanvasFilter === filter) return;
    this.activeCanvasFilter = filter;
    if (this.renderer?.domElement) {
      this.renderer.domElement.style.filter = filter;
    }
  }

  private getActiveAdsScope(): ScopeId | null {
    if (
      this.phase !== 'combat' ||
      !this.isAds ||
      this.hp <= 0 ||
      this.activeFinisher ||
      this.activeEmote ||
      this.canSpectateAllies()
    ) {
      return null;
    }
    const slot = this.slots[this.activeSlot];
    if (!slot || WEAPONS[slot.weaponId].category === 'MELEE') return null;
    return resolveSlotScope(slot);
  }

  private applyMatchLighting(dt: number, instant = false) {
    if (this.phase === 'lobby' || !this.scene || !this.hemiLight || !this.sunLight) return;
    const activeScope = this.getActiveAdsScope();
    const isNv = activeScope === 'night';
    const isThermal = activeScope === 'thermal';

    this.setCanvasFilter(
      isThermal
        ? 'contrast(1.38) saturate(0.18) brightness(0.86)'
        : isNv
          ? 'brightness(1.52) contrast(1.22) saturate(0.28)'
          : ''
    );

    const a = instant ? 1 : 1 - Math.exp(-10 * dt);
    const mapDef = MAP_DEFS[this.currentMapId] ?? MAP_DEFS.bermuda;
    const mapSky = new THREE.Color(mapDef.skyHex);
    const mapFog = new THREE.Color(mapDef.fogHex);
    const targetSky = isNv ? _fogNv : this.isNightMode ? _skyNight : mapSky;
    const targetFog = isNv ? _fogNv : this.isNightMode ? _fogNight : mapFog;
    const targetFogDensity = isNv ? 0.0011 : this.isNightMode ? 0.0058 : mapDef.hasSnow ? 0.0031 : 0.0024;
    const targetHemi = isNv ? _hemiNv : this.isNightMode ? _hemiNight : _hemiDay;
    const targetHemiGnd = isNv ? _hemiGndNv : this.isNightMode ? _hemiGndNight : _hemiGndDay;
    const targetHemiInt = isNv ? 1.48 : this.isNightMode ? 0.26 : 0.72;
    const targetSun = isNv ? _sunDay : this.isNightMode ? _sunNight : _sunDay;
    const targetSunInt = isNv ? 0.95 : this.isNightMode ? 0.45 : 1.65;
    const targetExposure = isNv ? 1.42 : this.isNightMode ? 0.86 : 1.08;

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.lerp(targetSky, a);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.lerp(targetFog, a);
      this.scene.fog.density = THREE.MathUtils.lerp(this.scene.fog.density, targetFogDensity, a);
    }
    this.hemiLight.color.lerp(targetHemi, a);
    this.hemiLight.groundColor.lerp(targetHemiGnd, a);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, targetHemiInt, a);
    this.sunLight.color.lerp(targetSun, a);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, targetSunInt, a);
    if (this.renderer) {
      this.renderer.toneMappingExposure = THREE.MathUtils.lerp(
        this.renderer.toneMappingExposure,
        targetExposure,
        a
      );
    }
  }

  public equipWeaponToSlot(slotIdx: 0 | 1, weaponId: WeaponId) {
    const reserveMult = this.mode === 'training' ? 8 : 4;
    this.slots[slotIdx] = this.createWeaponSlot(weaponId, reserveMult, this.slots[slotIdx]);
    this.activeSlot = slotIdx;
    this.isReloading = false;
    this.isAds = false;
    this.cancelEmote();
    if (this.phase === 'combat') {
      this.setPlayerEquippedMesh(weaponId, this.slots[slotIdx]?.scope);
    }
    soundEngine.playPickup();
    this.emitHud();
  }

  public clearSlotWeapon(slotIdx: 0 | 1) {
    const removed = this.slots[slotIdx];
    if (removed && removed.scope && removed.scope !== 'red_dot' && removed.scope !== getDefaultScopeForWeapon(removed.weaponId)) {
      this.stashScopeInBag(removed.scope);
    }
    this.slots[slotIdx] = null;
    if (this.activeSlot === slotIdx) {
      this.activeSlot = this.slots[0] ? 0 : this.slots[1] ? 1 : 2;
      const next = this.slots[this.activeSlot];
      if (this.phase === 'combat') {
        this.setPlayerEquippedMesh(next ? next.weaponId : this.getDefaultMeleeWeapon());
      }
    }
    this.emitHud();
  }

  private shortestAngleDiff(from: number, to: number): number {
    let diff = (to - from) % (Math.PI * 2);
    if (diff > Math.PI) diff -= Math.PI * 2;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return diff;
  }

  public rotateLobbyCharacter(deltaX: number, deltaY = 0) {
    if (this.lobbyFocus === 'evo') {
      this.evoShowcaseYaw += deltaX * 0.012;
      this.evoShowcaseAutoSpinResumeAt = performance.now() + 2600;
      return;
    }
    if (this.phase === 'lobby' && this.activeEmote) {
      this.lobbyEmoteOrbitReturn = false;
      this.lobbyOrbitYaw -= deltaX * 0.012;
      this.lobbyOrbitPitch = THREE.MathUtils.clamp(
        this.lobbyOrbitPitch + deltaY * 0.008,
        -0.22,
        0.85
      );
      return;
    }
    this.pyaw += deltaX * 0.012;
  }

  public setEquippedCosmetics(cosmetics: EquippedCosmetics) {
    this.equippedCosmetics = { ...cosmetics };
    this.hasAngelWings = Boolean(cosmetics.wings);
    if (this.phase === 'lobby') {
      this.rebuildPlayerRig(this.selectedChar, this.lobbyWeapon);
    } else if (this.playerRig) {
      this.playerRig.angelWings.visible = Boolean(cosmetics.wings);
    }
  }

  public setEquippedWeaponSkins(skins: EquippedWeaponSkins) {
    this.equippedWeaponSkins = { ...skins };
    const meleeId = this.getDefaultMeleeWeapon();
    this.slots[2] = { weaponId: meleeId, magAmmo: 1, reserveAmmo: 0 };
    if (this.phase === 'lobby') {
      this.rebuildPlayerRig(this.selectedChar, this.lobbyWeapon);
    } else if (this.phase === 'combat') {
      const wep = this.slots[this.activeSlot];
      if (wep) {
        this.setPlayerEquippedMesh(wep.weaponId);
      }
      this.emitHud();
    }
  }

  public triggerEmote(emoteId: EmoteId) {
    if (this.activeFinisher) return;
    if (this.phase !== 'lobby' && this.phase !== 'combat') return;
    if (this.phase === 'combat' && this.hp <= 0) return;
    if (this.activeEntrance) {
      this.cancelEntrance();
    }
    soundEngine.unlock();
    const wasEmoting = Boolean(this.activeEmote);
    this.isFiring = false;
    this.isAds = false;
    this.isReloading = false;
    this.isHealing = false;
    this.isCrouching = false;
    this.sprintLocked = false;
    if (!wasEmoting) {
      this.emoteLockedYaw = this.pyaw;
      if (this.phase === 'combat') {
        if (this.emoteCamReturnActive) {
          this.emoteCamYaw = this.emoteCamYawCur;
          this.emoteCamPitch = THREE.MathUtils.clamp(this.emoteCamPitchCur, -0.28, 1.08);
          this.emoteCamPitchCur = this.emoteCamPitch;
          this.emoteCamReturnActive = false;
        } else {
          this.emoteCamYaw = this.pyaw;
          this.emoteCamYawCur = this.pyaw;
          this.emoteCamPitch = THREE.MathUtils.clamp(this.ppitch, -0.05, 0.55);
          this.emoteCamPitchCur = this.emoteCamPitch;
        }
      } else {
        this.lobbyEmoteOrbitReturn = false;
        this.lobbyOrbitYaw = this.lobbyOrbitYawCur;
        this.lobbyOrbitPitch = this.lobbyOrbitPitchCur;
      }
    }
    const now = performance.now();
    const dur =
      emoteId === 'cromatico_mp40' || emoteId === 'abismo_cosmico_awm'
        ? 6000
        : emoteId === 'ascenso_angelical'
          ? 3800
          : 2200;
    this.activeEmote = { id: emoteId, startedAt: now, endsAt: now + dur };
    soundEngine.playEmote(emoteId);
    if (this.phase !== 'lobby') {
      this.emitHud();
    }
  }

  public cancelEmote() {
    const hadEmote = Boolean(this.activeEmote);
    this.activeEmote = null;
    soundEngine.stopEmote();
    if (!hadEmote) return;
    if (this.phase === 'lobby') {
      this.pyaw = this.emoteLockedYaw;
      const defaultYaw = 0.05;
      this.lobbyOrbitYaw = defaultYaw;
      this.lobbyOrbitPitch = 0;
      const wrappedDiff = this.shortestAngleDiff(defaultYaw, this.lobbyOrbitYawCur);
      this.lobbyOrbitYawCur = defaultYaw + wrappedDiff;
      if (
        this.lobbyFocus === 'lobby' &&
        (Math.abs(wrappedDiff) > 0.015 || Math.abs(this.lobbyOrbitPitchCur) > 0.015)
      ) {
        this.lobbyEmoteOrbitReturn = true;
      } else {
        this.lobbyOrbitYawCur = defaultYaw;
        this.lobbyOrbitPitchCur = 0;
        this.lobbyEmoteOrbitReturn = false;
      }
    } else if (this.phase === 'combat') {
      this.pyaw = this.emoteLockedYaw;
      const wrappedDiff = this.shortestAngleDiff(this.pyaw, this.emoteCamYawCur);
      this.emoteCamYawCur = this.pyaw + wrappedDiff;
      this.emoteCamReturnActive =
        this.hp > 0 &&
        !this.isFiring &&
        !this.isAds &&
        !this.firstPerson &&
        (Math.abs(wrappedDiff) > 0.08 || Math.abs(this.emoteCamPitchCur - this.ppitch) > 0.12);
      if (this.hp > 0 && (this.isFiring || this.isAds)) {
        this.snapCombatCameraToAim();
      }
    } else {
      this.emoteCamReturnActive = false;
    }
    if (this.playerRig) {
      this.playerRig.emoteMp40Group.visible = false;
      this.playerRig.emoteAwmGroup.visible = false;
      this.playerRig.chromaticVfxGroup.visible = false;
      this.playerRig.blackHoleVfxGroup.visible = false;
      this.playerRig.weaponSocket.visible = true;
      this.playerRig.angelWings.rotation.x = 0;
      this.playerRig.angelWings.visible =
        Boolean(this.equippedCosmetics.wings) ||
        (this.phase === 'lobby' && this.lobbyFocus === 'luck');
      this.playerRig.bodyPivot.position.y =
        this.phase === 'combat' && this.isCrouching ? 0.62 : 0.9;
      this.playerRig.bodyPivot.rotation.set(0, 0, 0);
      this.playerRig.head.rotation.set(0, 0, 0);
      this.playerRig.leftLeg.rotation.set(0, 0, 0);
      this.playerRig.rightLeg.rotation.set(0, 0, 0);
      this.playerRig.leftArm.rotation.set(-0.55, 0.34, 0.05);
      this.playerRig.rightArm.rotation.set(-0.72, 0.26, -0.06);
      this.playerRig.root.position.set(this.px, this.py, this.pz);
      if (this.phase === 'lobby') {
        this.playerRig.root.rotation.y = this.pyaw;
      } else if (this.phase === 'combat') {
        this.playerRig.root.rotation.y = this.pyaw + Math.PI;
      }
    }
    if (this.alokAuraMesh) {
      if (this.phase === 'lobby' || performance.now() >= this.skillActiveEnd) {
        this.alokAuraMesh.visible = false;
      } else if (this.skillLoadout.active) {
        (this.alokAuraMesh.material as THREE.MeshBasicMaterial).color.set(
          SKILLS_CATALOG[this.skillLoadout.active].color
        );
      }
    }
    if (this.phase !== 'lobby') {
      this.emitHud();
    }
  }

  public setLobbyTeamPreview(size: BrTeamSize, enabled: boolean, allies: SquadAllyConfig[] = []) {
    this.lobbyTeamPreview = { size, enabled, allies: allies.slice(0, 3) };
    if (this.phase === 'lobby') {
      this.syncLobbySquadRigs();
    }
  }

  public playEntrance(
    id: EntranceId,
    options?: { actorName?: string; ally?: SquadAllyConfig }
  ) {
    if (this.phase !== 'lobby' || this.lobbyFocus !== 'lobby' || this.disposed) return;
    this.cancelEntrance(true);
    this.cancelEmote();
    soundEngine.unlock();

    if (!this.glacialEntrance) {
      this.glacialEntrance = createGlacialEntranceRig(this.isSoftwareGl);
      this.scene.add(this.glacialEntrance.root);
    }

    let friendRig: CharacterRig | null = null;
    let friendHasWings = false;
    const isFriend = Boolean(options?.ally);
    if (options?.ally) {
      const ally = options.ally;
      const charId: CharacterId = CHARACTERS[ally.selectedCharacter]
        ? ally.selectedCharacter
        : 'kelly';
      const weaponId: WeaponId =
        ally.favoriteWeapon && WEAPONS[ally.favoriteWeapon] ? ally.favoriteWeapon : 'm4a1';
      friendRig = buildCharacterRig(
        CHARACTERS[charId],
        weaponId,
        false,
        ally.equippedCosmetics,
        ally.equippedWeaponSkins
      );
      friendRig.vestMesh.visible = false;
      friendHasWings = Boolean(ally.equippedCosmetics?.wings);
      friendRig.angelWings.visible = friendHasWings;
      this.scene.add(friendRig.root);
    }

    const actorName = (options?.actorName || options?.ally?.nickname || 'Jugador').trim().slice(0, 28);
    this.activeEntrance = {
      id,
      startedAt: performance.now(),
      durationSec: ENTRANCE_DURATION_SEC,
      isFriend,
      allyPlayerId: options?.ally?.playerId ?? null,
      actorName,
      friendRig,
      friendHasWings,
    };

    this.alokAuraMesh.visible = false;
    if (!isFriend) {
      if (this.playerShadow) this.playerShadow.visible = false;
      if (this.playerRig) this.playerRig.root.visible = true;
    }
    // Keep all other squadmates visible; hide only the arriving friend's static slot rig
    this.syncLobbySquadRigs();

    soundEngine.playEntrance(id);
    this.callbacks.onEntranceStateChange?.({ active: true, actorName, isFriend });
  }

  public cancelEntrance(silent = false) {
    const active = this.activeEntrance;
    if (!active) return;
    this.activeEntrance = null;
    soundEngine.stopEntrance();

    if (active.friendRig) {
      this.scene.remove(active.friendRig.root);
    }
    if (this.glacialEntrance) {
      this.glacialEntrance.root.visible = false;
      this.glacialEntrance.root.scale.setScalar(1);
    }

    if (this.phase === 'lobby') {
      if (!active.isFriend) {
        this.pyaw = 0.08;
        if (this.playerRig) {
          this.playerRig.root.visible = true;
          resetRigAfterEntrance(
            this.playerRig,
            Boolean(this.equippedCosmetics.wings) || this.lobbyFocus === 'luck'
          );
          this.playerRig.root.position.set(this.px, this.py, this.pz);
          this.playerRig.root.rotation.y = this.pyaw;
        }
        if (this.playerShadow) {
          this.playerShadow.visible = true;
          this.playerShadow.position.set(this.px, this.py + 0.02, this.pz);
        }
      }
      this.syncLobbySquadRigs();
    }

    if (!silent) {
      this.callbacks.onEntranceStateChange?.(null);
    }
  }

  private clearLobbySquadRigs() {
    for (const entry of this.lobbySquadRigs) {
      this.scene.remove(entry.rig.root);
      this.scene.remove(entry.shadow);
      entry.shadow.geometry.dispose();
      (entry.shadow.material as THREE.Material).dispose();
    }
    this.lobbySquadRigs = [];
    this.lobbySquadSig = '';
  }

  private hideLobbySquadRigs() {
    for (const entry of this.lobbySquadRigs) {
      entry.rig.root.visible = false;
      entry.shadow.visible = false;
    }
  }

  private syncLobbySquadRigs() {
    const show =
      this.phase === 'lobby' &&
      this.lobbyFocus === 'lobby' &&
      this.lobbyTeamPreview.enabled &&
      this.lobbyTeamPreview.size !== 'solo';

    const maxAllies =
      this.lobbyTeamPreview.size === 'squad'
        ? 3
        : this.lobbyTeamPreview.size === 'duo'
          ? 1
          : 0;
    const activeAllies = show ? this.lobbyTeamPreview.allies.slice(0, maxAllies) : [];

    // Never spawn placeholder bots in the lobby — only show real invited friends in the squad
    if (activeAllies.length === 0) {
      this.hideLobbySquadRigs();
      return;
    }

    const nextSig = JSON.stringify(
      activeAllies.map((a) => [
        a.playerId,
        a.selectedCharacter,
        a.favoriteWeapon ?? '',
        a.equippedCosmetics ?? {},
        a.equippedWeaponSkins ?? {},
      ])
    );

    if (this.lobbySquadRigs.length !== activeAllies.length || this.lobbySquadSig !== nextSig) {
      this.clearLobbySquadRigs();
      for (let i = 0; i < activeAllies.length; i++) {
        const ally = activeAllies[i];
        const charId: CharacterId = CHARACTERS[ally.selectedCharacter]
          ? ally.selectedCharacter
          : 'kelly';
        const weaponId: WeaponId =
          ally.favoriteWeapon && WEAPONS[ally.favoriteWeapon] ? ally.favoriteWeapon : 'm4a1';
        const rig = buildCharacterRig(
          CHARACTERS[charId],
          weaponId,
          false,
          ally.equippedCosmetics,
          ally.equippedWeaponSkins
        );
        rig.vestMesh.visible = false;
        rig.angelWings.visible = Boolean(ally.equippedCosmetics?.wings);
        this.scene.add(rig.root);

        const shadow = new THREE.Mesh(
          new THREE.PlaneGeometry(1.1, 1.1),
          new THREE.MeshBasicMaterial({
            map: this.contactShadowTex,
            transparent: true,
            depthWrite: false,
            opacity: 0.48,
          })
        );
        shadow.rotation.x = -Math.PI / 2;
        this.scene.add(shadow);

        this.lobbySquadRigs.push({
          playerId: ally.playerId,
          rig,
          shadow,
          weaponId,
          phaseOffset: i * 1.45 + 0.8,
          slotYaw: 0,
        });
      }
      this.lobbySquadSig = nextSig;
    }

    const slots =
      activeAllies.length === 1
        ? [{ x: 1.08, z: 13.45, yaw: -0.22 }]
        : activeAllies.length === 2
          ? [
              { x: -1.36, z: 13.42, yaw: 0.24 },
              { x: 1.08, z: 13.42, yaw: -0.22 },
            ]
          : [
              { x: -1.36, z: 13.42, yaw: 0.24 },
              { x: 1.08, z: 13.42, yaw: -0.22 },
              { x: 2.08, z: 12.66, yaw: -0.34 },
            ];
    const stageY = getTerrainHeight(0, 14) + 0.27;
    const enteringAllyId = this.activeEntrance?.isFriend ? this.activeEntrance.allyPlayerId : null;

    this.lobbySquadRigs.forEach((entry, idx) => {
      const slot = slots[idx];
      if (!slot) {
        entry.rig.root.visible = false;
        entry.shadow.visible = false;
        return;
      }
      const isEntering = enteringAllyId !== null && entry.playerId === enteringAllyId;
      entry.slotYaw = slot.yaw;
      entry.rig.root.visible = !isEntering;
      entry.rig.root.position.set(slot.x, stageY, slot.z);
      entry.rig.root.rotation.y = slot.yaw;
      entry.shadow.visible = !isEntering;
      entry.shadow.position.set(slot.x, stageY + 0.02, slot.z);
    });
  }

  private clearEvoShowcase() {
    if (this.evoShowcaseGroup) {
      this.scene.remove(this.evoShowcaseGroup);
      disposeEvoObject3D(this.evoShowcaseGroup);
      this.evoShowcaseGroup = null;
    }
    this.evoShowcasePedestal = null;
    this.evoShowcaseWeapon = null;
    this.evoShowcasePivot = null;
    this.evoShowcaseSkinId = null;
    this.evoShowcaseRecoil = 0;
  }

  public setEvoShowcase(skinId: string | null, level = 7) {
    if (!skinId || !isEvoSkinId(skinId)) {
      this.clearEvoShowcase();
      if (this.lobbyFocus === 'evo') {
        this.setLobbyFocus('lobby');
      }
      return;
    }

    const clampedLevel = Math.max(1, Math.min(7, Math.round(level)));
    const sameSkin = this.evoShowcaseSkinId === skinId;
    const sameLevel = this.evoShowcaseLevel === clampedLevel;

    if (this.lobbyFocus !== 'evo') {
      this.setLobbyFocus('evo');
    }

    if (sameSkin && sameLevel && this.evoShowcaseGroup) {
      return;
    }

    const prevYaw = sameSkin ? this.evoShowcaseYaw : Math.PI * 0.42;
    this.clearEvoShowcase();
    this.evoShowcaseSkinId = skinId;
    this.evoShowcaseLevel = clampedLevel;
    this.evoShowcaseYaw = prevYaw;
    this.evoShowcaseAutoSpinResumeAt = performance.now() + 1200;

    const meta = EVO_WEAPON_META[skinId];
    const skinDef = WEAPON_SKINS.find((s) => s.id === skinId);
    const stageY = this.py;

    const root = new THREE.Group();
    root.position.set(0, stageY, 14.0);

    const pedestal = buildEvoShowcasePedestal(skinId);
    root.add(pedestal);

    const pivot = new THREE.Group();
    pivot.position.set(0, 1.18, 0);
    pivot.rotation.y = this.evoShowcaseYaw;

    const weapon = buildWeaponMesh(meta.weaponId, skinDef, clampedLevel);
    weapon.scale.setScalar(meta.showcaseScale);
    weapon.position.set(0, meta.showcaseOffsetY, meta.showcaseOffsetZ * meta.showcaseScale);
    pivot.add(weapon);
    root.add(pivot);

    this.scene.add(root);
    this.evoShowcaseGroup = root;
    this.evoShowcasePedestal = pedestal;
    this.evoShowcasePivot = pivot;
    this.evoShowcaseWeapon = weapon;
  }

  public previewEvoFire() {
    if (this.lobbyFocus !== 'evo' || !this.evoShowcaseSkinId || !this.evoShowcaseWeapon) return;
    soundEngine.unlock();
    const skinId = this.evoShowcaseSkinId;
    const meta = EVO_WEAPON_META[skinId];
    soundEngine.playGunshot(meta.weaponId, 0.9, skinId);
    this.evoShowcaseRecoil = skinId === 'skin_awm_agujero_negro' ? 1.0 : 0.72;

    this.evoShowcaseWeapon.updateMatrixWorld(true);
    _v1.set(meta.muzzleLocal[0], meta.muzzleLocal[1], meta.muzzleLocal[2]);
    this.evoShowcaseWeapon.localToWorld(_v1);
    _v2.set(meta.muzzleLocal[0], meta.muzzleLocal[1], meta.muzzleLocal[2] + 1);
    this.evoShowcaseWeapon.localToWorld(_v2);
    _dir.subVectors(_v2, _v1).normalize();
    _v2.copy(_v1).addScaledVector(_dir, skinId === 'skin_awm_agujero_negro' ? 14 : 9);

    this.spawnEvoMuzzleFlash(skinId, _v1, _dir);
    this.spawnEvoTracer(_v1, _v2, skinId);
  }

  public previewEvoKill() {
    if (this.lobbyFocus !== 'evo' || !this.evoShowcaseSkinId) return;
    soundEngine.unlock();
    const x = 0;
    const y = this.py;
    const z = 13.55;
    if (this.evoShowcaseSkinId === 'skin_mp40_cromatica') {
      this.spawnChromaticKillEffect(x, y, z);
      soundEngine.playChromaticKill();
    } else {
      this.spawnBlackHoleKillEffect(x, y, z);
      soundEngine.playBlackHoleKill();
    }
  }

  public setLobbyFocus(focus: 'lobby' | 'luck' | 'evo', hasAngelWings?: boolean) {
    const changed = this.lobbyFocus !== focus;
    this.lobbyFocus = focus;
    if (hasAngelWings !== undefined) {
      this.hasAngelWings = hasAngelWings;
    }
    if (changed) {
      this.cancelEmote();
      if (focus !== 'lobby') {
        this.cancelEntrance();
      }
      if (focus !== 'evo') {
        this.clearEvoShowcase();
      }
    }
    if (this.lobbyArena) {
      this.lobbyArena.petGroup.visible = focus === 'lobby';
    }
    if (this.playerRig) {
      this.playerRig.root.visible = focus !== 'evo';
      this.playerRig.angelWings.visible =
        Boolean(this.equippedCosmetics.wings) ||
        (this.phase === 'lobby' && focus === 'luck');
    }
    if (this.playerShadow) {
      this.playerShadow.visible = focus !== 'evo';
    }
    if (this.phase === 'lobby') {
      this.syncLobbySquadRigs();
    }
  }

  public enterLobby() {
    this.activeFinisher = null;
    this.combatBanner = null;
    this.clearEvoShowcase();
    this.lobbyFocus = 'lobby';
    this.clearDynamicEntities();
    this.cancelEntrance();
    this.cancelEmote();
    this.phase = 'lobby';
    this.dropPlane.visible = false;
    this.brPlaneWasActive = false;
    this.brTaglineBannerUntil = 0;
    this.brWaitLeftSec = 0;
    this.brPlaneRampOpen = 0;
    soundEngine.stopPlaneAmbience(true);
    this.zoneMesh.visible = false;
    this.clashBarrierGroup.visible = false;
    this.clashPhase = 'combat';
    this.roundResetAt = 0;
    this.alokAuraMesh.visible = false;
    this.lobbyArena.group.visible = true;
    this.rebuildLobbyThemeDecor();
    if (this.mapDecorHandle) {
      this.scene.remove(this.mapDecorHandle.group);
      this.mapDecorHandle.dispose();
      this.mapDecorHandle = null;
    }
    this.scene.background = new THREE.Color(
      this.collabDecorateLobby && this.collabTheme === 'navidad'
        ? '#14243e'
        : this.collabDecorateLobby && this.collabTheme === 'halloween'
          ? '#1e102e'
          : '#24143e'
    );
    this.scene.fog = new THREE.FogExp2(
      this.collabDecorateLobby && this.collabTheme === 'navidad' ? '#1f3b5e' : '#3d1f5c',
      0.014
    );
    this.hemiLight.color.set('#e9d5ff');
    this.hemiLight.groundColor.set('#582e68');
    this.hemiLight.intensity = 0.92;
    this.sunLight.color.set('#ffd9b3');
    this.sunLight.intensity = 1.45;
    this.isNightMode = false;
    this.setCanvasFilter('');
    if (this.renderer) this.renderer.toneMappingExposure = 1.08;
    this.scopeBag = [];
    this.scopeToast = null;
    this.isAds = false;
    this.isFiring = false;
    this.px = -0.18;
    this.pz = 14.2;
    this.py = getTerrainHeight(0, 14) + 0.27;
    this.pyaw = 0.08;
    this.lobbyOrbitYaw = 0.05;
    this.lobbyOrbitYawCur = 0.05;
    this.lobbyOrbitPitch = 0;
    this.lobbyOrbitPitchCur = 0;
    this.lobbyEmoteOrbitReturn = false;
    this.emoteCamReturnActive = false;
    this.rebuildPlayerRig(this.selectedChar, this.lobbyWeapon);
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw;
    this.syncLobbySquadRigs();
    this.emitHud();
  }

  public startMatch(
    mode: GameMode,
    brTeamSize: BrTeamSize = 'solo',
    brAllies: SquadAllyConfig[] = []
  ) {
    soundEngine.unlock();
    this.clearEvoShowcase();
    this.lobbyFocus = 'lobby';
    this.hideLobbySquadRigs();
    this.cancelEntrance();
    this.cancelEmote();
    soundEngine.stopPlaneAmbience(true);
    this.dropPlane.visible = false;
    this.brPlaneWasActive = false;
    this.brTaglineBannerUntil = 0;
    this.brWaitLeftSec = 0;
    this.brPlaneRampOpen = 0;
    this.emoteCamReturnActive = false;
    this.lobbyEmoteOrbitReturn = false;
    this.clearDynamicEntities();
    this.lobbyArena.group.visible = false;
    this.scene.background = new THREE.Color('#8dc7ee');
    this.scene.fog = new THREE.FogExp2('#9ad0f2', 0.0024);
    this.hemiLight.color.set('#bfe4ff');
    this.hemiLight.groundColor.set('#6a5b44');
    this.hemiLight.intensity = 0.72;
    this.sunLight.color.set('#fff2d6');
    this.sunLight.intensity = 1.65;
    this.isNightMode = false;
    this.setCanvasFilter('');
    if (this.renderer) this.renderer.toneMappingExposure = 1.08;
    this.scopeBag = [];
    this.scopeToast = null;
    this.mode = mode;
    this.brTeamSize = mode === 'br_bermuda' ? brTeamSize : 'solo';
    const maxBrAllies =
      this.mode === 'br_bermuda'
        ? this.brTeamSize === 'squad'
          ? 3
          : this.brTeamSize === 'duo'
            ? 1
            : 0
        : 0;
    this.brAllies = brAllies.slice(0, maxBrAllies);
    this.matchStartTime = performance.now();
    this.elapsedMatchSec = 0;
    this.kills = 0;
    this.playerEliminatedRows = [];
    this.assists = 0;
    this.damageDealt = 0;
    this.headshots = 0;
    this.killFeed = [];
    if (this.lobbyDecorHandle) this.lobbyDecorHandle.group.visible = false;
    this.rebuildMapThemeDecor();
    this.activeFinisher = null;
    this.combatBanner = null;
    this.hitDirectionDeg = null;
    this.lastHitmarker = null;
    this.matchRankGain = 0;
    this.awardedDamagePoints = 0;
    this.lastRankEvent = null;
    this.antiCheat.resetMatch();
    this.isReloading = false;
    this.isHealing = false;
    this.isAds = false;
    this.isCrouching = false;
    this.isFiring = false;
    this.sprintLocked = false;
    this.skillCooldownEnd = 0;
    this.skillActiveEnd = 0;
    this.airdropDropped = false;
    this.spectatingBotId = null;
    this.roundWinner = null;

    this.hp = 200;
    this.maxHp = 200;
    this.ep = mode === 'training' ? 200 : mode === 'clash_squad' ? 0 : 50;
    this.vestLevel = 0;
    this.vestHp = 0;
    this.helmetLevel = 0;
    this.medkits = mode === 'training' ? 9 : mode === 'clash_squad' ? 0 : 2;
    this.glooWalls = mode === 'training' ? 99 : mode === 'clash_squad' ? 0 : 4;
    this.clashBarrierGroup.visible = false;
    this.roundResetAt = 0;
    this.roundReason = null;
    this.clashLastReward = null;
    this.clashFightBannerUntil = 0;
    this.brCoins = mode === 'br_bermuda' ? BR_START_COINS : 0;
    this.brLastCoinEvent = null;
    this.brReviveBanner = null;

    const meleeId = this.getDefaultMeleeWeapon();
    if (mode === 'br_bermuda') {
      // En Battle Royale todos caen con tabla y paracaídas, empezando solo con los puños
      this.slots = [
        null,
        null,
        { weaponId: 'fists', magAmmo: 1, reserveAmmo: 0 },
      ];
      this.activeSlot = 2;
      this.rebuildPlayerRig(this.selectedChar, 'fists');
      const brMeta = BR_TEAM_SIZE_META[this.brTeamSize];
      this.startPlanePhase();
      this.spawnIslandLoot(235);
      this.spawnBrVendingMachines();
      // Spawn only invited friends who joined the squad — never auto-fill empty slots with bots
      if (this.brAllies.length > 0) {
        this.spawnBots(this.brAllies.length, 'br_ally');
      }
      this.spawnBots(brMeta.enemyCount, 'br');
      this.scheduleBrBoardingAndDrops();
    } else if (mode === 'clash_squad') {
      this.squadScore = { ally: 0, enemy: 0, round: 1 };
      this.clashCash = CLASH_START_CASH;
      this.clashLossStreak = 0;
      this.clashSurvivedPrevRound = false;
      this.startClashRound();
    } else {
      // Training ground
      const pId = this.loadout.primary;
      const sId = this.loadout.secondary;
      const pDef = pId ? WEAPONS[pId] : null;
      const sDef = sId ? WEAPONS[sId] : null;
      this.slots = [
        pId && pDef ? this.createWeaponSlot(pId, 8) : null,
        sId && sDef ? this.createWeaponSlot(sId, 8) : null,
        { weaponId: meleeId, magAmmo: 1, reserveAmmo: 0 },
      ];
      this.activeSlot = this.slots[0] ? 0 : this.slots[1] ? 1 : 2;
      this.rebuildPlayerRig(this.selectedChar, this.slots[this.activeSlot]?.weaponId || meleeId);
      const startSlot = this.slots[this.activeSlot];
      if (startSlot) this.setPlayerEquippedMesh(startSlot.weaponId, startSlot.scope);
      this.phase = 'combat';
      this.px = 0;
      this.pz = 22;
      this.py = getTerrainHeight(this.px, this.pz);
      this.pyaw = Math.PI;
      this.antiCheat.resetRoundPosition(this.px, this.py, this.pz);
      this.zoneMesh.visible = false;
      this.spawnTrainingWeapons();
      this.spawnBots(8, 'training');
    }

    this.emitHud();
  }

  private startPlanePhase() {
    const now = performance.now();
    this.phase = 'plane';
    this.brPlaneStage = 'waiting';
    this.brWaitLeftSec = this.brWaitTotalSec;
    this.brLastCountdownTick = -1;
    this.brLastWaitEmitSec = this.brWaitTotalSec;
    this.brLastJoinedEmit = 1;
    this.brJoinedCount = 1;
    this.brTargetPlayers = BR_TEAM_SIZE_META[this.brTeamSize].enemyCount + 1 + this.brAllies.length;
    this.brPlaneRampOpen = 0;
    this.brPlaneWasActive = true;
    this.brWaitOrbitAngle = Math.random() * Math.PI * 2;
    this.brTaglineBannerUntil = now + 4000;

    // Pre-roll randomized Bermuda crossing route used once the 40s countdown hits 0
    const angle = Math.random() * Math.PI * 2;
    const r = 315;
    const perpOffset = (Math.random() - 0.5) * 90;
    const pxOff = -Math.sin(angle) * perpOffset;
    const pzOff = Math.cos(angle) * perpOffset;
    this.planeStart.set(Math.cos(angle) * r + pxOff, 118, Math.sin(angle) * r + pzOff);
    this.planeEnd.set(-Math.cos(angle) * r + pxOff, 118, -Math.sin(angle) * r + pzOff);
    this.planeProgress = 0.06;

    // Start the plane in a scenic high-altitude orbit over Bermuda during the 40s wait
    const orbitR = 148;
    const orbitY = 128;
    const ox = Math.cos(this.brWaitOrbitAngle) * orbitR;
    const oz = Math.sin(this.brWaitOrbitAngle) * orbitR;
    const tx = -Math.sin(this.brWaitOrbitAngle);
    const tz = Math.cos(this.brWaitOrbitAngle);
    this.dropPlane.position.set(ox, orbitY, oz);
    _v2.set(ox + tx * 30, orbitY, oz + tz * 30);
    this.dropPlane.lookAt(_v2);
    this.dropPlane.visible = true;
    this.brPlaneHeadingRad = Math.atan2(tx, -tz);
    animateDropPlane(this.dropPlane, now / 1000, 0, {
      rampOpen: 0,
      engineRev: 0.96,
      jumpReady: false,
      bankRad: 0.16,
    });

    this.px = ox;
    this.py = orbitY - 2.2;
    this.pz = oz;
    this.playerRig.root.visible = false;
    this.playerShadow.visible = false;

    // Snap camera cleanly to a 3/4 rear-flank hero framing of the plane
    this.pyaw = Math.atan2(-tx, -tz) + 0.52;
    this.ppitch = 0.24;
    this.computePlaneCameraGoal(_camGoal);
    this.camera.position.copy(_camGoal);
    _camTarget.set(ox, orbitY + 1.4, oz);
    this.camera.lookAt(_camTarget);

    soundEngine.startPlaneAmbience();
    soundEngine.playBrBoardingStart();

    this.zonePhase = 1;
    this.zoneTimerSec = 30;
    this.zoneShrinking = false;
    this.zoneCenter = { x: 0, z: 0 };
    this.zoneRadius = 350;
    this.nextZoneCenter = {
      x: (Math.random() - 0.5) * 120,
      z: (Math.random() - 0.5) * 120,
    };
    this.nextZoneRadius = 195;
    this.zoneMesh.visible = true;
    this.updateZoneMesh();
  }

  private scheduleBrBoardingAndDrops() {
    const enemyBots: BotEntity[] = [];
    let allyCount = 0;
    const squadMap = new Map<string, BotEntity[]>();

    for (const b of this.bots) {
      if (!b.alive) continue;
      if (b.team === 'ally') {
        allyCount++;
        b.state = 'riding_plane';
        b.joinedAtSec = 0;
        b.planeJumpAt = 1;
        b.x = this.dropPlane.position.x;
        b.y = this.dropPlane.position.y;
        b.z = this.dropPlane.position.z;
        b.rig.root.visible = false;
        b.shadowMesh.visible = false;
        continue;
      }
      b.dropTargetX = b.x;
      b.dropTargetZ = b.z;
      b.state = 'riding_plane';
      b.x = this.dropPlane.position.x;
      b.y = this.dropPlane.position.y;
      b.z = this.dropPlane.position.z;
      b.rig.root.visible = false;
      b.shadowMesh.visible = false;
      b.downedRingMesh.visible = false;
      enemyBots.push(b);
      const list = squadMap.get(b.squadId) ?? [];
      list.push(b);
      squadMap.set(b.squadId, list);
    }

    // Shuffle squad keys so random squads jump in the initial burst and the rest fan out across Bermuda
    const squadKeys = Array.from(squadMap.keys());
    for (let i = squadKeys.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = squadKeys[i];
      squadKeys[i] = squadKeys[j];
      squadKeys[j] = tmp;
    }

    const burstSquadCount = Math.max(1, Math.min(squadKeys.length, Math.ceil(squadKeys.length * 0.28)));
    squadKeys.forEach((key, idx) => {
      const members = squadMap.get(key) ?? [];
      let baseJump: number;
      if (idx < burstSquadCount) {
        baseJump = 0.075 + (idx / Math.max(1, burstSquadCount)) * 0.085 + Math.random() * 0.015;
      } else {
        const restIdx = idx - burstSquadCount;
        const restTotal = Math.max(1, squadKeys.length - burstSquadCount);
        baseJump = 0.175 + (restIdx / restTotal) * 0.48 + Math.random() * 0.025;
      }
      members.forEach((m, mIdx) => {
        m.planeJumpAt = THREE.MathUtils.clamp(baseJump + mIdx * 0.008, 0.07, 0.72);
      });
    });

    // Distribute enemy join times smoothly from 0.65s -> 35.4s so all 30 players board right before launch
    const joinOrder = [...enemyBots];
    for (let i = joinOrder.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = joinOrder[i];
      joinOrder[i] = joinOrder[j];
      joinOrder[j] = tmp;
    }
    const spanSec = 34.8;
    joinOrder.forEach((b, idx) => {
      const t = (idx + 1) / Math.max(1, joinOrder.length);
      const jitter = (Math.random() - 0.5) * 0.65;
      b.joinedAtSec = THREE.MathUtils.clamp(0.55 + t * spanSec + jitter, 0.35, 35.8);
    });

    this.brTargetPlayers = 1 + allyCount + enemyBots.length;
    this.brJoinedCount = 1 + allyCount;
    this.brLastJoinedEmit = this.brJoinedCount;
  }

  private computePlaneCameraGoal(out: THREE.Vector3) {
    const pitch = THREE.MathUtils.clamp(this.ppitch, -0.22, 0.72);
    const dist = this.camera.aspect < 1 ? 31 : 23;
    const horiz = Math.cos(pitch) * dist;
    out.set(
      this.dropPlane.position.x + Math.sin(this.pyaw) * horiz,
      this.dropPlane.position.y + 3.2 + Math.sin(pitch) * dist,
      this.dropPlane.position.z + Math.cos(this.pyaw) * horiz
    );
  }

  private beginBrFlightDrop(now: number) {
    this.brPlaneStage = 'flying';
    this.brWaitLeftSec = 0;
    this.brJoinedCount = this.brTargetPlayers;
    this.brLastWaitEmitSec = 0;
    this.brLastJoinedEmit = this.brTargetPlayers;
    this.matchStartTime = now;
    this.elapsedMatchSec = 0;
    this.planeProgress = 0.06;
    this.brPlaneRampOpen = 0.1;
    this.brTaglineBannerUntil = now + 4600;

    _v1.lerpVectors(this.planeStart, this.planeEnd, this.planeProgress);
    const dx = this.planeEnd.x - this.planeStart.x;
    const dz = this.planeEnd.z - this.planeStart.z;
    const dLen = Math.max(0.001, Math.hypot(dx, dz));
    const fwdX = dx / dLen;
    const fwdZ = dz / dLen;

    this.dropPlane.position.copy(_v1);
    _v2.set(_v1.x + fwdX * 40, _v1.y, _v1.z + fwdZ * 40);
    this.dropPlane.lookAt(_v2);
    this.dropPlane.visible = true;
    this.brPlaneHeadingRad = Math.atan2(fwdX, -fwdZ);
    animateDropPlane(this.dropPlane, now / 1000, 0, {
      rampOpen: this.brPlaneRampOpen,
      engineRev: 1.25,
      jumpReady: true,
      bankRad: 0,
    });

    this.px = _v1.x;
    this.py = _v1.y - 2.2;
    this.pz = _v1.z;

    // Frame behind the opening rear cargo ramp so jumping survivors are immediately visible
    this.pyaw = Math.atan2(-fwdX, -fwdZ) + 0.4;
    this.ppitch = 0.2;
    this.computePlaneCameraGoal(_camGoal);
    this.camera.position.copy(_camGoal);
    _camTarget.set(_v1.x, _v1.y + 1.2, _v1.z);
    this.camera.lookAt(_camTarget);

    soundEngine.startPlaneAmbience();
    soundEngine.playBrDropLaunch();
    soundEngine.speakBrTagline();
    this.emitHud();
  }

  private launchBotFromPlane(
    b: BotEntity,
    planePos: THREE.Vector3,
    fwdX: number,
    fwdZ: number,
    rightX: number,
    rightZ: number,
    spreadIdx: number
  ) {
    const back = 10.6 + (spreadIdx % 3) * 0.95;
    const lat = ((spreadIdx % 5) - 2) * 0.95;
    b.x = THREE.MathUtils.clamp(
      planePos.x - fwdX * back + rightX * lat,
      -MAP_HALF_SIZE + 16,
      MAP_HALF_SIZE - 16
    );
    b.z = THREE.MathUtils.clamp(
      planePos.z - fwdZ * back + rightZ * lat,
      -MAP_HALF_SIZE + 16,
      MAP_HALF_SIZE - 16
    );
    const gy = getTerrainHeight(b.x, b.z);
    b.y = Math.max(gy + 20, planePos.y - 2.5 - (spreadIdx % 2) * 0.75);

    const toX = b.dropTargetX - b.x;
    const toZ = b.dropTargetZ - b.z;
    const dist = Math.hypot(toX, toZ);
    if (dist > 4) {
      const spd = THREE.MathUtils.clamp(dist / 9.8, 6.8, 16.5);
      b.glideVx = (toX / dist) * spd;
      b.glideVz = (toZ / dist) * spd;
    } else {
      const ang = Math.random() * Math.PI * 2;
      b.glideVx = Math.cos(ang) * 7.5;
      b.glideVz = Math.sin(ang) * 7.5;
    }

    b.state = 'skydiving';
    b.rig.root.visible = true;
    b.shadowMesh.visible = true;
    b.rig.root.position.set(b.x, b.y, b.z);
    b.rig.root.rotation.y = Math.atan2(b.glideVx, b.glideVz);
    b.shadowMesh.position.set(b.x, gy + 0.04, b.z);
  }

  private advanceBrPlaneFlight(dt: number, timeSec: number) {
    this.planeProgress += dt * 0.032;
    _v1.lerpVectors(this.planeStart, this.planeEnd, this.planeProgress);
    const dx = this.planeEnd.x - this.planeStart.x;
    const dz = this.planeEnd.z - this.planeStart.z;
    const dLen = Math.max(0.001, Math.hypot(dx, dz));
    const fwdX = dx / dLen;
    const fwdZ = dz / dLen;
    const rightX = -fwdZ;
    const rightZ = fwdX;

    this.dropPlane.position.copy(_v1);
    _v2.set(_v1.x + fwdX * 40, _v1.y, _v1.z + fwdZ * 40);
    this.dropPlane.lookAt(_v2);
    this.brPlaneHeadingRad = Math.atan2(fwdX, -fwdZ);

    const targetRamp = this.planeProgress < 0.94 ? 1 : 0;
    this.brPlaneRampOpen = THREE.MathUtils.lerp(
      this.brPlaneRampOpen,
      targetRamp,
      1 - Math.exp(-3.4 * dt)
    );
    animateDropPlane(this.dropPlane, timeSec, dt, {
      rampOpen: this.brPlaneRampOpen,
      engineRev: 1.24,
      jumpReady: this.planeProgress < 0.9,
      bankRad: Math.sin(timeSec * 0.45) * 0.025,
    });

    // Eject enemy bots on their staggered squad jump schedule (and force any stragglers by 0.86)
    let launchIdx = 0;
    for (const b of this.bots) {
      if (!b.alive || b.team !== 'enemy' || b.state !== 'riding_plane') continue;
      if (this.planeProgress >= b.planeJumpAt || this.planeProgress >= 0.86) {
        this.launchBotFromPlane(b, this.dropPlane.position, fwdX, fwdZ, rightX, rightZ, launchIdx++);
      }
    }

    if (this.planeProgress >= 1.26) {
      this.dropPlane.visible = false;
      this.brPlaneWasActive = false;
      soundEngine.stopPlaneAmbience(false);
    }
  }

  private buildClashBarrierGroup() {
    this.clashBarrierGroup = new THREE.Group();
    this.clashBarrierGroup.visible = false;
    this.clashBarrierMats = [];

    const makeBoxBarrier = (colorHex: string): THREE.Group => {
      const g = new THREE.Group();
      const w = CLASH_SPAWN_HALF_X * 2;
      const d = CLASH_SPAWN_HALF_Z * 2;
      const h = 4.6;
      const wallMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rimMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.clashBarrierMats.push(wallMat);

      const frontGeo = new THREE.PlaneGeometry(w, h);
      const sideGeo = new THREE.PlaneGeometry(d, h);
      const frontRimGeo = new THREE.PlaneGeometry(w, 0.16);
      const sideRimGeo = new THREE.PlaneGeometry(d, 0.16);

      const north = new THREE.Mesh(frontGeo, wallMat);
      north.position.set(0, h / 2, -CLASH_SPAWN_HALF_Z);
      const south = new THREE.Mesh(frontGeo, wallMat);
      south.position.set(0, h / 2, CLASH_SPAWN_HALF_Z);
      const west = new THREE.Mesh(sideGeo, wallMat);
      west.rotation.y = Math.PI / 2;
      west.position.set(-CLASH_SPAWN_HALF_X, h / 2, 0);
      const east = new THREE.Mesh(sideGeo, wallMat);
      east.rotation.y = Math.PI / 2;
      east.position.set(CLASH_SPAWN_HALF_X, h / 2, 0);
      g.add(north, south, west, east);

      for (const ry of [0.1, h - 0.08]) {
        const nr = new THREE.Mesh(frontRimGeo, rimMat);
        nr.position.set(0, ry, -CLASH_SPAWN_HALF_Z);
        const sr = new THREE.Mesh(frontRimGeo, rimMat);
        sr.position.set(0, ry, CLASH_SPAWN_HALF_Z);
        const wr = new THREE.Mesh(sideRimGeo, rimMat);
        wr.rotation.y = Math.PI / 2;
        wr.position.set(-CLASH_SPAWN_HALF_X, ry, 0);
        const er = new THREE.Mesh(sideRimGeo, rimMat);
        er.rotation.y = Math.PI / 2;
        er.position.set(CLASH_SPAWN_HALF_X, ry, 0);
        g.add(nr, sr, wr, er);
      }
      return g;
    };

    this.clashAllyBarrier = makeBoxBarrier('#38bdf8');
    this.clashEnemyBarrier = makeBoxBarrier('#ef4444');
    this.clashBarrierGroup.add(this.clashAllyBarrier, this.clashEnemyBarrier);
    this.scene.add(this.clashBarrierGroup);
  }

  private isInsideStaticCollider(x: number, z: number, pad = 0.72): boolean {
    const gy = getTerrainHeight(x, z);
    for (const c of this.colliders) {
      if (gy > c.maxY - 0.15) continue;
      if (x >= c.minX - pad && x <= c.maxX + pad && z >= c.minZ - pad && z <= c.maxZ + pad) {
        return true;
      }
    }
    return false;
  }

  private findClearClashSpawn(
    targetX: number,
    targetZ: number,
    boxCx: number,
    boxCz: number
  ): { x: number; z: number } {
    const minX = Math.max(-MAP_HALF_SIZE + 6, boxCx - (CLASH_SPAWN_HALF_X - 1.1));
    const maxX = Math.min(MAP_HALF_SIZE - 6, boxCx + (CLASH_SPAWN_HALF_X - 1.1));
    const minZ = Math.max(-MAP_HALF_SIZE + 6, boxCz - (CLASH_SPAWN_HALF_Z - 1.1));
    const maxZ = Math.min(MAP_HALF_SIZE - 6, boxCz + (CLASH_SPAWN_HALF_Z - 1.1));
    const cx = THREE.MathUtils.clamp(targetX, minX, maxX);
    const cz = THREE.MathUtils.clamp(targetZ, minZ, maxZ);
    if (!this.isInsideStaticCollider(cx, cz)) {
      return { x: cx, z: cz };
    }
    for (let r = 1.6; r <= 12; r += 1.6) {
      for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        const tx = THREE.MathUtils.clamp(cx + Math.cos(ang) * r, minX, maxX);
        const tz = THREE.MathUtils.clamp(cz + Math.sin(ang) * r, minZ, maxZ);
        if (!this.isInsideStaticCollider(tx, tz)) {
          return { x: tx, z: tz };
        }
      }
    }
    const resolved = this.resolveCollisions(cx, cz, getTerrainHeight(cx, cz), 0.72);
    return {
      x: THREE.MathUtils.clamp(resolved.x, minX, maxX),
      z: THREE.MathUtils.clamp(resolved.z, minZ, maxZ),
    };
  }

  private getClashBotGear(round: number, idx: number): { weaponId: WeaponId; vestHp: number } {
    const r1: WeaponId[] = ['g18', 'm500', 'usp', 'm1873'];
    const r2: WeaponId[] = ['mp5', 'ump', 'mac10', 'bizon', 'm1014', 'mag7'];
    const r3: WeaponId[] = ['mp40', 'thompson', 'm1887', 'm4a1', 'scar', 'famas', 'ak47'];
    const r5: WeaponId[] = ['groza', 'ak47', 'xm8', 'mp40', 'm1887', 'woodpecker', 'awm'];
    if (round <= 1) return { weaponId: r1[idx % r1.length], vestHp: 0 };
    if (round === 2) return { weaponId: r2[(idx + round) % r2.length], vestHp: 65 };
    if (round <= 4) return { weaponId: r3[(idx + round) % r3.length], vestHp: 115 };
    return { weaponId: r5[(idx + round) % r5.length], vestHp: 165 };
  }

  private addClashCash(amount: number, label: string) {
    if (this.mode !== 'clash_squad' || amount <= 0) return;
    this.clashCash = Math.min(CLASH_MAX_CASH, this.clashCash + amount);
    this.clashLastReward = { amount, label, time: performance.now() };
  }

  private startClashRound() {
    this.activeFinisher = null;
    this.combatBanner = null;
    this.clearBotsAndGloos();
    this.clearSmokeClouds();
    this.phase = 'combat';
    this.roundWinner = null;
    this.roundReason = null;
    this.spectatingBotId = null;
    this.isFiring = false;
    this.isAds = false;
    this.applyMatchLighting(0, true);
    this.isReloading = false;
    this.isHealing = false;
    this.isCrouching = false;
    this.sprintLocked = false;
    this.hp = 200;
    this.maxHp = 200;

    const round = this.squadScore.round;
    const keepGear = this.clashSurvivedPrevRound && round > 1;
    const meleeId = this.getDefaultMeleeWeapon();

    if (keepGear) {
      if (this.slots[0]) {
        const d0 = WEAPONS[this.slots[0].weaponId];
        this.slots[0] = {
          weaponId: this.slots[0].weaponId,
          magAmmo: d0.magSize,
          reserveAmmo: d0.magSize * 6,
          ...(this.slots[0].scope ? { scope: this.slots[0].scope } : {}),
        };
      }
      if (this.slots[1]) {
        const d1 = WEAPONS[this.slots[1].weaponId];
        this.slots[1] = {
          weaponId: this.slots[1].weaponId,
          magAmmo: d1.magSize,
          reserveAmmo: d1.magSize * 6,
          ...(this.slots[1].scope ? { scope: this.slots[1].scope } : {}),
        };
      }
      if (!this.slots[0] && !this.slots[1]) {
        const uspDef = WEAPONS.usp;
        this.slots[1] = { weaponId: 'usp', magAmmo: uspDef.magSize, reserveAmmo: uspDef.magSize * 6 };
      }
      if (!this.slots[2]) {
        this.slots[2] = { weaponId: meleeId, magAmmo: 1, reserveAmmo: 0 };
      }
      this.activeSlot = this.slots[0] ? 0 : 1;
    } else {
      const uspDef = WEAPONS.usp;
      this.vestLevel = 0;
      this.vestHp = 0;
      this.helmetLevel = 0;
      this.medkits = 0;
      this.glooWalls = 0;
      this.ep = 0;
      this.scopeBag = [];
      this.slots = [
        null,
        { weaponId: 'usp', magAmmo: uspDef.magSize, reserveAmmo: uspDef.magSize * 6 },
        { weaponId: meleeId, magAmmo: 1, reserveAmmo: 0 },
      ];
      this.activeSlot = 1;
    }

    const roundActive = this.slots[this.activeSlot];
    this.rebuildPlayerRig(this.selectedChar, roundActive?.weaponId || meleeId);
    if (roundActive) {
      this.setPlayerEquippedMesh(roundActive.weaponId, roundActive.scope);
    }
    this.playerRig.vestMesh.visible = this.vestLevel > 0;
    this.playerRig.helmetMesh.visible = this.helmetLevel > 0;

    // Rotate arena & swap sides each round like Free Fire Clash Squad
    const arena = CLASH_ARENAS[(round - 1) % CLASH_ARENAS.length];
    const sideSign = round % 2 === 1 ? 1 : -1;
    this.clashArenaName = arena.name;
    this.clashArenaCenter = { x: arena.cx, z: arena.cz };
    this.clashAllySpawn = {
      x: THREE.MathUtils.clamp(arena.cx, -MAP_HALF_SIZE + 20, MAP_HALF_SIZE - 20),
      z: THREE.MathUtils.clamp(arena.cz + sideSign * arena.halfSpan, -MAP_HALF_SIZE + 20, MAP_HALF_SIZE - 20),
    };
    this.clashEnemySpawn = {
      x: THREE.MathUtils.clamp(arena.cx, -MAP_HALF_SIZE + 20, MAP_HALF_SIZE - 20),
      z: THREE.MathUtils.clamp(arena.cz - sideSign * arena.halfSpan, -MAP_HALF_SIZE + 20, MAP_HALF_SIZE - 20),
    };

    const pSpawn = this.findClearClashSpawn(
      this.clashAllySpawn.x,
      this.clashAllySpawn.z,
      this.clashAllySpawn.x,
      this.clashAllySpawn.z
    );
    this.px = pSpawn.x;
    this.pz = pSpawn.z;
    this.py = Math.max(-1.5, getTerrainHeight(this.px, this.pz));
    this.pvy = 0;
    this.onGround = true;
    this.pyaw = Math.atan2(-(arena.cx - this.px), -(arena.cz - this.pz));
    this.ppitch = 0.04;
    this.antiCheat.resetRoundPosition(this.px, this.py, this.pz);

    // Position glowing protective barriers around both spawn boxes
    this.clashAllyBarrier.position.set(
      this.clashAllySpawn.x,
      Math.max(-1.5, getTerrainHeight(this.clashAllySpawn.x, this.clashAllySpawn.z)),
      this.clashAllySpawn.z
    );
    this.clashEnemyBarrier.position.set(
      this.clashEnemySpawn.x,
      Math.max(-1.5, getTerrainHeight(this.clashEnemySpawn.x, this.clashEnemySpawn.z)),
      this.clashEnemySpawn.z
    );
    this.clashBarrierGroup.visible = true;

    this.clashPhase = 'buy';
    this.clashPhaseTimerSec = CLASH_BUY_DURATION_SEC;
    this.clashFightBannerUntil = 0;

    this.zonePhase = 1;
    this.zoneTimerSec = 28;
    this.zoneShrinking = false;
    this.zoneCenter = { x: arena.cx, z: arena.cz };
    this.spawnSmokeCloudAt(arena.cx + sideSign * 2.5, arena.cz);
    this.zoneRadius = arena.halfSpan + 22;
    this.nextZoneCenter = { x: arena.cx, z: arena.cz };
    this.nextZoneRadius = 10;
    this.zoneMesh.visible = true;
    this.updateZoneMesh();

    // 3 Allies + 4 Enemies (scaled gear per round)
    this.spawnBots(3, 'clash_ally');
    this.spawnBots(4, 'clash_enemy');
    this.emitHud();
  }

  public startClashCombatNow() {
    if (this.mode !== 'clash_squad' || this.phase !== 'combat' || this.clashPhase !== 'buy') return;
    this.clashPhase = 'combat';
    this.clashPhaseTimerSec = CLASH_COMBAT_DURATION_SEC;
    this.clashFightBannerUntil = performance.now() + 1400;
    this.clashBarrierGroup.visible = false;
    soundEngine.unlock();
    soundEngine.playClashRoundStart();
    this.emitHud();
  }

  public buyClashItem(itemId: string): ClashBuyResult {
    if (this.mode !== 'clash_squad' || this.phase !== 'combat' || this.clashPhase !== 'buy') {
      return { ok: false, message: 'Tienda disponible solo en fase de compra' };
    }
    const item = CLASH_SHOP_ITEMS.find((entry) => entry.id === itemId);
    if (!item) {
      return { ok: false, message: 'Artículo no disponible' };
    }
    if (this.clashCash < item.price) {
      return { ok: false, message: 'Dinero insuficiente' };
    }

    if (item.gearKind === 'vest') {
      const targetLvl = item.level ?? 2;
      const maxHp = item.amount ?? CLASH_VEST_MAX_HP[targetLvl] ?? 130;
      if (this.vestLevel > targetLvl || (this.vestLevel === targetLvl && this.vestHp >= maxHp)) {
        return { ok: false, message: 'Chaleco al máximo' };
      }
      this.clashCash -= item.price;
      this.vestLevel = targetLvl;
      this.vestHp = maxHp;
      if (this.playerRig) this.playerRig.vestMesh.visible = true;
    } else if (item.gearKind === 'helmet') {
      const targetLvl = item.level ?? 2;
      if (this.helmetLevel >= targetLvl) {
        return { ok: false, message: 'Casco ya equipado' };
      }
      this.clashCash -= item.price;
      this.helmetLevel = targetLvl;
      if (this.playerRig) this.playerRig.helmetMesh.visible = true;
    } else if (item.gearKind === 'repair_kit') {
      if (this.vestLevel <= 0) {
        return { ok: false, message: 'Necesitas un chaleco primero' };
      }
      const maxHp = CLASH_VEST_MAX_HP[this.vestLevel] ?? 130;
      if (this.vestHp >= maxHp) {
        return { ok: false, message: 'Tu chaleco está intacto' };
      }
      this.clashCash -= item.price;
      this.vestHp = maxHp;
    } else if (item.gearKind === 'medkit') {
      if (this.medkits >= CLASH_MAX_MEDKITS) {
        return { ok: false, message: `Máximo ${CLASH_MAX_MEDKITS} botiquines` };
      }
      this.clashCash -= item.price;
      this.medkits = Math.min(CLASH_MAX_MEDKITS, this.medkits + (item.amount ?? 1));
    } else if (item.gearKind === 'gloo') {
      if (this.glooWalls >= CLASH_MAX_GLOO) {
        return { ok: false, message: `Máximo ${CLASH_MAX_GLOO} paredes gloo` };
      }
      this.clashCash -= item.price;
      this.glooWalls = Math.min(CLASH_MAX_GLOO, this.glooWalls + (item.amount ?? 1));
    } else if (item.gearKind === 'ep') {
      if (this.ep >= this.maxEp) {
        return { ok: false, message: 'EP al máximo' };
      }
      this.clashCash -= item.price;
      this.ep = Math.min(this.maxEp, this.ep + (item.amount ?? 100));
    } else if (item.gearKind === 'melee' && item.weaponId) {
      if (this.slots[2]?.weaponId === item.weaponId) {
        return { ok: false, message: 'Ya equipada' };
      }
      this.clashCash -= item.price;
      this.slots[2] = { weaponId: item.weaponId, magAmmo: 1, reserveAmmo: 0 };
      if (this.activeSlot === 2) {
        this.setPlayerEquippedMesh(item.weaponId);
      }
    } else if (item.gearKind === 'scope' && item.scopeId) {
      const res = this.acquireScope(item.scopeId, true);
      if (!res.ok) {
        return { ok: false, message: res.message };
      }
      this.clashCash -= item.price;
      soundEngine.unlock();
      soundEngine.playPickup();
      this.emitHud();
      return { ok: true, message: res.message };
    } else if (item.weaponId) {
      const wid = item.weaponId;
      const def = WEAPONS[wid];
      if (!def) return { ok: false, message: 'Arma no disponible' };
      if (this.slots[0]?.weaponId === wid || this.slots[1]?.weaponId === wid) {
        return { ok: false, message: 'Ya equipada' };
      }
      let targetIdx: 0 | 1 = 0;
      if (def.category === 'PISTOL') {
        if (!this.slots[1] || this.slots[1].weaponId === 'usp') targetIdx = 1;
        else if (!this.slots[0]) targetIdx = 0;
        else targetIdx = this.activeSlot === 0 ? 0 : 1;
      } else {
        if (!this.slots[0]) targetIdx = 0;
        else if (!this.slots[1] || this.slots[1].weaponId === 'usp') targetIdx = 1;
        else targetIdx = this.activeSlot === 1 ? 1 : 0;
      }
      this.clashCash -= item.price;
      this.slots[targetIdx] = this.createWeaponSlot(wid, 6, this.slots[targetIdx]);
      this.activeSlot = targetIdx;
      this.isReloading = false;
      this.isAds = false;
      this.setPlayerEquippedMesh(wid, this.slots[targetIdx]?.scope);
    } else {
      return { ok: false, message: 'Artículo no válido' };
    }

    soundEngine.unlock();
    soundEngine.playPickup();
    this.emitHud();
    return { ok: true, message: `Comprado: ${item.name}` };
  }

  private addBrCoins(amount: number, label: string) {
    if (this.mode !== 'br_bermuda' || amount <= 0) return;
    this.brCoins = Math.min(BR_MAX_COINS, this.brCoins + amount);
    this.brLastCoinEvent = { amount, label, time: performance.now() };
  }

  private spawnBrVendingMachines() {
    for (const spot of BR_VENDING_SPOTS) {
      let vx = THREE.MathUtils.clamp(spot.x, -MAP_HALF_SIZE + 22, MAP_HALF_SIZE - 22);
      let vz = THREE.MathUtils.clamp(spot.z, -MAP_HALF_SIZE + 22, MAP_HALF_SIZE - 22);

      const isClearSpot = (cx: number, cz: number): boolean => {
        if (this.isInsideStaticCollider(cx, cz, 1.55)) return false;
        for (const existing of this.vendingMachines) {
          if (Math.hypot(existing.x - cx, existing.z - cz) < 14) return false;
        }
        return true;
      };

      if (!isClearSpot(vx, vz)) {
        let found = false;
        for (let r = 4; r <= 28 && !found; r += 4) {
          for (let step = 0; step < 12; step++) {
            const ang = (step / 12) * Math.PI * 2;
            const cx = THREE.MathUtils.clamp(spot.x + Math.cos(ang) * r, -MAP_HALF_SIZE + 22, MAP_HALF_SIZE - 22);
            const cz = THREE.MathUtils.clamp(spot.z + Math.sin(ang) * r, -MAP_HALF_SIZE + 22, MAP_HALF_SIZE - 22);
            if (isClearSpot(cx, cz)) {
              vx = cx;
              vz = cz;
              found = true;
              break;
            }
          }
        }
      }

      const vy = getTerrainHeight(vx, vz);
      const yaw = Math.atan2(-vx, -vz);
      const mesh = buildVendingMachineMesh();
      mesh.position.set(vx, vy, vz);
      mesh.rotation.y = yaw;
      this.scene.add(mesh);

      const hx = Math.abs(Math.cos(yaw)) * 0.85 + Math.abs(Math.sin(yaw)) * 0.65;
      const hz = Math.abs(Math.sin(yaw)) * 0.85 + Math.abs(Math.cos(yaw)) * 0.65;
      const collider: ColliderBox = {
        minX: vx - hx,
        maxX: vx + hx,
        minZ: vz - hz,
        maxZ: vz + hz,
        maxY: vy + 2.65,
      };

      this.vendingMachines.push({
        id: spot.id,
        name: spot.name,
        x: vx,
        y: vy,
        z: vz,
        yaw,
        mesh,
        collider,
        ringMesh: mesh.getObjectByName('vendingGroundRing') ?? null,
      });

      // Guarantee a starter FF Coin pile right in front of each kiosk
      const coinX = THREE.MathUtils.clamp(vx + Math.sin(yaw) * 3.8, -MAP_HALF_SIZE + 16, MAP_HALF_SIZE - 16);
      const coinZ = THREE.MathUtils.clamp(vz + Math.cos(yaw) * 3.8, -MAP_HALF_SIZE + 16, MAP_HALF_SIZE - 16);
      this.createLootDrop({
        id: `coin_vm_${spot.id}`,
        type: 'coin',
        amount: 200,
        x: coinX,
        y: getTerrainHeight(coinX, coinZ),
        z: coinZ,
        label: '$200 Monedas FF',
      });
    }
  }

  private findNearbyVendingMachine(): { id: string; name: string; x: number; y: number; z: number; distance: number } | null {
    if (this.mode !== 'br_bermuda' || this.phase !== 'combat' || this.hp <= 0) return null;
    let best: { id: string; name: string; x: number; y: number; z: number; distance: number } | null = null;
    for (const v of this.vendingMachines) {
      if (Math.abs(v.y - this.py) > 3.2) continue;
      const dist = Math.hypot(v.x - this.px, v.z - this.pz);
      if (dist <= BR_VENDING_RANGE && (!best || dist < best.distance)) {
        best = { id: v.id, name: v.name, x: v.x, y: v.y, z: v.z, distance: dist };
      }
    }
    return best;
  }

  public buyBrVendingItem(itemId: string): ClashBuyResult {
    if (this.mode !== 'br_bermuda' || this.phase !== 'combat' || this.hp <= 0) {
      return { ok: false, message: 'Tienda disponible solo en Battle Royale' };
    }
    const nearby = this.findNearbyVendingMachine();
    if (!nearby) {
      return { ok: false, message: 'Acércate a una tienda' };
    }
    const item = BR_SHOP_ITEMS.find((entry) => entry.id === itemId);
    if (!item) {
      return { ok: false, message: 'Artículo no disponible' };
    }
    if (this.brCoins < item.price) {
      return { ok: false, message: 'Monedas insuficientes' };
    }

    let successMsg = `Comprado: ${item.name}`;

    if (item.gearKind === 'medkit') {
      if (this.medkits >= BR_MAX_MEDKITS) {
        return { ok: false, message: `Máximo ${BR_MAX_MEDKITS} botiquines` };
      }
      this.brCoins -= item.price;
      this.medkits = Math.min(BR_MAX_MEDKITS, this.medkits + (item.amount ?? 1));
    } else if (item.gearKind === 'gloo') {
      if (this.glooWalls >= BR_MAX_GLOO) {
        return { ok: false, message: `Máximo ${BR_MAX_GLOO} paredes gloo` };
      }
      this.brCoins -= item.price;
      this.glooWalls = Math.min(BR_MAX_GLOO, this.glooWalls + (item.amount ?? 2));
    } else if (item.gearKind === 'ammo') {
      if (!this.slots[0] && !this.slots[1]) {
        return { ok: false, message: 'Necesitas un arma primero' };
      }
      const addAmt = item.amount ?? 60;
      this.brCoins -= item.price;
      if (this.slots[0]) this.slots[0].reserveAmmo += addAmt;
      if (this.slots[1]) this.slots[1].reserveAmmo += addAmt;
      successMsg = `Munición +${addAmt}`;
    } else if (item.gearKind === 'vest') {
      const targetLvl = item.level ?? 2;
      const maxHp = item.amount ?? CLASH_VEST_MAX_HP[targetLvl] ?? 130;
      if (this.vestLevel > targetLvl || (this.vestLevel === targetLvl && this.vestHp >= maxHp)) {
        return { ok: false, message: 'Chaleco al máximo' };
      }
      this.brCoins -= item.price;
      this.vestLevel = targetLvl;
      this.vestHp = maxHp;
      if (this.playerRig) this.playerRig.vestMesh.visible = true;
    } else if (item.gearKind === 'helmet') {
      const targetLvl = item.level ?? 2;
      if (this.helmetLevel >= targetLvl) {
        return { ok: false, message: 'Casco ya equipado' };
      }
      this.brCoins -= item.price;
      this.helmetLevel = targetLvl;
      if (this.playerRig) this.playerRig.helmetMesh.visible = true;
    } else if (item.gearKind === 'repair_kit') {
      if (this.vestLevel <= 0) {
        return { ok: false, message: 'Necesitas un chaleco primero' };
      }
      const maxHp = CLASH_VEST_MAX_HP[this.vestLevel] ?? 130;
      if (this.vestHp >= maxHp) {
        return { ok: false, message: 'Tu chaleco está intacto' };
      }
      this.brCoins -= item.price;
      this.vestHp = maxHp;
      successMsg = 'Chaleco reparado';
    } else if (item.gearKind === 'ep') {
      if (this.ep >= this.maxEp) {
        return { ok: false, message: 'EP al máximo' };
      }
      this.brCoins -= item.price;
      this.ep = Math.min(this.maxEp, this.ep + (item.amount ?? 100));
    } else if (item.gearKind === 'uav') {
      const now = performance.now();
      const enemies = this.bots
        .filter((b) => b.alive && b.team === 'enemy' && b.state !== 'riding_plane')
        .sort(
          (a, b) =>
            Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz)
        )
        .slice(0, BR_UAV_MAX_TARGETS);
      if (enemies.length === 0) {
        return { ok: false, message: 'No hay enemigos detectables' };
      }
      this.brCoins -= item.price;
      for (const enemy of enemies) {
        enemy.markedUntil = now + BR_UAV_DURATION_MS;
      }
      successMsg = `UAV: ${enemies.length} enemigo${enemies.length === 1 ? '' : 's'} en radar`;
    } else if (item.gearKind === 'skill_charge') {
      if (!this.skillLoadout.active) {
        return { ok: false, message: 'Sin habilidad activa' };
      }
      if (this.skillCooldownEnd <= performance.now()) {
        return { ok: false, message: 'Tu habilidad ya está lista' };
      }
      this.brCoins -= item.price;
      this.skillCooldownEnd = 0;
      successMsg = 'Habilidad recargada';
    } else if (item.gearKind === 'melee' && item.weaponId) {
      if (this.slots[2]?.weaponId === item.weaponId) {
        return { ok: false, message: 'Ya equipada' };
      }
      this.brCoins -= item.price;
      this.slots[2] = { weaponId: item.weaponId, magAmmo: 1, reserveAmmo: 0 };
      if (this.activeSlot === 2) {
        this.setPlayerEquippedMesh(item.weaponId);
      }
    } else if (item.gearKind === 'scope' && item.scopeId) {
      const res = this.acquireScope(item.scopeId, true);
      if (!res.ok) {
        return { ok: false, message: res.message };
      }
      this.brCoins -= item.price;
      successMsg = res.message;
    } else if (item.weaponId) {
      const wid = item.weaponId;
      const def = WEAPONS[wid];
      if (!def) return { ok: false, message: 'Arma no disponible' };
      if (this.slots[0]?.weaponId === wid || this.slots[1]?.weaponId === wid) {
        return { ok: false, message: 'Ya equipada' };
      }
      let targetIdx: 0 | 1 = 0;
      if (!this.slots[0]) targetIdx = 0;
      else if (!this.slots[1]) targetIdx = 1;
      else targetIdx = this.activeSlot === 1 ? 1 : 0;

      this.brCoins -= item.price;
      this.slots[targetIdx] = this.createWeaponSlot(wid, 5, this.slots[targetIdx]);
      this.activeSlot = targetIdx;
      this.isReloading = false;
      this.isAds = false;
      this.setPlayerEquippedMesh(wid, this.slots[targetIdx]?.scope);
    } else {
      return { ok: false, message: 'Artículo no válido' };
    }

    soundEngine.unlock();
    soundEngine.playPickup();
    this.emitHud();
    return { ok: true, message: successMsg };
  }

  public reviveBrAlly(botId: string): ClashBuyResult {
    if (this.mode !== 'br_bermuda' || this.phase !== 'combat' || this.hp <= 0) {
      return { ok: false, message: 'No disponible en este momento' };
    }
    const nearby = this.findNearbyVendingMachine();
    if (!nearby) {
      return { ok: false, message: 'Acércate a una tienda' };
    }
    const bot = this.bots.find((b) => b.id === botId && b.team === 'ally');
    if (!bot) {
      return { ok: false, message: 'Compañero no encontrado' };
    }
    if (bot.alive && !bot.knocked) {
      return { ok: false, message: `${bot.name} ya está en pie` };
    }
    if (bot.beingFinished) {
      return { ok: false, message: `${bot.name} está siendo rematado` };
    }
    if (this.brCoins < BR_REVIVE_COST) {
      return { ok: false, message: 'Monedas insuficientes' };
    }

    this.brCoins -= BR_REVIVE_COST;
    const wasEliminated = !bot.alive;

    bot.hp = 200;
    bot.maxHp = 200;
    bot.vestHp = 60;
    bot.alive = true;
    bot.knocked = false;
    bot.knockedAt = 0;
    bot.bleedHp = 200;
    bot.maxBleedHp = 200;
    bot.beingFinished = false;
    bot.playerDamageDealt = 0;
    bot.knockedBy = null;
    bot.knockedByPlayer = false;
    bot.knockedWeapon = '';
    bot.knockedHeadshot = false;
    bot.markedUntil = 0;
    bot.rig.bodyPivot.position.y = 0.9;
    bot.rig.bodyPivot.rotation.set(0, 0, 0);
    bot.rig.weaponSocket.visible = true;
    bot.rig.root.visible = true;
    bot.rig.vestMesh.visible = true;
    bot.shadowMesh.visible = true;
    bot.shadowMesh.scale.set(1, 1, 1);
    bot.downedRingMesh.visible = false;

    if (wasEliminated) {
      const ang = (bot.squadSlot - 1) * 2.1 + Math.random() * 0.5;
      const rx = THREE.MathUtils.clamp(nearby.x + Math.cos(ang) * 6, -MAP_HALF_SIZE + 18, MAP_HALF_SIZE - 18);
      const rz = THREE.MathUtils.clamp(nearby.z + Math.sin(ang) * 6, -MAP_HALF_SIZE + 18, MAP_HALF_SIZE - 18);
      const gy = getTerrainHeight(rx, rz);
      bot.x = rx;
      bot.z = rz;
      bot.y = gy + 42;
      bot.vy = 0;
      bot.glideVx = 0;
      bot.glideVz = 0;
      bot.state = 'parachute';
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.shadowMesh.position.set(bot.x, gy + 0.04, bot.z);
    } else {
      const gy = getTerrainHeight(bot.x, bot.z);
      bot.y = gy;
      bot.vy = 0;
      bot.state = 'roam';
      bot.rig.root.position.set(bot.x, bot.y, bot.z);
      bot.shadowMesh.position.set(bot.x, gy + 0.04, bot.z);
    }

    this.brReviveBanner = {
      allyName: bot.name,
      droppedByParachute: wasEliminated,
      time: performance.now(),
    };
    soundEngine.unlock();
    soundEngine.playClashRoundStart();
    soundEngine.playHeal();
    this.emitHud();
    return {
      ok: true,
      message: wasEliminated
        ? `${bot.name} regresa en paracaídas`
        : `${bot.name} volvió a la pelea`,
    };
  }

  private finishClashRound(winner: 'ally' | 'enemy', reason?: string) {
    if (this.mode !== 'clash_squad' || this.phase !== 'combat' || this.roundResetAt > 0) return;
    this.cancelFinisher(true);
    this.isFiring = false;
    this.isAds = false;
    this.clashBarrierGroup.visible = false;
    this.clashPhase = 'round_end';
    this.clashPhaseTimerSec = 0;
    this.clashSurvivedPrevRound = this.hp > 0;
    this.roundWinner = winner;
    this.roundReason = reason ?? null;

    if (winner === 'ally') {
      this.squadScore.ally++;
      this.clashLossStreak = 0;
      this.addClashCash(CLASH_WIN_REWARD, 'Victoria de ronda');
      this.addMatchRankGain(45, 'Ronda para Vengadores');
      if (this.squadScore.ally >= CLASH_MAX_WINS) {
        this.endMatch(true);
        return;
      }
    } else {
      this.squadScore.enemy++;
      const lossBonus = CLASH_LOSS_REWARDS[Math.min(this.clashLossStreak, CLASH_LOSS_REWARDS.length - 1)];
      this.clashLossStreak++;
      this.addClashCash(lossBonus, 'Bono de ronda');
      if (this.squadScore.enemy >= CLASH_MAX_WINS) {
        this.endMatch(false);
        return;
      }
    }

    this.roundResetAt = performance.now() + 2600;
    this.emitHud();
  }

  private resolveClashTimeout() {
    if (this.mode !== 'clash_squad' || this.phase !== 'combat' || this.roundResetAt > 0) return;
    const standingAllies =
      this.bots.filter((b) => b.alive && !b.knocked && b.team === 'ally').length + (this.hp > 0 ? 1 : 0);
    const standingEnemies = this.bots.filter((b) => b.alive && !b.knocked && b.team === 'enemy').length;
    if (standingAllies !== standingEnemies) {
      this.finishClashRound(standingAllies > standingEnemies ? 'ally' : 'enemy', 'Tiempo agotado');
      return;
    }
    const aliveAllies =
      this.bots.filter((b) => b.alive && b.team === 'ally').length + (this.hp > 0 ? 1 : 0);
    const aliveEnemies = this.bots.filter((b) => b.alive && b.team === 'enemy').length;
    if (aliveAllies !== aliveEnemies) {
      this.finishClashRound(aliveAllies > aliveEnemies ? 'ally' : 'enemy', 'Tiempo agotado');
      return;
    }
    const allyHp =
      this.bots
        .filter((b) => b.alive && b.team === 'ally')
        .reduce((sum, b) => sum + Math.max(0, b.hp), 0) + Math.max(0, this.hp);
    const enemyHp = this.bots
      .filter((b) => b.alive && b.team === 'enemy')
      .reduce((sum, b) => sum + Math.max(0, b.hp), 0);
    this.finishClashRound(allyHp >= enemyHp ? 'ally' : 'enemy', 'Tiempo agotado');
  }

  public jumpFromPlane() {
    if (this.phase !== 'plane') return;
    if (this.mode === 'br_bermuda' && this.brPlaneStage !== 'flying') return;
    this.phase = 'skydiving';
    this.pvy = -12;

    // Exit cleanly behind the open rear cargo ramp while keeping the plane flying across Bermuda
    const dx = this.planeEnd.x - this.planeStart.x;
    const dz = this.planeEnd.z - this.planeStart.z;
    const dLen = Math.max(0.001, Math.hypot(dx, dz));
    const planeFwdX = dx / dLen;
    const planeFwdZ = dz / dLen;
    this.px = THREE.MathUtils.clamp(
      this.dropPlane.position.x - planeFwdX * 10.6,
      -MAP_HALF_SIZE + 16,
      MAP_HALF_SIZE - 16
    );
    this.pz = THREE.MathUtils.clamp(
      this.dropPlane.position.z - planeFwdZ * 10.6,
      -MAP_HALF_SIZE + 16,
      MAP_HALF_SIZE - 16
    );
    this.py = Math.max(getTerrainHeight(this.px, this.pz) + 22, this.dropPlane.position.y - 2.6);

    const rightX = Math.cos(this.pyaw);
    const rightZ = -Math.sin(this.pyaw);
    const forwardX = -Math.sin(this.pyaw);
    const forwardZ = -Math.cos(this.pyaw);
    const lateralOffsets = [-3.2, 3.2, 0];
    let allyIdx = 0;
    for (const b of this.bots) {
      if (!b.alive || b.team !== 'ally' || b.state !== 'riding_plane') continue;
      const lat = lateralOffsets[allyIdx % lateralOffsets.length];
      const back = allyIdx === 2 ? -3.4 : -1.8;
      b.x = THREE.MathUtils.clamp(
        this.px + rightX * lat + forwardX * back,
        -MAP_HALF_SIZE + 16,
        MAP_HALF_SIZE - 16
      );
      b.z = THREE.MathUtils.clamp(
        this.pz + rightZ * lat + forwardZ * back,
        -MAP_HALF_SIZE + 16,
        MAP_HALF_SIZE - 16
      );
      b.y = Math.max(getTerrainHeight(b.x, b.z) + 12, this.py + 0.6 + allyIdx * 0.4);
      b.glideVx = 0;
      b.glideVz = 0;
      b.state = 'skydiving';
      b.rig.root.visible = true;
      b.shadowMesh.visible = true;
      b.rig.root.position.set(b.x, b.y, b.z);
      b.shadowMesh.position.set(b.x, getTerrainHeight(b.x, b.z) + 0.04, b.z);
      allyIdx++;
    }

    soundEngine.stopPlaneAmbience(false);
    soundEngine.playPlaneJumpWhoosh();
    this.emitHud();
  }

  public openParachute() {
    if (this.phase !== 'skydiving') return;
    this.phase = 'parachute';
    this.pvy = -7.5;
  }

  private spawnBots(count: number, kind: 'br' | 'br_ally' | 'training' | 'clash_ally' | 'clash_enemy') {
    const charIds: CharacterId[] = ['kelly', 'alok', 'hayato', 'moco'];
    const weapons: WeaponId[] = [
      'm4a1',
      'scar',
      'ak47',
      'groza',
      'famas',
      'xm8',
      'aug',
      'mp40',
      'ump',
      'mp5',
      'p90',
      'thompson',
      'vector',
      'bizon',
      'm1887',
      'm1014',
      'spas12',
      'mag7',
      'm60',
      'sks',
      'woodpecker',
      'ac80',
    ];

    // Shuffle drop sectors for BR so survivors disperse into genuinely different zones every match
    const brSectors: { x: number; z: number }[] = [
      ...MAP_POIS.map((p) => ({ x: p.x, z: p.z })),
      { x: 95, z: -220 },
      { x: -115, z: 225 },
      { x: 225, z: 95 },
      { x: -235, z: -115 },
      { x: 210, z: -180 },
      { x: -60, z: -235 },
    ];
    for (let s = brSectors.length - 1; s > 0; s--) {
      const j = Math.floor(Math.random() * (s + 1));
      const tmp = brSectors[s];
      brSectors[s] = brSectors[j];
      brSectors[j] = tmp;
    }

    const brTeamSizeCount = BR_TEAM_SIZE_META[this.brTeamSize].teamSize;
    const brSquadAnchors: Array<{ x: number; z: number; y: number; gx: number; gz: number }> = [];
    if (kind === 'br' && brTeamSizeCount > 1) {
      const numSquads = Math.ceil(count / brTeamSizeCount);
      for (let sq = 0; sq < numSquads; sq++) {
        const sector = brSectors[sq % brSectors.length];
        const a = Math.random() * Math.PI * 2;
        const r = 10 + Math.random() * 48;
        const glideAng = Math.random() * Math.PI * 2;
        const glideSpd = 2.8 + Math.random() * 3.8;
        brSquadAnchors.push({
          x: THREE.MathUtils.clamp(sector.x + Math.cos(a) * r, -MAP_HALF_SIZE + 36, MAP_HALF_SIZE - 36),
          z: THREE.MathUtils.clamp(sector.z + Math.sin(a) * r, -MAP_HALF_SIZE + 36, MAP_HALF_SIZE - 36),
          y: 82 + Math.random() * 38,
          gx: Math.cos(glideAng) * glideSpd,
          gz: Math.sin(glideAng) * glideSpd,
        });
      }
    }

    for (let i = 0; i < count; i++) {
      const isAlly = kind === 'clash_ally' || kind === 'br_ally';
      const invitedAlly = kind === 'br_ally' ? this.brAllies[i] : undefined;
      if (kind === 'br_ally' && !invitedAlly) continue;
      const charId: CharacterId =
        invitedAlly && CHARACTERS[invitedAlly.selectedCharacter]
          ? invitedAlly.selectedCharacter
          : charIds[i % charIds.length];
      const preferredAllyWeapon =
        invitedAlly?.favoriteWeapon &&
        WEAPONS[invitedAlly.favoriteWeapon] &&
        WEAPONS[invitedAlly.favoriteWeapon].category !== 'MELEE'
          ? invitedAlly.favoriteWeapon
          : 'm4a1';
      const isClashBot = kind === 'clash_ally' || kind === 'clash_enemy';
      const clashGear = isClashBot ? this.getClashBotGear(this.squadScore.round, i) : null;
      const weaponId: WeaponId =
        kind === 'br_ally'
          ? preferredAllyWeapon
          : clashGear
            ? clashGear.weaponId
            : weapons[i % weapons.length];
      const rig = invitedAlly
        ? buildCharacterRig(
            CHARACTERS[charId],
            weaponId,
            false,
            invitedAlly.equippedCosmetics,
            invitedAlly.equippedWeaponSkins
          )
        : buildCharacterRig(CHARACTERS[charId], weaponId, true);
      if (invitedAlly) {
        rig.angelWings.visible = Boolean(invitedAlly.equippedCosmetics?.wings);
      }
      if (clashGear) {
        rig.vestMesh.visible = clashGear.vestHp > 0;
      }

      let bx = 0;
      let bz = 0;
      let by = 0;
      let glideVx = 0;
      let glideVz = 0;
      let state: BotEntity['state'] = 'roam';
      let squadId = `solo_${i}`;
      let squadSlot = 1;
      let squadColor = '#ef4444';

      if (kind === 'br_ally') {
        bx = this.px;
        bz = this.pz;
        by = this.py;
        state = 'riding_plane';
        squadId = 'player_squad';
        squadSlot = i + 2;
        squadColor = SQUAD_SLOT_COLORS[(i + 1) % SQUAD_SLOT_COLORS.length];
      } else if (kind === 'br') {
        if (brTeamSizeCount > 1) {
          const sqIdx = Math.floor(i / brTeamSizeCount);
          const memberIdx = i % brTeamSizeCount;
          const anchor = brSquadAnchors[sqIdx];
          const spreadAng = (memberIdx / brTeamSizeCount) * Math.PI * 2 + sqIdx * 0.6;
          const spreadR = 4.5 + Math.random() * 6.5;
          bx = THREE.MathUtils.clamp(
            anchor.x + Math.cos(spreadAng) * spreadR,
            -MAP_HALF_SIZE + 30,
            MAP_HALF_SIZE - 30
          );
          bz = THREE.MathUtils.clamp(
            anchor.z + Math.sin(spreadAng) * spreadR,
            -MAP_HALF_SIZE + 30,
            MAP_HALF_SIZE - 30
          );
          by = anchor.y + (Math.random() - 0.5) * 6;
          glideVx = anchor.gx + (Math.random() - 0.5) * 0.8;
          glideVz = anchor.gz + (Math.random() - 0.5) * 0.8;
          squadId = `enemy_sq_${sqIdx}`;
          squadSlot = memberIdx + 1;
        } else {
          const sector = brSectors[i % brSectors.length];
          const a = Math.random() * Math.PI * 2;
          const r = 10 + Math.random() * 68;
          bx = THREE.MathUtils.clamp(sector.x + Math.cos(a) * r, -MAP_HALF_SIZE + 30, MAP_HALF_SIZE - 30);
          bz = THREE.MathUtils.clamp(sector.z + Math.sin(a) * r, -MAP_HALF_SIZE + 30, MAP_HALF_SIZE - 30);
          by = 78 + Math.random() * 44;
          const glideAng = Math.random() * Math.PI * 2;
          const glideSpd = 3.2 + Math.random() * 4.4;
          glideVx = Math.cos(glideAng) * glideSpd;
          glideVz = Math.sin(glideAng) * glideSpd;
          squadId = `solo_${i}`;
          squadSlot = 1;
        }
        state = 'skydiving';
      } else if (kind === 'clash_ally') {
        const allyOffsets = [
          { dx: -5.2, dz: -1.4 },
          { dx: 5.2, dz: -1.4 },
          { dx: 0, dz: 3.1 },
        ];
        const off = allyOffsets[i % allyOffsets.length];
        const pos = this.findClearClashSpawn(
          this.clashAllySpawn.x + off.dx,
          this.clashAllySpawn.z + off.dz,
          this.clashAllySpawn.x,
          this.clashAllySpawn.z
        );
        bx = pos.x;
        bz = pos.z;
        by = Math.max(-1.5, getTerrainHeight(bx, bz));
        squadId = 'player_squad';
        squadSlot = i + 2;
        squadColor = SQUAD_SLOT_COLORS[(i + 1) % SQUAD_SLOT_COLORS.length];
      } else if (kind === 'clash_enemy') {
        const enemyOffsets = [
          { dx: -6.2, dz: 0 },
          { dx: -2.1, dz: 1.5 },
          { dx: 2.1, dz: 1.5 },
          { dx: 6.2, dz: 0 },
        ];
        const off = enemyOffsets[i % enemyOffsets.length];
        const pos = this.findClearClashSpawn(
          this.clashEnemySpawn.x + off.dx,
          this.clashEnemySpawn.z + off.dz,
          this.clashEnemySpawn.x,
          this.clashEnemySpawn.z
        );
        bx = pos.x;
        bz = pos.z;
        by = Math.max(-1.5, getTerrainHeight(bx, bz));
        squadId = 'clash_enemy_sq';
        squadSlot = i + 1;
      } else {
        // training
        const a = (i / count) * Math.PI * 2;
        const r = 24 + (i % 3) * 10;
        bx = Math.cos(a) * r;
        bz = Math.sin(a) * r;
        by = getTerrainHeight(bx, bz);
        squadId = `train_${i}`;
        squadSlot = 1;
      }

      rig.root.position.set(bx, by, bz);
      rig.root.visible = state !== 'riding_plane';
      this.scene.add(rig.root);

      const shadowMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.1, 1.1),
        new THREE.MeshBasicMaterial({
          map: this.contactShadowTex,
          transparent: true,
          depthWrite: false,
          opacity: 0.45,
        })
      );
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.set(bx, getTerrainHeight(bx, bz) + 0.04, bz);
      shadowMesh.visible = state !== 'riding_plane';
      this.scene.add(shadowMesh);

      const name =
        kind === 'br_ally'
          ? invitedAlly?.nickname?.trim() || 'Aliado'
          : kind === 'clash_ally'
            ? `Vengador_${i + 1}`
            : kind === 'clash_enemy'
              ? `Villano_${i + 1}`
              : BOT_NAMES[(i + Math.floor(Math.random() * 5)) % BOT_NAMES.length];

      const downedRingMesh = new THREE.Mesh(
        new THREE.RingGeometry(0.42, 0.62, 24),
        new THREE.MeshBasicMaterial({
          color: isAlly ? '#38bdf8' : '#ef4444',
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      downedRingMesh.rotation.x = -Math.PI / 2;
      downedRingMesh.position.set(bx, getTerrainHeight(bx, bz) + 0.05, bz);
      downedRingMesh.visible = false;
      this.scene.add(downedRingMesh);

      this.bots.push({
        id: `bot_${kind}_${i}_${Date.now()}`,
        name,
        team: isAlly ? 'ally' : 'enemy',
        squadId,
        squadSlot,
        squadColor,
        charId,
        rig,
        shadowMesh,
        x: bx,
        y: by,
        z: bz,
        vy: 0,
        yaw: isClashBot
          ? Math.atan2(this.clashArenaCenter.x - bx, this.clashArenaCenter.z - bz)
          : Math.random() * Math.PI * 2,
        hp: 200,
        maxHp: 200,
        vestHp: clashGear
          ? clashGear.vestHp
          : kind === 'br_ally'
            ? 55
            : 40,
        alive: true,
        weaponId,
        state,
        targetX: bx,
        targetZ: bz,
        nextDecisionTime: 0,
        lastShotTime: 0,
        lastFiringTime: -10,
        markedUntil: 0,
        glooCooldown: 0,
        recoilKick: 0,
        glideVx,
        glideVz,
        planeJumpAt: 1,
        dropTargetX: bx,
        dropTargetZ: bz,
        joinedAtSec: 0,
        playerDamageDealt: 0,
        knocked: false,
        knockedAt: 0,
        bleedHp: 200,
        maxBleedHp: 200,
        knockedBy: null,
        knockedByPlayer: false,
        knockedWeapon: '',
        knockedHeadshot: false,
        beingFinished: false,
        downedRingMesh,
      });
    }
  }

  private spawnIslandLoot(count: number) {
    type LootSpec = {
      type: LootItem['type'];
      weaponId?: WeaponId;
      scopeId?: ScopeId;
      level?: 1 | 2 | 3;
      label: string;
      amount: number;
    };

    // Garantizar que TODAS las armas de Free Fire aparezcan repartidas por el mapa
    const allWeaponDrops: LootSpec[] = EQUIPPABLE_WEAPONS.map((wid) => ({
      type: 'weapon',
      weaponId: wid,
      label: WEAPONS[wid].name,
      amount: WEAPONS[wid].magSize,
    }));

    // Mezclar armas para que su distribución por el mapa varíe cada partida
    for (let i = allWeaponDrops.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = allWeaponDrops[i];
      allWeaponDrops[i] = allWeaponDrops[j];
      allWeaponDrops[j] = tmp;
    }

    const commonWeaponBoost: WeaponId[] = [
      'm4a1',
      'scar',
      'ak47',
      'mp40',
      'ump',
      'mp5',
      'm1887',
      'm1014',
      'thompson',
      'xm8',
      'famas',
      'g18',
      'deagle',
      'm500',
      'sks',
      'kar98k',
      'woodpecker',
      'p90',
      'vector',
      'katana',
      'pan',
    ];

    const suppliesPool: LootSpec[] = [
      { type: 'medkit', label: 'Botiquín', amount: 1 },
      { type: 'medkit', label: 'Botiquín', amount: 1 },
      { type: 'gloo', label: 'Pared Gloo', amount: 2 },
      { type: 'gloo', label: 'Pared Gloo', amount: 3 },
      { type: 'vest', level: 1, label: 'Chaleco Nv.1', amount: 75 },
      { type: 'vest', level: 2, label: 'Chaleco Nv.2', amount: 120 },
      { type: 'vest', level: 3, label: 'Chaleco Nv.3', amount: 180 },
      { type: 'helmet', level: 1, label: 'Casco Nv.1', amount: 1 },
      { type: 'helmet', level: 2, label: 'Casco Nv.2', amount: 1 },
      { type: 'helmet', level: 3, label: 'Casco Nv.3', amount: 1 },
      { type: 'ammo', label: 'Munición', amount: 45 },
      { type: 'ammo', label: 'Munición', amount: 60 },
      { type: 'coin', label: '$100 Monedas FF', amount: 100 },
      { type: 'coin', label: '$100 Monedas FF', amount: 100 },
      { type: 'coin', label: '$200 Monedas FF', amount: 200 },
      { type: 'coin', label: '$200 Monedas FF', amount: 200 },
      { type: 'coin', label: '$300 Monedas FF', amount: 300 },
      { type: 'coin', label: '$500 Monedas FF', amount: 500 },
      { type: 'scope', scopeId: '2x', label: 'Mira 2x', amount: 1 },
      { type: 'scope', scopeId: '2x', label: 'Mira 2x', amount: 1 },
      { type: 'scope', scopeId: '4x', label: 'Mira 4x', amount: 1 },
      { type: 'scope', scopeId: '4x', label: 'Mira 4x', amount: 1 },
      { type: 'scope', scopeId: '6x', label: 'Mira 6x', amount: 1 },
      { type: 'scope', scopeId: 'thermal', label: 'Mira Térmica', amount: 1 },
      { type: 'scope', scopeId: 'night', label: 'Mira Nocturna', amount: 1 },
      ...commonWeaponBoost.map((wid) => ({
        type: 'weapon' as const,
        weaponId: wid,
        label: WEAPONS[wid].name,
        amount: WEAPONS[wid].magSize,
      })),
    ];

    const spawnList: LootSpec[] = [...allWeaponDrops];
    while (spawnList.length < count) {
      const nextExtra =
        spawnList.length < allWeaponDrops.length * 2
          ? allWeaponDrops[spawnList.length % allWeaponDrops.length]
          : suppliesPool[Math.floor(Math.random() * suppliesPool.length)];
      spawnList.push(nextExtra);
    }

    for (let i = 0; i < spawnList.length; i++) {
      const def = spawnList[i];
      let lx = 0;
      let lz = 0;
      if (i < this.spawnPoints.length * 3) {
        const sp = this.spawnPoints[i % this.spawnPoints.length];
        lx = sp.x + (Math.random() - 0.5) * 11;
        lz = sp.z + (Math.random() - 0.5) * 11;
      } else {
        const poi = MAP_POIS[i % MAP_POIS.length];
        const a = Math.random() * Math.PI * 2;
        const r = 4 + Math.random() * 28;
        lx = poi.x + Math.cos(a) * r;
        lz = poi.z + Math.sin(a) * r;
      }
      lx = THREE.MathUtils.clamp(lx, -MAP_HALF_SIZE + 18, MAP_HALF_SIZE - 18);
      lz = THREE.MathUtils.clamp(lz, -MAP_HALF_SIZE + 18, MAP_HALF_SIZE - 18);
      const ly = getTerrainHeight(lx, lz);
      this.createLootDrop({
        id: `loot_${i}`,
        type: def.type,
        weaponId: def.weaponId,
        scopeId: def.scopeId,
        level: def.level,
        amount: def.amount,
        x: lx,
        y: ly,
        z: lz,
        label: def.label,
      });
    }

    // Extra FF Coin piles across every Bermuda POI
    const coinValues = [100, 200, 300];
    MAP_POIS.forEach((poi, pIdx) => {
      for (let c = 0; c < 3; c++) {
        const ang = (c / 3) * Math.PI * 2 + Math.random() * 0.9;
        const rad = 8 + Math.random() * Math.max(14, poi.radius - 10);
        const cx = THREE.MathUtils.clamp(poi.x + Math.cos(ang) * rad, -MAP_HALF_SIZE + 18, MAP_HALF_SIZE - 18);
        const cz = THREE.MathUtils.clamp(poi.z + Math.sin(ang) * rad, -MAP_HALF_SIZE + 18, MAP_HALF_SIZE - 18);
        const val = coinValues[(pIdx + c) % coinValues.length];
        this.createLootDrop({
          id: `coin_poi_${pIdx}_${c}`,
          type: 'coin',
          amount: val,
          x: cx,
          y: getTerrainHeight(cx, cz),
          z: cz,
          label: `$${val} Monedas FF`,
        });
      }
    });

    // Guaranteed Free Fire scopes distributed across every Bermuda POI (5 per POI: always 2x + 4x, plus 6x/thermal/night)
    const extraScopes: ScopeId[] = [
      '2x', '2x', '2x', '2x', '2x',
      '4x', '4x', '4x', '4x',
      '6x', '6x', '6x', '6x', '6x', '6x', '6x', '6x',
      'thermal', 'thermal', 'thermal', 'thermal', 'thermal', 'thermal', 'thermal',
      'night', 'night', 'night', 'night', 'night', 'night',
    ];
    for (let i = extraScopes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = extraScopes[i];
      extraScopes[i] = extraScopes[j];
      extraScopes[j] = tmp;
    }
    let scopeSeq = 0;
    const placePoiScope = (poi: (typeof MAP_POIS)[number], scopeId: ScopeId, slotIndex: number) => {
      const ang = (slotIndex / 5) * Math.PI * 2 + Math.random() * 0.7;
      const rad = 5 + Math.random() * Math.max(12, poi.radius - 8);
      const rawX = THREE.MathUtils.clamp(poi.x + Math.cos(ang) * rad, -MAP_HALF_SIZE + 18, MAP_HALF_SIZE - 18);
      const rawZ = THREE.MathUtils.clamp(poi.z + Math.sin(ang) * rad, -MAP_HALF_SIZE + 18, MAP_HALF_SIZE - 18);
      const rawY = getTerrainHeight(rawX, rawZ);
      const clear = this.resolveCollisions(rawX, rawZ, rawY + 0.5, 0.9);
      this.createLootDrop({
        id: `scope_poi_${scopeSeq++}_${scopeId}`,
        type: 'scope',
        scopeId,
        amount: 1,
        x: clear.x,
        y: getTerrainHeight(clear.x, clear.z),
        z: clear.z,
        label: SCOPES[scopeId].name,
      });
    };
    MAP_POIS.forEach((poi, pIdx) => {
      placePoiScope(poi, '2x', 0);
      placePoiScope(poi, '4x', 1);
      placePoiScope(poi, extraScopes[pIdx * 3] ?? '6x', 2);
      placePoiScope(poi, extraScopes[pIdx * 3 + 1] ?? 'thermal', 3);
      placePoiScope(poi, extraScopes[pIdx * 3 + 2] ?? 'night', 4);
    });

    // Tactical smoke screens at 3 central Bermuda POIs so Mira Térmica shines in BR matches
    MAP_POIS.slice(0, 3).forEach((poi, idx) => {
      const offX = idx === 0 ? 7 : idx === 1 ? -8 : 6;
      const offZ = idx === 0 ? -6 : idx === 1 ? 6 : 8;
      this.spawnSmokeCloudAt(poi.x + offX, poi.z + offZ);
    });
  }

  private spawnTrainingWeapons() {
    const weps: WeaponId[] = [
      'm4a1',
      'scar',
      'ak47',
      'groza',
      'mp40',
      'thompson',
      'vector',
      'm249',
      'm1887',
      'trogon',
      'awm',
      'm82b',
      'woodpecker',
      'deagle',
      'katana',
      'scythe',
    ];
    weps.forEach((w, idx) => {
      const row = Math.floor(idx / 8);
      const col = idx % 8;
      const lx = -14 + col * 4;
      const lz = 13 + row * 4;
      this.createLootDrop({
        id: `train_${w}`,
        type: 'weapon',
        weaponId: w,
        amount: WEAPONS[w].magSize,
        x: lx,
        y: getTerrainHeight(lx, lz),
        z: lz,
        label: WEAPONS[w].name,
      });
    });

    // Neat row of all 5 Free Fire scopes straight ahead of Training spawn (z = 26)
    LOOTABLE_SCOPES.forEach((scopeId, idx) => {
      const sx = -6 + idx * 3;
      const sz = 26;
      this.createLootDrop({
        id: `train_scope_${scopeId}`,
        type: 'scope',
        scopeId,
        amount: 1,
        x: sx,
        y: getTerrainHeight(sx, sz),
        z: sz,
        label: SCOPES[scopeId].name,
      });
    });

    // Soft tactical smoke screens so players can test seeing enemies through smoke with Mira Térmica
    const smokeSpots: Array<[number, number]> = [
      [0, 35],
      [-17, 24],
      [16, -12],
    ];
    for (const [mx, mz] of smokeSpots) {
      const cloud = buildSmokeCloudMesh();
      cloud.position.set(mx, getTerrainHeight(mx, mz), mz);
      this.scene.add(cloud);
      this.smokeClouds.push(cloud);
    }
  }

  private createLootDrop(item: LootItem) {
    const group = new THREE.Group();
    group.position.set(item.x, item.y + 0.12, item.z);

    let ringColor = '#f59e0b';
    if (item.type === 'medkit') ringColor = '#22c55e';
    else if (item.type === 'gloo') ringColor = '#06b6d4';
    else if (item.type === 'vest' || item.type === 'helmet') ringColor = '#a855f7';
    else if (item.type === 'ammo') ringColor = '#eab308';
    else if (item.type === 'coin') ringColor = '#facc15';
    else if (item.type === 'scope' && item.scopeId) ringColor = SCOPES[item.scopeId].ringColor;

    const isScopeDrop = item.type === 'scope' && Boolean(item.scopeId);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(isScopeDrop ? 0.46 : 0.42, isScopeDrop ? 0.6 : 0.54, 18),
      new THREE.MeshBasicMaterial({
        color: ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: isScopeDrop ? 0.9 : 0.78,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    group.add(ring);

    let spinTarget: THREE.Object3D | undefined;
    let baseY: number | undefined;

    if (item.type === 'weapon' && item.weaponId) {
      const wMesh = buildWeaponMesh(item.weaponId, this.getEquippedSkinDef(item.weaponId));
      wMesh.position.y = 0.25;
      wMesh.rotation.z = 0.25;
      group.add(wMesh);
    } else if (item.type === 'scope' && item.scopeId) {
      const sMesh = buildScopeMesh(item.scopeId);
      sMesh.scale.setScalar(2.35);
      sMesh.position.y = 0.36;
      sMesh.rotation.set(0.16, 0.45, 0.08);
      group.add(sMesh);
      spinTarget = sMesh;
      baseY = 0.36;

      // Soft vertical light beacon + crisp floating label tag so scopes stand out across the map
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.36, 1.15, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: SCOPES[item.scopeId].color,
          transparent: true,
          opacity: 0.18,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      beam.position.y = 0.58;
      beam.castShadow = false;
      beam.receiveShadow = false;
      group.add(beam);

      const labelSprite = buildScopePickupLabelSprite(item.scopeId);
      labelSprite.position.y = 1.06;
      group.add(labelSprite);
    } else if (item.type === 'coin') {
      const coinGroup = new THREE.Group();
      const coinMat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        emissive: '#d97706',
        emissiveIntensity: 0.35,
        roughness: 0.24,
        metalness: 0.85,
      });
      const coinGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.05, 14);
      const offsets: Array<[number, number, number]> = [
        [0, 0.22, 0],
        [-0.14, 0.16, 0.08],
        [0.13, 0.16, -0.07],
      ];
      for (const [ox, oy, oz] of offsets) {
        const disc = new THREE.Mesh(coinGeo, coinMat);
        disc.position.set(ox, oy, oz);
        disc.rotation.x = Math.PI * 0.22;
        coinGroup.add(disc);
      }
      group.add(coinGroup);
    } else {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.28, 0.42),
        new THREE.MeshStandardMaterial({ color: ringColor, roughness: 0.4, metalness: 0.25 })
      );
      box.position.y = 0.22;
      group.add(box);
    }

    this.scene.add(group);
    this.loots.push({
      item,
      mesh: group,
      spinTarget,
      baseY,
      phase: spinTarget ? Math.random() * Math.PI * 2 : undefined,
    });
  }

  private clearBotsAndGloos() {
    this.activeFinisher = null;
    for (const b of this.bots) {
      this.scene.remove(b.rig.root);
      this.scene.remove(b.shadowMesh);
      this.scene.remove(b.downedRingMesh);
      b.downedRingMesh.geometry.dispose();
      (b.downedRingMesh.material as THREE.Material).dispose();
    }
    this.bots = [];
    for (const g of this.gloos) {
      this.scene.remove(g.mesh);
    }
    this.gloos = [];
  }

  private spawnSmokeCloudAt(x: number, z: number) {
    const cx = THREE.MathUtils.clamp(x, -MAP_HALF_SIZE + 16, MAP_HALF_SIZE - 16);
    const cz = THREE.MathUtils.clamp(z, -MAP_HALF_SIZE + 16, MAP_HALF_SIZE - 16);
    const cloud = buildSmokeCloudMesh();
    cloud.position.set(cx, getTerrainHeight(cx, cz), cz);
    this.scene.add(cloud);
    this.smokeClouds.push(cloud);
  }

  private clearSmokeClouds() {
    for (const cloud of this.smokeClouds) {
      this.scene.remove(cloud);
      cloud.traverse((obj) => {
        const sp = obj as THREE.Sprite;
        if (sp.isSprite && sp.material) {
          (sp.material as THREE.SpriteMaterial).dispose();
        }
      });
    }
    this.smokeClouds = [];
  }

  private disposeLootMesh(mesh: THREE.Group) {
    this.scene.remove(mesh);
    mesh.traverse((obj) => {
      const sp = obj as THREE.Sprite;
      if (sp.isSprite && sp.material) {
        (sp.material as THREE.SpriteMaterial).dispose();
        return;
      }
      const m = obj as THREE.Mesh;
      if (m.isMesh) {
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });
  }

  private clearDynamicEntities() {
    this.clearBotsAndGloos();
    for (const l of this.loots) {
      this.disposeLootMesh(l.mesh);
    }
    this.loots = [];
    this.pendingScopeRespawns = [];
    this.clearSmokeClouds();
    for (const t of this.tracers) {
      this.scene.remove(t.line);
    }
    this.tracers = [];
    for (const fx of this.killEffects) {
      this.disposeKillEffect(fx.handle);
    }
    this.killEffects = [];
    for (const fx of this.evoVfxEffects) {
      this.scene.remove(fx.handle.group);
      disposeEvoObject3D(fx.handle.group);
    }
    this.evoVfxEffects = [];
    if (this.airdropMesh) {
      this.scene.remove(this.airdropMesh);
      this.airdropMesh = null;
    }
    if (this.vendingMachines.length > 0) {
      const geos = new Set<THREE.BufferGeometry>();
      const mats = new Set<THREE.Material>();
      for (const vm of this.vendingMachines) {
        this.scene.remove(vm.mesh);
        vm.mesh.traverse((obj) => {
          const m = obj as THREE.Mesh;
          if (!m.isMesh) return;
          if (m.geometry) geos.add(m.geometry);
          if (Array.isArray(m.material)) {
            for (const mat of m.material) mats.add(mat);
          } else if (m.material) {
            mats.add(m.material);
          }
        });
      }
      geos.forEach((g) => g.dispose());
      mats.forEach((mat) => mat.dispose());
      this.vendingMachines = [];
    }
  }

  // ===== PLAYER ACTIONS =====
  public setMoveAxis(x: number, y: number, sprintLock = false) {
    this.moveAxis.x = x;
    this.moveAxis.y = y;
    this.sprintLocked = sprintLock;
  }

  public addLookDelta(dx: number, dy: number) {
    const activeScope = this.getActiveAdsScope();
    const isHighZoomScope =
      activeScope === '4x' ||
      activeScope === '6x' ||
      activeScope === 'thermal' ||
      activeScope === 'night';
    const baseSens = activeScope
      ? isHighZoomScope
        ? this.settings.scopeSens
        : this.settings.adsSens
      : this.settings.generalSens;
    const baseRefFov = Math.max(1, this.getAdaptiveFov(58));
    const fovRatio =
      activeScope && this.camera
        ? THREE.MathUtils.clamp(this.camera.fov / baseRefFov, 0.16, 1)
        : 1;
    const factor = 0.0022 * (baseSens / 50) * (activeScope ? Math.pow(fovRatio, 0.78) : 1);

    if (this.phase === 'lobby') {
      this.lobbyOrbitYaw -= dx * 0.008;
      if (this.activeEmote) {
        this.lobbyEmoteOrbitReturn = false;
        this.lobbyOrbitPitch = THREE.MathUtils.clamp(
          this.lobbyOrbitPitch + dy * 0.006,
          -0.22,
          0.85
        );
      }
      return;
    }

    if (this.activeFinisher) return;

    if (this.activeEmote) {
      this.emoteCamYaw -= dx * factor;
      this.emoteCamPitch = THREE.MathUtils.clamp(this.emoteCamPitch + dy * factor, -0.28, 1.08);
      return;
    }

    const prevYaw = this.pyaw;
    const prevPitch = this.ppitch;
    this.pyaw -= dx * factor;
    this.ppitch = THREE.MathUtils.clamp(this.ppitch + dy * factor, -1.02, 1.05);
    this.antiCheat.recordCameraDelta(
      Math.abs(this.pyaw - prevYaw),
      Math.abs(this.ppitch - prevPitch),
      performance.now()
    );
  }

  private snapCombatCameraToAim() {
    const forwardX = -Math.sin(this.pyaw);
    const forwardZ = -Math.cos(this.pyaw);
    const rightX = Math.cos(this.pyaw);
    const rightZ = -Math.sin(this.pyaw);
    const useFp = Boolean(this.getActiveAdsScope()) || this.firstPerson;
    const shoulderOffset = useFp ? 0 : this.isFiring ? 0.66 : 0.62;
    const camDist = useFp
      ? -0.14
      : this.isFiring
        ? this.camera.aspect < 1
          ? 4.25
          : 3.8
        : this.camera.aspect < 1
          ? 4.15
          : 3.65;
    const eyeH = this.isCrouching ? 1.12 : 1.56;
    const lookDist = useFp ? 120 : 28;
    _camGoal.set(
      this.px + rightX * shoulderOffset - forwardX * camDist * Math.cos(this.ppitch),
      this.py + eyeH + Math.sin(this.ppitch) * Math.max(0.2, camDist) * 0.82,
      this.pz + rightZ * shoulderOffset - forwardZ * camDist * Math.cos(this.ppitch)
    );
    const camTerrain = getTerrainHeight(_camGoal.x, _camGoal.z) + 0.45;
    if (_camGoal.y < camTerrain) _camGoal.y = camTerrain;
    _camTarget.set(
      this.px + rightX * shoulderOffset + forwardX * lookDist,
      this.py + eyeH - Math.sin(this.ppitch) * lookDist,
      this.pz + rightZ * shoulderOffset + forwardZ * lookDist
    );
    this.camera.position.copy(_camGoal);
    this.camera.lookAt(_camTarget);
    this.camera.updateMatrixWorld();
  }

  public setFiring(firing: boolean) {
    if (firing && this.activeFinisher) return;
    this.isFiring = firing;
    if (firing && this.activeEmote) {
      this.cancelEmote();
    } else if (firing && this.emoteCamReturnActive && this.phase === 'combat') {
      this.emoteCamReturnActive = false;
      this.snapCombatCameraToAim();
    }
    if (firing && this.phase === 'combat') {
      this.tryFirePlayer(performance.now());
    }
  }

  public toggleAds(force?: boolean) {
    if (this.phase !== 'combat' || this.hp <= 0 || this.activeFinisher || this.activeEmote) {
      if (this.isAds) {
        this.isAds = false;
        this.emitHud();
      }
      return;
    }
    const slot = this.slots[this.activeSlot];
    if (!slot || WEAPONS[slot.weaponId].category === 'MELEE') {
      if (this.isAds) {
        this.isAds = false;
        this.emitHud();
      }
      return;
    }
    const next = force !== undefined ? force : !this.isAds;
    if (next && this.isReloading) return;
    if (next === this.isAds) return;
    this.isAds = next;
    if (this.isAds) {
      this.isHealing = false;
      this.emoteCamReturnActive = false;
      this.snapCombatCameraToAim();
    }
    soundEngine.playScopeToggle(this.isAds);
    this.applyMatchLighting(0, this.isAds);
    this.emitHud();
  }

  public toggleCrouch() {
    if (this.phase !== 'combat' || this.hp <= 0 || this.activeFinisher) return;
    if (this.activeEmote) {
      this.cancelEmote();
    }
    this.isCrouching = !this.isCrouching;
  }

  public jump() {
    if (this.activeFinisher) {
      if (!this.activeFinisher.impactDone) {
        this.cancelFinisher();
      }
      return;
    }
    if (this.phase === 'plane') {
      this.jumpFromPlane();
      return;
    }
    if (this.phase === 'skydiving') {
      this.openParachute();
      return;
    }
    if (this.phase === 'combat' && this.hp > 0 && this.onGround) {
      if (this.activeEmote) {
        this.cancelEmote();
      }
      this.isCrouching = false;
      this.pvy = 7.4;
      this.onGround = false;
    }
  }

  public switchSlot(slot: 0 | 1 | 2) {
    if (this.hp <= 0 || this.activeFinisher) return;
    if (slot !== 2 && !this.slots[slot]) return;
    const wasEmoting = Boolean(this.activeEmote);
    if (wasEmoting) {
      this.cancelEmote();
    }
    if (this.activeSlot === slot) {
      return;
    }
    const wasAds = this.isAds;
    this.activeSlot = slot;
    this.isReloading = false;
    this.isAds = false;
    const wep = this.slots[slot];
    if (wep) {
      this.setPlayerEquippedMesh(wep.weaponId, wep.scope);
    }
    if (wasAds) {
      this.applyMatchLighting(0, true);
    }
    this.emitHud();
  }

  public reload() {
    if (this.phase !== 'combat' || this.hp <= 0 || this.isReloading || this.activeFinisher || this.activeEmote) return;
    const slot = this.slots[this.activeSlot];
    if (!slot || WEAPONS[slot.weaponId].category === 'MELEE') return;
    const def = WEAPONS[slot.weaponId];
    if (slot.magAmmo >= def.magSize || slot.reserveAmmo <= 0) return;

    const wasAds = this.isAds;
    this.isReloading = true;
    this.isAds = false;
    this.reloadEndTime = performance.now() + def.reloadTimeMs;
    if (wasAds) {
      this.applyMatchLighting(0, true);
    }
    soundEngine.playReload();
    this.emitHud();
  }

  public useMedkit() {
    if (this.phase !== 'combat' || this.hp <= 0 || this.isHealing || this.activeFinisher || this.activeEmote) return;
    if (this.medkits <= 0) {
      this.medkits = 0;
      return;
    }
    if (this.hp > this.maxHp) {
      this.hp = this.maxHp;
      this.antiCheat.registerViolation('tamper', 'Salud por encima del límite');
      return;
    }
    if (this.hp >= this.maxHp) return;
    const wasAds = this.isAds;
    this.isAds = false;
    this.isHealing = true;
    if (wasAds) {
      this.applyMatchLighting(0, true);
    }
    const healMs = this.hasPassiveSkill('maxim_glotonia') ? 1680 : 2600;
    this.healEndTime = performance.now() + healMs;
    soundEngine.playHeal();
    this.emitHud();
  }

  public deployGlooWall() {
    if (this.activeFinisher) {
      if (!this.activeFinisher.impactDone) {
        this.cancelFinisher();
      }
      return;
    }
    if (this.phase !== 'combat' || this.hp <= 0) return;
    if (this.mode === 'clash_squad' && (this.clashPhase === 'buy' || this.roundResetAt > 0)) return;
    if (this.glooWalls <= 0) {
      this.glooWalls = 0;
      return;
    }
    if (this.mode !== 'training') {
      this.glooWalls--;
    }
    const dist = 3.1;
    const gx = this.px - Math.sin(this.pyaw) * dist;
    const gz = this.pz - Math.cos(this.pyaw) * dist;
    const gy = getTerrainHeight(gx, gz);
    this.spawnGlooWall(gx, gy, gz, this.pyaw + Math.PI);
    soundEngine.playGlooDeploy();
    this.emitHud();
  }

  private findClosestFinishTarget(): { bot: BotEntity; dist: number } | null {
    if (this.phase !== 'combat' || this.hp <= 0 || this.activeFinisher) return null;
    let best: BotEntity | null = null;
    let bestDist = FINISH_RANGE;
    for (const b of this.bots) {
      if (!b.alive || !b.knocked || b.beingFinished || b.team !== 'enemy') continue;
      if (Math.abs(b.y - this.py) > FINISH_MAX_DY) continue;
      const d = Math.hypot(b.x - this.px, b.z - this.pz);
      if (d <= bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best ? { bot: best, dist: bestDist } : null;
  }

  public tryFinishNearbyEnemy(): boolean {
    const found = this.findClosestFinishTarget();
    if (!found) return false;
    soundEngine.unlock();
    this.cancelEmote();
    this.isFiring = false;
    this.isAds = false;
    this.isReloading = false;
    this.isHealing = false;
    this.isCrouching = false;
    this.sprintLocked = false;

    const slot = this.slots[this.activeSlot];
    const weaponId = slot?.weaponId ?? 'fists';
    const wepDef = WEAPONS[weaponId];
    found.bot.beingFinished = true;
    this.activeFinisher = {
      targetId: found.bot.id,
      targetName: found.bot.name,
      targetX: found.bot.x,
      targetY: found.bot.y,
      targetZ: found.bot.z,
      startedAt: performance.now(),
      duration: FINISHER_DURATION_MS,
      impactDone: false,
      killDone: false,
      useFirearm: wepDef.category !== 'MELEE',
      weaponId,
      weaponName: wepDef.name,
    };
    soundEngine.playFinisherStart();
    this.emitHud();
    return true;
  }

  public cancelFinisher(force = false) {
    if (!this.activeFinisher) return;
    if (!force && this.activeFinisher.impactDone) return;
    const targetId = this.activeFinisher.targetId;
    const target = this.bots.find((b) => b.id === targetId);
    if (target && target.alive) {
      target.beingFinished = false;
    }
    this.activeFinisher = null;
    if (!force && this.phase === 'combat') {
      this.emitHud();
    }
  }

  public toggleFirstPerson() {
    this.firstPerson = !this.firstPerson;
    this.emitHud();
  }

  private canSpectateAllies(): boolean {
    return (
      this.hp <= 0 &&
      (this.mode === 'clash_squad' || (this.mode === 'br_bermuda' && this.brTeamSize !== 'solo'))
    );
  }

  public leaveBrSpectate() {
    if (this.mode === 'br_bermuda' && this.phase === 'combat' && this.hp <= 0) {
      this.endMatch(false);
    }
  }

  public spectateBot(botId: string) {
    if (!this.canSpectateAllies()) return;
    const found = this.bots.find((b) => b.id === botId && b.team === 'ally' && b.alive);
    if (found) {
      this.spectatingBotId = found.id;
      this.emitHud();
    }
  }

  public cycleSpectate(dir: 1 | -1) {
    if (!this.canSpectateAllies()) return;
    const aliveAllies = this.bots.filter((b) => b.team === 'ally' && b.alive);
    if (aliveAllies.length === 0) return;
    const curIdx = aliveAllies.findIndex((b) => b.id === this.spectatingBotId);
    const nextIdx = curIdx === -1 ? 0 : (curIdx + dir + aliveAllies.length) % aliveAllies.length;
    this.spectatingBotId = aliveAllies[nextIdx].id;
    this.emitHud();
  }

  private spawnGlooWall(x: number, y: number, z: number, yaw: number) {
    const mesh = buildGlooWallMesh();
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    mesh.scale.set(1, 0.12, 1);
    this.scene.add(mesh);

    const collider: ColliderBox = {
      minX: x - 1.6,
      maxX: x + 1.6,
      minZ: z - 1.6,
      maxZ: z + 1.6,
      maxY: y + 2.5,
    };
    this.gloos.push({
      id: `gloo_${Date.now()}_${Math.random()}`,
      mesh,
      x,
      y,
      z,
      yaw,
      hp: 750,
      spawnedAt: performance.now(),
      collider,
    });
  }

  public activateSkill() {
    if (this.phase !== 'combat' || this.hp <= 0 || this.activeFinisher) return;
    if (this.mode === 'clash_squad' && (this.clashPhase === 'buy' || this.roundResetAt > 0)) return;
    const activeId = this.skillLoadout.active;
    if (!activeId) return;
    const skillDef = SKILLS_CATALOG[activeId];
    if (!skillDef || skillDef.type !== 'active') return;
    const now = performance.now();
    if (now < this.skillCooldownEnd) return;

    this.skillActiveEnd = now + skillDef.durationSec * 1000;
    this.skillCooldownEnd = now + skillDef.cooldownSec * 1000;
    (this.alokAuraMesh.material as THREE.MeshBasicMaterial).color.set(skillDef.color);
    this.alokAuraMesh.visible = true;
    soundEngine.playHeal();
    this.emitHud();
  }

  public pickupLootById(lootId: string) {
    const idx = this.loots.findIndex((l) => l.item.id === lootId);
    if (idx === -1) return;
    this.applyLootPickup(idx);
  }

  private applyLootPickup(idx: number) {
    const entry = this.loots[idx];
    const item = entry.item;

    if (item.type === 'medkit') {
      this.medkits++;
    } else if (item.type === 'gloo') {
      this.glooWalls += item.amount;
    } else if (item.type === 'vest') {
      const lvl = item.level || 1;
      if (lvl >= this.vestLevel) {
        this.vestLevel = lvl;
        this.vestHp = item.amount;
      }
    } else if (item.type === 'helmet') {
      const lvl = item.level || 1;
      if (lvl > this.helmetLevel) {
        this.helmetLevel = lvl;
      }
    } else if (item.type === 'ammo') {
      if (this.slots[0]) this.slots[0].reserveAmmo += 45;
      if (this.slots[1]) this.slots[1].reserveAmmo += 30;
    } else if (item.type === 'coin') {
      this.addBrCoins(item.amount, 'Monedas FF');
    } else if (item.type === 'scope' && item.scopeId) {
      const res = this.acquireScope(item.scopeId, true);
      if (!res.ok) {
        this.pushScopeToast(res.message, item.scopeId);
        this.emitHud();
        return;
      }
    } else if (item.type === 'weapon' && item.weaponId) {
      const def = WEAPONS[item.weaponId];
      if (def.category === 'MELEE') {
        this.slots[2] = {
          weaponId: item.weaponId,
          magAmmo: 1,
          reserveAmmo: 0,
        };
        if (this.activeSlot === 2) {
          this.setPlayerEquippedMesh(item.weaponId);
        }
      } else {
        if (!this.slots[0]) {
          this.slots[0] = this.createWeaponSlot(item.weaponId, 4);
          this.switchSlot(0);
        } else if (!this.slots[1]) {
          this.slots[1] = this.createWeaponSlot(item.weaponId, 4);
          this.switchSlot(1);
        } else {
          const targetIdx: 0 | 1 = this.activeSlot === 1 ? 1 : 0;
          this.slots[targetIdx] = this.createWeaponSlot(item.weaponId, 4, this.slots[targetIdx]);
          if (this.activeSlot === targetIdx) {
            this.setPlayerEquippedMesh(item.weaponId, this.slots[targetIdx]?.scope);
          } else {
            this.switchSlot(targetIdx);
          }
        }
      }
    }

    if (
      this.mode === 'training' &&
      item.type === 'scope' &&
      item.scopeId &&
      item.id.startsWith('train_scope_')
    ) {
      this.pendingScopeRespawns.push({
        at: performance.now() + 3000,
        scopeId: item.scopeId,
        x: item.x,
        z: item.z,
        id: item.id,
      });
    }

    soundEngine.playPickup();
    this.disposeLootMesh(entry.mesh);
    this.loots.splice(idx, 1);
    this.emitHud();
  }

  // ===== SHOOTING =====
  private tryFirePlayer(now: number) {
    if (this.phase !== 'combat' || this.hp <= 0 || this.activeFinisher) return;
    if (this.mode === 'clash_squad' && (this.clashPhase === 'buy' || this.roundResetAt > 0)) return;
    if (this.isReloading) return;

    const slot = this.slots[this.activeSlot];
    if (!slot) return;
    const def = WEAPONS[slot.weaponId];
    if (now - this.lastFireTime < def.fireRateMs) return;

    const isMelee = def.category === 'MELEE';
    if (!isMelee && slot.magAmmo > def.magSize) {
      slot.magAmmo = def.magSize;
      this.antiCheat.registerViolation('tamper', 'Cargador alterado por encima del límite', now);
    }
    if (!isMelee && slot.magAmmo <= 0) {
      this.reload();
      return;
    }
    if (!this.antiCheat.validateFireRate(def.fireRateMs, now)) {
      return;
    }

    this.lastFireTime = now;
    this.fireThirdPersonUntil = now + 680;
    const wasAds = this.isAds && !isMelee;
    const shotScope = wasAds ? resolveSlotScope(slot) : null;
    if (wasAds && def.category === 'SR') {
      this.isAds = false;
      this.applyMatchLighting(0, true);
    }
    if (!isMelee) {
      slot.magAmmo--;
    }
    const equippedSkinForShot = this.getEquippedSkinDef(slot.weaponId);
    const evoShotSkinId = isEvoSkinId(equippedSkinForShot?.id) ? equippedSkinForShot.id : null;
    this.recoilKick = Math.min(0.65, this.recoilKick + (isMelee ? 0.45 : 0.25));
    const fovRatioForRecoil = wasAds
      ? THREE.MathUtils.clamp(this.camera.fov / Math.max(1, this.getAdaptiveFov(58)), 0.16, 1)
      : 1;
    const recoilScale = wasAds ? Math.max(0.45, Math.sqrt(fovRatioForRecoil)) : 1;
    this.ppitch = THREE.MathUtils.clamp(this.ppitch - def.recoil * 0.45 * recoilScale, -1.02, 1.05);
    soundEngine.playGunshot(slot.weaponId, 1.0, evoShotSkinId);
    if (this.firstPerson || (wasAds && def.category === 'SR')) {
      this.emitHud();
    }

    // Cancel healing on shoot
    if (this.isHealing) this.isHealing = false;

    // Camera center ray with subtle Free Fire Aim Assist (Laura passive & optics tighten ADS spread)
    const scopeSpreadMult = shotScope ? SCOPES[shotScope].spreadMult : 1;
    const baseSpread = wasAds ? def.adsSpread * scopeSpreadMult : def.spread;
    const spread =
      wasAds && this.hasPassiveSkill('laura_punteria') ? baseSpread * 0.65 : baseSpread;
    const enemyTargets: THREE.Object3D[] = [];
    for (const b of this.bots) {
      if (b.alive && b.team === 'enemy') {
        enemyTargets.push(b.rig.hitHeadMesh, b.rig.hitBodyMesh);
      }
    }
    const glooTargets = this.gloos.map((g) => g.mesh);

    // Muzzle world origin (slightly offset toward weapon shoulder)
    const muzzleRightX = Math.cos(this.pyaw);
    const muzzleRightZ = -Math.sin(this.pyaw);
    _v1.set(
      this.px + muzzleRightX * 0.22,
      this.py + (this.isCrouching ? 1.0 : 1.42),
      this.pz + muzzleRightZ * 0.22
    );

    const rawAimDir = new THREE.Vector3();
    this.camera.getWorldDirection(rawAimDir);
    const activeEvoLv = this.getEvoLevelForWeapon(slot.weaponId);
    if (!isMelee && evoShotSkinId && activeEvoLv >= 4) {
      _v3.copy(_v1).addScaledVector(rawAimDir, 0.42);
      this.spawnEvoMuzzleFlash(evoShotSkinId, _v3, rawAimDir);
    }
    const aimMode = this.settings.aimMode ?? 'default';
    // Free Fire 3 aim types:
    // - default: chest-lock aim assist with manual drag-to-headshot freedom
    // - precise_scope: NO aim lock when scoped in (ADS); player aims & fires manually
    // - full_control: ZERO aim lock anywhere; 100% manual aiming
    const aimAssistAllowed =
      this.settings.aimAssist &&
      !this.antiCheat.isAimAssistSuspended(now) &&
      aimMode !== 'full_control' &&
      !(aimMode === 'precise_scope' && this.isAds);

    for (let p = 0; p < def.pellets; p++) {
      // Base aim direction from camera center
      _dir.copy(rawAimDir);

      // Free Fire Default chest-lock aim assist (preserving vertical drag-to-headshot!)
      if (aimAssistAllowed && def.pellets === 1) {
        let bestStanding: BotEntity | null = null;
        let bestStandingDot = 0.986; // ~9.5 deg cone
        let bestDowned: BotEntity | null = null;
        let bestDownedDot = 0.986;
        for (const b of this.bots) {
          if (!b.alive || b.team !== 'enemy' || b.beingFinished) continue;
          const aimY = b.knocked ? b.y + 0.42 : b.y + 1.25;
          _v2.set(b.x, aimY, b.z).sub(this.camera.position).normalize();
          const d = _dir.dot(_v2);
          if (b.knocked) {
            if (d > bestDownedDot) {
              bestDownedDot = d;
              bestDowned = b;
            }
          } else if (d > bestStandingDot) {
            bestStandingDot = d;
            bestStanding = b;
          }
        }
        const bestBot = bestStanding ?? bestDowned;
        if (bestBot) {
          const aimY = bestBot.knocked ? bestBot.y + 0.42 : bestBot.y + 1.25;
          _v2.set(bestBot.x, aimY, bestBot.z).sub(this.camera.position).normalize();
          const pullStrength = aimMode === 'default' ? 0.62 : 0.34;
          _dir.x = THREE.MathUtils.lerp(_dir.x, _v2.x, pullStrength);
          _dir.z = THREE.MathUtils.lerp(_dir.z, _v2.z, pullStrength);
          _dir.normalize();
        }
      }

      _dir.x += (Math.random() - 0.5) * spread;
      _dir.y += (Math.random() - 0.5) * spread;
      _dir.z += (Math.random() - 0.5) * spread;
      _dir.normalize();

      _ray.set(this.camera.position, _dir);
      _ray.far = def.range + 8;

      const worldHits = _ray.intersectObjects(this.wallMeshes, true);
      const glooHits = _ray.intersectObjects(glooTargets, true);
      const actorHits = _ray.intersectObjects(enemyTargets, false);

      const canPierceGloo = def.id === 'm82b';
      const wallDist = worldHits.length > 0 ? worldHits[0].distance : def.range;
      const glooDist = glooHits.length > 0 ? glooHits[0].distance : def.range;
      const actorDist = actorHits.length > 0 ? actorHits[0].distance : def.range;

      const minBlockDist = canPierceGloo ? wallDist : Math.min(wallDist, glooDist);
      let hitPoint = _v2.copy(this.camera.position).addScaledVector(_dir, Math.min(minBlockDist, def.range));

      const activeSkin = this.getEquippedSkinDef(slot.weaponId);

      if (actorHits.length > 0 && actorDist < minBlockDist) {
        const hitMesh = actorHits[0].object;
        hitPoint = actorHits[0].point;
        const bot = this.bots.find(
          (b) => b.alive && (b.rig.hitBodyMesh === hitMesh || b.rig.hitHeadMesh === hitMesh)
        );
        if (bot) {
          const isHead = bot.rig.hitHeadMesh === hitMesh;
          const validHit = this.antiCheat.validateHit({
            cameraPos: this.camera.position,
            muzzlePos: _v1,
            rawAimDir,
            hitPoint,
            wallMeshes: this.wallMeshes,
            glooMeshes: canPierceGloo ? [] : glooTargets,
            isHeadshot: isHead,
            maxSpreadRad: spread * 1.8,
            nowPerf: now,
          });
          if (validHit) {
            if (canPierceGloo && glooHits.length > 0 && glooDist < actorDist) {
              const piercedGloo = this.gloos.find((g) => g.mesh.children.includes(glooHits[0].object as THREE.Mesh));
              if (piercedGloo) this.damageGloo(piercedGloo, Math.round(def.damage * 0.6));
            }
            if (evoShotSkinId) {
              this.spawnEvoHitImpact(evoShotSkinId, hitPoint, isHead);
            }
            this.applyDamageToBot(
              bot,
              canPierceGloo && glooDist < actorDist ? Math.round(def.damage * 0.8) : def.damage,
              def.headshotMult,
              isHead,
              activeSkin ? activeSkin.name : def.name
            );
          } else if (this.antiCheat.isBlocked()) {
            this.endMatch(false, true);
            return;
          }
        }
      } else if (glooHits.length > 0 && glooDist <= wallDist) {
        hitPoint = glooHits[0].point;
        const hitGloo = this.gloos.find((g) => g.mesh.children.includes(glooHits[0].object as THREE.Mesh));
        if (hitGloo) {
          this.damageGloo(hitGloo, def.damage);
        }
        if (evoShotSkinId) {
          this.spawnEvoHitImpact(evoShotSkinId, hitPoint, false);
        }
      }

      if (!isMelee) {
        if (evoShotSkinId) {
          this.spawnEvoTracer(_v1, hitPoint, evoShotSkinId);
        } else {
          const tracerColor = activeSkin?.emissiveColor || activeSkin?.accentColor || '#fbbf24';
          this.spawnTracer(_v1, hitPoint, tracerColor);
        }
      }
    }

    if (!isMelee && slot.magAmmo === 0 && slot.reserveAmmo > 0) {
      this.reload();
    }
  }

  private shouldKnockBot(bot: BotEntity): boolean {
    if (this.mode === 'training') return true;
    if (this.mode === 'br_bermuda') {
      if (this.brTeamSize === 'solo') return true;
      if (bot.squadId === 'player_squad' && this.hp > 0) return true;
      return this.bots.some((b) => b !== bot && b.alive && !b.knocked && b.squadId === bot.squadId);
    }
    if (this.mode === 'clash_squad') {
      if (bot.team === 'ally' && this.hp > 0) return true;
      return this.bots.some((b) => b !== bot && b.alive && !b.knocked && b.team === bot.team);
    }
    return false;
  }

  private knockBot(
    bot: BotEntity,
    attackerName: string,
    weaponName: string,
    isHeadshot: boolean,
    isPlayerAttack: boolean
  ) {
    if (!bot.alive || bot.knocked) return;
    const now = performance.now();
    bot.knocked = true;
    bot.knockedAt = now;
    bot.hp = 1;
    bot.bleedHp = 200;
    bot.maxBleedHp = 200;
    bot.knockedBy = attackerName;
    bot.knockedByPlayer = isPlayerAttack;
    bot.knockedWeapon = weaponName;
    bot.knockedHeadshot = isHeadshot;
    bot.beingFinished = false;
    bot.state = 'roam';
    bot.downedRingMesh.visible = true;
    bot.downedRingMesh.position.set(bot.x, bot.y + 0.05, bot.z);
    bot.shadowMesh.scale.set(1.25, 1.55, 1);

    this.pushKillFeed(attackerName, bot.name, weaponName, isHeadshot, isPlayerAttack, 'knock');

    if (isPlayerAttack) {
      soundEngine.playKnockdown();
      this.combatBanner = {
        type: 'knock',
        victimName: bot.name,
        headshot: isHeadshot,
        time: now,
      };
      this.emitHud();
    }

    this.checkMatchState();
  }

  private damageBotFromNpc(bot: BotEntity, dmg: number, attackerName: string, weaponName: string) {
    if (!bot.alive) return;
    const now = performance.now();
    if (bot.knocked) {
      if (bot.beingFinished || now - bot.knockedAt < KNOCK_GRACE_MS) return;
      bot.bleedHp -= dmg;
      if (bot.bleedHp <= 0) {
        const creditPlayer = bot.knockedByPlayer;
        this.killBot(
          bot,
          creditPlayer ? 'Tú' : attackerName,
          creditPlayer ? bot.knockedWeapon || weaponName : weaponName,
          false,
          creditPlayer,
          'kill'
        );
      }
      return;
    }

    bot.hp -= dmg;
    if (bot.hp <= 0) {
      if (this.shouldKnockBot(bot)) {
        this.knockBot(bot, attackerName, weaponName, false, false);
      } else {
        this.killBot(bot, attackerName, weaponName, false, false, 'kill');
      }
    }
  }

  private emitFloatingDamageAt(x: number, y: number, z: number, amount: number, headshot: boolean) {
    _proj.set(x, y, z);
    _proj.project(this.camera);
    if (_proj.z < 1) {
      const sx = ((_proj.x + 1) / 2) * this.container.clientWidth;
      const sy = ((-_proj.y + 1) / 2) * this.container.clientHeight;
      this.callbacks.onFloatingDamage({
        id: `dmg_${Date.now()}_${Math.random()}`,
        amount,
        headshot,
        screenX: sx,
        screenY: sy,
        createdAt: performance.now(),
      });
    }
  }

  private applyDamageToBot(
    bot: BotEntity,
    baseDamage: number,
    headMult: number,
    isHeadshot: boolean,
    weaponName: string
  ) {
    if (!bot.alive) return;
    const now = performance.now();

    if (bot.knocked) {
      if (bot.beingFinished || now - bot.knockedAt < KNOCK_GRACE_MS) return;
      const finalDmg = Math.max(1, Math.round(baseDamage * (isHeadshot ? headMult : 1.0)));
      bot.bleedHp -= finalDmg;
      this.damageDealt += finalDmg;
      bot.playerDamageDealt += finalDmg;
      if (isHeadshot) this.headshots++;
      this.lastHitmarker = { headshot: isHeadshot, time: now };
      soundEngine.playHitmarker(isHeadshot);
      this.emitFloatingDamageAt(bot.x, bot.y + (isHeadshot ? 0.85 : 0.55), bot.z, finalDmg, isHeadshot);
      if (bot.bleedHp <= 0) {
        this.killBot(bot, 'Tú', weaponName, isHeadshot, true, 'kill');
      }
      return;
    }

    const charDef = CHARACTERS[this.selectedChar];
    let dmg = baseDamage * (isHeadshot ? headMult : 1.0);

    // Armor mitigation reduced by Hayato passive
    if (!isHeadshot && bot.vestHp > 0) {
      const hasHayato = this.hasPassiveSkill('hayato_bushido') || this.selectedChar === 'hayato';
      const pen =
        charDef.armorPenBonus +
        (hasHayato ? 0.25 + ((200 - this.hp) / 200) * 0.45 : 0);
      const absorb = Math.max(0.08, 0.34 * (1 - pen));
      bot.vestHp = Math.max(0, bot.vestHp - dmg * 0.4);
      dmg *= 1 - absorb;
    }

    const finalDmg = Math.round(dmg);
    bot.hp -= finalDmg;
    this.damageDealt += finalDmg;
    if (finalDmg > 0) {
      bot.playerDamageDealt += finalDmg;
    }
    if (isHeadshot) this.headshots++;

    // BR Clasificatoria: award performance rank points for damage dealt (1 pt per 10 damage)
    if (this.mode === 'br_bermuda') {
      const totalDmgPts = Math.floor(this.damageDealt / 10);
      if (totalDmgPts > this.awardedDamagePoints) {
        const delta = totalDmgPts - this.awardedDamagePoints;
        const prevMilestone = Math.floor(this.awardedDamagePoints / 10);
        const nextMilestone = Math.floor(totalDmgPts / 10);
        this.awardedDamagePoints = totalDmgPts;
        this.matchRankGain += delta;
        if (nextMilestone > prevMilestone) {
          this.lastRankEvent = {
            amount: 10,
            label: 'Daño infligido',
            time: now,
          };
          this.emitHud();
        }
      }
    }

    // Moco passive marks hit enemies
    if (this.hasPassiveSkill('moco_ojo') || this.selectedChar === 'moco') {
      bot.markedUntil = now + 5000;
    }

    this.lastHitmarker = { headshot: isHeadshot, time: now };
    soundEngine.playHitmarker(isHeadshot);

    // Floating damage popup projected to screen
    this.emitFloatingDamageAt(bot.x, bot.y + (isHeadshot ? 1.85 : 1.3), bot.z, finalDmg, isHeadshot);

    // Bot reacts: turn toward player or deploy Gloo Wall if hurt
    bot.state = 'combat';
    if (bot.hp > 0 && bot.hp < 95 && bot.glooCooldown < now && this.mode !== 'training') {
      bot.glooCooldown = now + 10000;
      const ang = Math.atan2(this.px - bot.x, this.pz - bot.z);
      this.spawnGlooWall(
        bot.x + Math.sin(ang) * 2.4,
        getTerrainHeight(bot.x + Math.sin(ang) * 2.4, bot.z + Math.cos(ang) * 2.4),
        bot.z + Math.cos(ang) * 2.4,
        ang
      );
    }

    if (bot.hp <= 0) {
      if (this.shouldKnockBot(bot)) {
        this.knockBot(bot, 'Tú', weaponName, isHeadshot, true);
      } else {
        this.killBot(bot, 'Tú', weaponName, isHeadshot, true, 'kill');
      }
    }
  }

  private killBot(
    bot: BotEntity,
    killerName: string,
    weaponName: string,
    headshot: boolean,
    isPlayerKill: boolean,
    eventType: 'kill' | 'finish' = 'kill',
    skipMatchCheck = false
  ) {
    if (!bot.alive) return;
    bot.alive = false;
    bot.knocked = false;
    bot.beingFinished = false;
    bot.rig.root.visible = false;
    bot.shadowMesh.visible = false;
    bot.shadowMesh.scale.set(1, 1, 1);
    bot.downedRingMesh.visible = false;

    if (this.activeFinisher?.targetId === bot.id && eventType !== 'finish') {
      this.activeFinisher = null;
    }

    let evoKillSkinId: EvoSkinId | undefined;
    if (isPlayerKill) {
      const dmgToVictim = Math.round(bot.playerDamageDealt);
      bot.playerDamageDealt = 0;
      this.kills++;
      this.playerEliminatedRows.push({
        id: bot.id,
        name: bot.name,
        status: 'eliminated_by_player',
        kills: 0,
        damage: dmgToVictim,
        isPlayer: false,
        isAlly: false,
      });
      if (this.hasPassiveSkill('jota_asalto')) {
        this.hp = Math.min(this.maxHp, this.hp + 30);
      }
      const activeWid = this.slots[this.activeSlot]?.weaponId;
      const activeEvoLv = activeWid ? this.getEvoLevelForWeapon(activeWid) : 1;
      if (
        activeWid === 'mp40' &&
        this.equippedWeaponSkins.mp40 === 'skin_mp40_cromatica' &&
        activeEvoLv >= 6
      ) {
        evoKillSkinId = 'skin_mp40_cromatica';
        this.spawnChromaticKillEffect(bot.x, bot.y, bot.z);
        soundEngine.playChromaticKill();
      } else if (
        activeWid === 'awm' &&
        this.equippedWeaponSkins.awm === 'skin_awm_agujero_negro' &&
        activeEvoLv >= 6
      ) {
        evoKillSkinId = 'skin_awm_agujero_negro';
        this.spawnBlackHoleKillEffect(bot.x, bot.y, bot.z);
        soundEngine.playBlackHoleKill();
      } else if (
        activeWid === 'ak47' &&
        this.equippedWeaponSkins.ak47 === 'skin_ak47_navidad_evo' &&
        activeEvoLv >= 6
      ) {
        evoKillSkinId = 'skin_ak47_navidad_evo';
        this.spawnChromaticKillEffect(bot.x, bot.y, bot.z);
        soundEngine.playChromaticKill();
      } else if (eventType === 'finish') {
        this.spawnFinisherKillEffect(bot.x, bot.y, bot.z);
      }
      if (evoKillSkinId && activeEvoLv >= 3) {
        this.combatBanner = {
          type: 'evo_kill',
          victimName: bot.name,
          headshot,
          weaponSkinId: evoKillSkinId,
          time: performance.now(),
        };
        this.emitHud();
      }
      const killPoints =
        this.getKillRankPoints(this.kills) + (headshot ? 5 : 0) + (eventType === 'finish' ? 10 : 0);
      const label =
        eventType === 'finish'
          ? `${this.kills}ª Baja · Remate`
          : headshot
            ? `${this.kills}ª Baja · Headshot`
            : `${this.kills}ª Baja`;
      this.addMatchRankGain(killPoints, label);
      if (this.mode === 'clash_squad' && bot.team === 'enemy') {
        this.addClashCash(CLASH_KILL_REWARD, eventType === 'finish' ? 'Remate' : 'Baja');
      } else if (this.mode === 'br_bermuda' && bot.team === 'enemy') {
        this.addBrCoins(BR_KILL_COINS, eventType === 'finish' ? 'Remate' : 'Baja');
      }
    } else if (bot.playerDamageDealt > 0) {
      bot.playerDamageDealt = 0;
      this.assists++;
      if (this.mode === 'br_bermuda') {
        this.addMatchRankGain(15, `Asistencia (${this.assists})`);
        if (bot.team === 'enemy') {
          this.addBrCoins(BR_ASSIST_COINS, 'Asistencia');
        }
      } else if (this.mode === 'clash_squad' && bot.team === 'enemy') {
        this.addClashCash(CLASH_ASSIST_REWARD, 'Asistencia');
      }
    }

    this.pushKillFeed(killerName, bot.name, weaponName, headshot, isPlayerKill, eventType, evoKillSkinId);

    if (this.mode === 'training') {
      // Respawn target after 3.5s
      window.setTimeout(() => {
        if (this.disposed || this.phase !== 'combat' || this.mode !== 'training') return;
        if (!this.bots.includes(bot)) return;
        bot.hp = bot.maxHp;
        bot.vestHp = 40;
        bot.playerDamageDealt = 0;
        bot.knocked = false;
        bot.knockedAt = 0;
        bot.bleedHp = 200;
        bot.maxBleedHp = 200;
        bot.knockedBy = null;
        bot.knockedByPlayer = false;
        bot.knockedWeapon = '';
        bot.knockedHeadshot = false;
        bot.beingFinished = false;
        bot.state = 'roam';
        bot.alive = true;
        bot.rig.bodyPivot.position.y = 0.9;
        bot.rig.bodyPivot.rotation.set(0, 0, 0);
        bot.rig.weaponSocket.visible = true;
        bot.rig.root.visible = true;
        bot.shadowMesh.visible = true;
        bot.shadowMesh.scale.set(1, 1, 1);
        bot.downedRingMesh.visible = false;
      }, 3500);
      return;
    }

    // Drop loot crate + FF Coins in BR
    if (this.mode === 'br_bermuda') {
      const gy = getTerrainHeight(bot.x, bot.z);
      this.createLootDrop({
        id: `drop_${Date.now()}_${Math.random()}`,
        type: 'medkit',
        amount: 1,
        x: bot.x,
        y: gy,
        z: bot.z,
        label: 'Botiquín',
      });
      const coinX = THREE.MathUtils.clamp(bot.x + 0.9, -MAP_HALF_SIZE + 14, MAP_HALF_SIZE - 14);
      this.createLootDrop({
        id: `drop_coin_${Date.now()}_${Math.random()}`,
        type: 'coin',
        amount: 200,
        x: coinX,
        y: getTerrainHeight(coinX, bot.z),
        z: bot.z,
        label: '$200 Monedas FF',
      });
      if (Math.random() < 0.45) {
        const dropPool: ScopeId[] = ['2x', '2x', '4x', '4x', '6x', 'thermal', 'night'];
        const droppedScope = dropPool[Math.floor(Math.random() * dropPool.length)];
        const scX = THREE.MathUtils.clamp(bot.x - 0.9, -MAP_HALF_SIZE + 14, MAP_HALF_SIZE - 14);
        this.createLootDrop({
          id: `drop_scope_${Date.now()}_${Math.random()}`,
          type: 'scope',
          scopeId: droppedScope,
          amount: 1,
          x: scX,
          y: getTerrainHeight(scX, bot.z),
          z: bot.z,
          label: SCOPES[droppedScope].name,
        });
      }
    }

    if (bot.id === this.spectatingBotId) {
      const nextAlly =
        this.bots.find((b) => b.team === 'ally' && b.alive && !b.knocked) ??
        this.bots.find((b) => b.team === 'ally' && b.alive);
      this.spectatingBotId = nextAlly ? nextAlly.id : null;
    }

    if (!skipMatchCheck) {
      this.checkMatchState();
    }
  }

  private damageGloo(gloo: GlooEntity, dmg: number) {
    gloo.hp -= dmg;
    if (gloo.hp <= 0) {
      this.scene.remove(gloo.mesh);
      const idx = this.gloos.indexOf(gloo);
      if (idx !== -1) this.gloos.splice(idx, 1);
    } else {
      const ratio = Math.max(0.45, Math.min(1, gloo.hp / 750));
      gloo.mesh.traverse((obj) => {
        const m = obj as THREE.Mesh;
        if (m.isMesh && m.material && 'transparent' in m.material && (m.material as THREE.MeshStandardMaterial).transparent) {
          (m.material as THREE.MeshStandardMaterial).opacity = 0.35 + ratio * 0.45;
        }
      });
    }
  }

  private pushKillFeed(
    killer: string,
    victim: string,
    weaponName: string,
    headshot: boolean,
    isPlayerInvolved: boolean,
    eventType: 'kill' | 'knock' | 'finish' = 'kill',
    weaponSkinId?: string
  ) {
    this.killFeed.unshift({
      id: `kf_${Date.now()}_${Math.random()}`,
      killer,
      victim,
      weaponName,
      weaponSkinId,
      headshot,
      isPlayerInvolved,
      eventType,
      timestamp: performance.now(),
    });
    if (this.killFeed.length > 4) this.killFeed.pop();
  }

  private spawnEvoMuzzleFlash(skinId: EvoSkinId, pos: THREE.Vector3, dir: THREE.Vector3) {
    const handle = buildEvoMuzzleFlash(skinId);
    handle.group.position.copy(pos);
    handle.group.lookAt(pos.x + dir.x, pos.y + dir.y, pos.z + dir.z);
    this.scene.add(handle.group);
    this.evoVfxEffects.push({
      handle,
      startedAt: performance.now(),
      duration: skinId === 'skin_awm_agujero_negro' ? 230 : 115,
    });
  }

  private spawnEvoTracer(from: THREE.Vector3, to: THREE.Vector3, skinId: EvoSkinId) {
    const handle = buildEvoTracerGroup(from, to, skinId);
    this.scene.add(handle.group);
    this.evoVfxEffects.push({
      handle,
      startedAt: performance.now(),
      duration: skinId === 'skin_awm_agujero_negro' ? 280 : 135,
    });
  }

  private spawnEvoHitImpact(skinId: EvoSkinId, pos: THREE.Vector3, headshot: boolean) {
    const handle = buildEvoHitImpact(skinId, headshot);
    handle.group.position.copy(pos);
    this.scene.add(handle.group);
    this.evoVfxEffects.push({
      handle,
      startedAt: performance.now(),
      duration: headshot ? 340 : 250,
    });
  }

  private spawnTracer(from: THREE.Vector3, to: THREE.Vector3, colorHex: string) {
    const geo = new THREE.BufferGeometry().setFromPoints([from.clone(), to.clone()]);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, expiresAt: performance.now() + 75 });
  }

  private spawnChromaticKillEffect(x: number, y: number, z: number) {
    const handle = buildChromaticKillEffect();
    handle.group.position.set(x, y, z);
    handle.group.rotation.y = this.pyaw;
    this.scene.add(handle.group);
    this.killEffects.push({
      handle,
      startedAt: performance.now(),
      duration: 2400,
    });
  }

  private spawnBlackHoleKillEffect(x: number, y: number, z: number) {
    const handle = buildBlackHoleKillEffect();
    handle.group.position.set(x, y, z);
    handle.group.rotation.y = this.pyaw;
    this.scene.add(handle.group);
    this.killEffects.push({
      handle,
      startedAt: performance.now(),
      duration: 2400,
    });
  }

  private spawnFinisherKillEffect(x: number, y: number, z: number) {
    const handle = buildFinisherKillEffect();
    handle.group.position.set(x, y, z);
    handle.group.rotation.y = this.pyaw;
    this.scene.add(handle.group);
    this.killEffects.push({
      handle,
      startedAt: performance.now(),
      duration: 1200,
    });
  }

  private disposeKillEffect(handle: ChromaticKillEffectHandle) {
    this.scene.remove(handle.group);
    disposeEvoObject3D(handle.group);
  }

  private damagePlayer(rawDmg: number, attackerX: number, attackerZ: number, attackerName: string, weaponName: string) {
    if (this.phase !== 'combat' || this.hp <= 0) return;

    let dmg = rawDmg;
    if (performance.now() < this.skillActiveEnd && this.skillLoadout.active === 'chrono_escudo') {
      dmg *= 0.65;
    }
    if (this.vestHp > 0) {
      const baseAbsorb = this.vestLevel === 3 ? 0.45 : this.vestLevel === 2 ? 0.34 : 0.22;
      const andrewActive = this.hasPassiveSkill('andrew_chaleco');
      const absorb = Math.min(0.6, baseAbsorb + (andrewActive ? 0.08 : 0));
      const wearRate = andrewActive ? 0.3 : 0.45;
      this.vestHp = Math.max(0, this.vestHp - rawDmg * wearRate);
      if (this.vestHp === 0) this.vestLevel = 0;
      dmg *= 1 - absorb;
    }

    this.hp = Math.max(0, this.hp - Math.round(dmg));
    this.hitDirectionDeg =
      THREE.MathUtils.radToDeg(Math.atan2(attackerX - this.px, attackerZ - this.pz) - this.pyaw);
    this.hitDirectionTime = performance.now();

    if (this.hp <= 0) {
      this.cancelFinisher(true);
      this.pushKillFeed(attackerName, 'Tú', weaponName, false, true);
      if (this.mode === 'clash_squad' || (this.mode === 'br_bermuda' && this.brTeamSize !== 'solo')) {
        this.isFiring = false;
        this.isAds = false;
        this.isHealing = false;
        this.isReloading = false;
        this.cancelEmote();
        this.playerRig.root.visible = false;
        this.playerShadow.visible = false;
        this.alokAuraMesh.visible = false;
        const aliveAlly =
          this.bots.find((b) => b.team === 'ally' && b.alive && !b.knocked) ??
          this.bots.find((b) => b.team === 'ally' && b.alive);
        if (aliveAlly && !this.spectatingBotId) {
          this.spectatingBotId = aliveAlly.id;
        }
        this.checkMatchState();
        this.emitHud();
      } else if (this.mode === 'training') {
        this.hp = this.maxHp;
      } else {
        this.endMatch(false);
      }
    }
  }

  private checkMatchState() {
    if (this.phase !== 'combat') return;
    if (this.mode === 'br_bermuda') {
      if (this.brTeamSize !== 'solo') {
        const standingBySquad = new Map<string, number>();
        if (this.hp > 0) {
          standingBySquad.set('player_squad', 1);
        }
        for (const b of this.bots) {
          if (b.alive && !b.knocked) {
            standingBySquad.set(b.squadId, (standingBySquad.get(b.squadId) ?? 0) + 1);
          }
        }
        for (const b of this.bots) {
          if (b.alive && b.knocked && (standingBySquad.get(b.squadId) ?? 0) === 0) {
            this.killBot(
              b,
              b.knockedByPlayer ? 'Tú' : b.knockedBy ?? 'Escuadra',
              b.knockedWeapon || 'Escuadra',
              false,
              b.knockedByPlayer,
              'kill',
              true
            );
          }
        }
        const playerSquadAlive =
          (this.hp > 0 ? 1 : 0) +
          this.bots.filter((b) => b.alive && b.squadId === 'player_squad').length;
        if (playerSquadAlive === 0) {
          this.cancelFinisher(true);
          this.endMatch(false);
          return;
        }
      }
      const aliveEnemies = this.bots.filter((b) => b.alive && b.team === 'enemy').length;
      if (aliveEnemies === 0) {
        this.cancelFinisher(true);
        this.endMatch(true);
      }
    } else if (this.mode === 'clash_squad') {
      const standingEnemies = this.bots.filter((b) => b.alive && !b.knocked && b.team === 'enemy').length;
      const standingAllies =
        this.bots.filter((b) => b.alive && !b.knocked && b.team === 'ally').length + (this.hp > 0 ? 1 : 0);
      if (standingEnemies === 0 && this.roundResetAt === 0) {
        for (const b of this.bots) {
          if (b.alive && b.knocked && b.team === 'enemy') {
            this.killBot(
              b,
              b.knockedByPlayer ? 'Tú' : b.knockedBy ?? 'Vengadores',
              b.knockedWeapon || 'Escuadra',
              false,
              b.knockedByPlayer,
              'kill',
              true
            );
          }
        }
        this.finishClashRound('ally');
      } else if (standingAllies === 0 && this.roundResetAt === 0) {
        for (const b of this.bots) {
          if (b.alive && b.knocked && b.team === 'ally') {
            this.killBot(
              b,
              b.knockedBy ?? 'Villanos',
              b.knockedWeapon || 'Escuadra',
              false,
              false,
              'kill',
              true
            );
          }
        }
        this.finishClashRound('enemy');
      }
    }
  }

  private getKillRankPoints(killCount: number): number {
    if (killCount <= 1) return 20;
    if (killCount === 2) return 30;
    if (killCount === 3) return 45;
    if (killCount <= 5) return 60;
    return 60 + (killCount - 5) * 10;
  }

  private addMatchRankGain(amount: number, label: string) {
    if (this.mode === 'training') return;
    this.matchRankGain += amount;
    this.lastRankEvent = { amount, label, time: performance.now() };
    this.emitHud();
  }

  private getCurrentPlacement(): number {
    if (this.mode === 'br_bermuda' && this.brTeamSize !== 'solo') {
      const enemySquads = new Set<string>();
      for (const b of this.bots) {
        if (b.alive && b.team === 'enemy') enemySquads.add(b.squadId);
      }
      return enemySquads.size + 1;
    }
    return this.bots.filter((b) => b.alive && b.team === 'enemy').length + 1;
  }

  private endMatch(victory: boolean, antiCheatBlocked = false) {
    if (this.phase === 'victory' || this.phase === 'eliminated' || this.phase === 'lobby') return;
    this.phase = victory ? 'victory' : 'eliminated';
    this.isFiring = false;
    this.isAds = false;
    this.setCanvasFilter('');
    this.clashBarrierGroup.visible = false;
    this.roundResetAt = 0;
    this.clashPhase = 'round_end';
    this.cancelFinisher(true);
    this.combatBanner = null;
    this.cancelEmote();
    if (victory && !antiCheatBlocked) soundEngine.playBooyah();
    const placement = victory && !antiCheatBlocked ? 1 : this.getCurrentPlacement();
    const isBlocked = antiCheatBlocked || this.antiCheat.isBlocked();
    // BR Clasificatoria points come strictly from performance (kills, assists, damage dealt) — 0 for survival or placement
    const rankDelta = isBlocked ? 0 : this.mode === 'br_bermuda' ? this.matchRankGain : 0;
    const starsDelta = isBlocked ? 0 : this.mode === 'clash_squad' ? 1 : 0;

    // Filter results table STRICTLY to:
    // (1) Players who remained alive at the end of the match
    // (2) Enemies the player personally eliminated during the match
    const resultsTable: MatchResultPlayerRow[] = [];
    if (this.hp > 0 || (victory && !isBlocked)) {
      resultsTable.push({
        id: 'player_self',
        name: 'Tú',
        status: 'alive',
        kills: this.kills,
        damage: this.damageDealt,
        isPlayer: true,
        isAlly: true,
        placement,
      });
    }
    for (const b of this.bots) {
      if (b.alive) {
        resultsTable.push({
          id: b.id,
          name: b.name,
          status: 'alive',
          kills: 0,
          damage: Math.round(b.playerDamageDealt),
          isPlayer: false,
          isAlly: b.team === 'ally',
        });
      }
    }
    for (const row of this.playerEliminatedRows) {
      if (!resultsTable.some((r) => r.id === row.id)) {
        resultsTable.push(row);
      }
    }

    this.emitHud();
    this.callbacks.onMatchEnd({
      victory: isBlocked ? false : victory,
      placement,
      kills: this.kills,
      assists: this.assists,
      damageDealt: this.damageDealt,
      headshots: this.headshots,
      survivalTimeSec: Math.round(this.elapsedMatchSec),
      mode: this.mode,
      brTeamSize: this.mode === 'br_bermuda' ? this.brTeamSize : undefined,
      rankDelta,
      starsDelta,
      antiCheatBlocked: isBlocked,
      antiCheatReason: isBlocked ? this.antiCheat.getBlockReason() : null,
      violationCount: this.antiCheat.getStrikes(),
      resultsTable,
    });
  }

  // ===== MAIN LOOP =====
  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(0.05, this.clock.getDelta());
      const now = performance.now();
      this.update(dt, now);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };
    this.clock.getDelta();
    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(rawDt: number, now: number) {
    const dt =
      this.phase === 'combat'
        ? this.antiCheat.checkTimeDilation(now, rawDt)
        : rawDt;
    const timeSec = now * 0.001;
    if (this.phase === 'lobby' && this.lobbyDecorHandle) {
      this.lobbyDecorHandle.update(timeSec, dt);
    } else if (this.phase !== 'lobby' && this.mapDecorHandle) {
      this.mapDecorHandle.update(timeSec, dt);
    }

    // Expire tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      if (now >= this.tracers[i].expiresAt) {
        this.scene.remove(this.tracers[i].line);
        this.tracers[i].line.geometry.dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Subtle spin for BR coin pickups & vending machine beacon rings (zero GC)
    if (this.mode === 'br_bermuda' && this.phase !== 'lobby') {
      const ringScale = 1 + Math.sin(timeSec * 3.0) * 0.05;
      for (const vm of this.vendingMachines) {
        if (vm.ringMesh) vm.ringMesh.scale.set(ringScale, ringScale, 1);
      }
      for (const l of this.loots) {
        if (l.item.type === 'coin' && l.mesh.children[1]) {
          l.mesh.children[1].rotation.y = timeSec * 2.4;
        }
      }
    }

    // Animate MP40 Cromatica elimination effects
    for (let i = this.killEffects.length - 1; i >= 0; i--) {
      const fx = this.killEffects[i];
      const t = (now - fx.startedAt) / fx.duration;
      if (t >= 1) {
        this.disposeKillEffect(fx.handle);
        this.killEffects.splice(i, 1);
        continue;
      }

      const {
        hologram,
        outerPillar,
        innerPillar,
        slashGroup,
        starburstGroup,
        groundRing,
        shards,
      } = fx.handle;

      const fadeOut = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;

      // 00:00 -> 00:01: Icy hologram flickers and shatters
      const holoAlpha = t < 0.48 ? (1 - t / 0.48) * 0.82 : 0;
      hologram.visible = holoAlpha > 0.02;
      hologram.scale.set(
        1 + t * 0.25,
        1 + Math.sin(t * 28) * 0.04,
        1 + t * 0.25
      );
      hologram.children.forEach((child) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = holoAlpha;
      });

      // 00:00 -> 00:01.5: Twin magenta/cyan light pillars erupt skyward
      const pillarRise = Math.min(1, t / 0.24);
      const pillarWidth = t < 0.55 ? 0.85 + Math.sin(t * Math.PI) * 0.45 : 1.15 * fadeOut + 0.15;
      outerPillar.scale.set(pillarWidth, 0.25 + pillarRise * 1.1, pillarWidth);
      (outerPillar.material as THREE.MeshBasicMaterial).opacity =
        (t < 0.55 ? 0.58 : 0.65 * fadeOut);
      innerPillar.scale.set(pillarWidth * 0.9, 0.3 + pillarRise * 1.15, pillarWidth * 0.9);
      (innerPillar.material as THREE.MeshBasicMaterial).opacity =
        (t < 0.55 ? 0.78 : 0.85 * fadeOut);

      // Diagonal pink/cyan laser slashes spin & expand
      slashGroup.visible = t < 0.68;
      slashGroup.rotation.y += dt * 7.5;
      const slashScale = 0.65 + Math.min(1, t / 0.45) * 0.95;
      slashGroup.scale.set(slashScale, slashScale, slashScale);
      const slashFade = t < 0.42 ? 1 : Math.max(0, 1 - (t - 0.42) / 0.26);
      slashGroup.children.forEach((child, idx) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = (idx === 0 ? 0.92 : 0.85) * slashFade;
      });

      // 00:02: Blinding cross-shaped white/cyan starburst flare
      const flareT =
        t < 0.42
          ? 0
          : t < 0.58
            ? (t - 0.42) / 0.16
            : Math.max(0, 1 - (t - 0.58) / 0.34);
      starburstGroup.visible = flareT > 0.01;
      const starScale = 0.25 + flareT * 1.65;
      starburstGroup.scale.set(starScale, starScale, starScale);
      starburstGroup.rotation.z += dt * 1.4;
      starburstGroup.children.forEach((child) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = flareT * 0.96;
      });

      // Expanding violet ground shockwave ring & rune disc
      const ringScale = 0.75 + t * 4.2;
      groundRing.scale.set(ringScale, ringScale, 1);
      groundRing.rotation.z += dt * 1.4;
      (groundRing.material as THREE.MeshBasicMaterial).opacity = 0.85 * fadeOut;
      if (groundRing.children[0]) {
        const childMat = (groundRing.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        if (childMat) childMat.opacity = 0.92 * fadeOut;
      }

      // Floating prismatic crystal shards exploding outward
      for (const s of shards) {
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.position.z += s.vz * dt;
        s.vy -= 1.5 * dt;
        s.mesh.rotation.x += s.rx * dt;
        s.mesh.rotation.y += s.ry * dt;
        const smat = s.mesh.material as THREE.MeshBasicMaterial;
        smat.opacity = 0.92 * fadeOut;
      }
    }

    // Animate transient evo VFX (muzzle flashes, energy beams, hit impacts)
    for (let i = this.evoVfxEffects.length - 1; i >= 0; i--) {
      const fx = this.evoVfxEffects[i];
      const t = (now - fx.startedAt) / fx.duration;
      if (t >= 1) {
        this.scene.remove(fx.handle.group);
        disposeEvoObject3D(fx.handle.group);
        this.evoVfxEffects.splice(i, 1);
        continue;
      }
      fx.handle.update(t, dt, timeSec);
    }

    // Animate Gloo Wall 3D pop-up deploy
    for (const g of this.gloos) {
      if (g.mesh.scale.y < 1) {
        g.mesh.scale.y = Math.min(1, g.mesh.scale.y + dt * 7.5);
      }
    }

    if (this.activeEmote && now >= this.activeEmote.endsAt) {
      this.cancelEmote();
    }
    const emoteId = this.activeEmote ? this.activeEmote.id : null;

    if (this.phase === 'lobby') {
      const portrait = this.camera.aspect < 1;
      const lobbyFov = this.getAdaptiveFov(52);

      if (Math.abs(this.camera.fov - lobbyFov) > 0.2) {
        this.camera.fov = lobbyFov;
        this.camera.updateProjectionMatrix();
      }
      this.lobbyArena.portalVortex.rotation.z -= dt * 0.72;
      this.lobbyArena.skyVortex.rotation.z += dt * 0.34;
      const basePortalOpacity = 0.84 + Math.sin(timeSec * 2.5) * 0.08;
      const portalTargetOpacity = this.camera.position.z < 11.35 ? basePortalOpacity * 0.16 : basePortalOpacity;
      this.lobbyArena.portalCoreMat.opacity = THREE.MathUtils.damp(
        this.lobbyArena.portalCoreMat.opacity,
        portalTargetOpacity,
        12,
        dt
      );
      this.lobbyArena.petGroup.position.y = 0.27 + Math.sin(timeSec * 2.6) * 0.02;

      const isLuck = this.lobbyFocus === 'luck';
      const isEvoShowcase = this.lobbyFocus === 'evo';
      if (isEvoShowcase) {
        this.evoShowcaseRecoil = THREE.MathUtils.damp(this.evoShowcaseRecoil, 0, 7.5, dt);
        if (now >= this.evoShowcaseAutoSpinResumeAt) {
          this.evoShowcaseYaw += dt * 0.34;
        }
        if (this.evoShowcasePivot) {
          this.evoShowcasePivot.rotation.y = this.evoShowcaseYaw;
          this.evoShowcasePivot.position.y =
            1.16 + Math.sin(timeSec * 1.9) * 0.055;
          this.evoShowcasePivot.rotation.z =
            Math.sin(timeSec * 1.2) * 0.035 + this.evoShowcaseRecoil * 0.14;
        }
        if (this.evoShowcaseWeapon) {
          animateEvoWeaponMesh(this.evoShowcaseWeapon, timeSec, {
            recoilKick: this.evoShowcaseRecoil,
            isLobby: true,
          });
        }
        if (this.evoShowcasePedestal) {
          animateEvoWeaponMesh(this.evoShowcasePedestal, timeSec, {
            recoilKick: this.evoShowcaseRecoil * 0.5,
            isLobby: true,
          });
        }
        if (this.playerRig) this.playerRig.root.visible = false;
        if (this.playerShadow) this.playerShadow.visible = false;
        this.alokAuraMesh.visible = false;

        const isAwm = this.evoShowcaseSkinId === 'skin_awm_agujero_negro';
        const showDist = portrait ? (isAwm ? 4.35 : 3.45) : (isAwm ? 2.85 : 2.35);
        _camTarget.set(0, this.py + 1.06, 14.0);
        _camGoal.set(
          Math.sin(timeSec * 0.28) * 0.14,
          this.py + (portrait ? 1.48 : 1.34),
          14.0 + showDist
        );
        this.camera.position.lerp(_camGoal, 1 - Math.exp(-8 * dt));
        this.camera.lookAt(_camTarget);
        this.sunLight.position.set(3.5, 16, 22);
        this.sunLight.target.position.set(0, this.py + 1.0, 14.0);
        return;
      }
      let entShakeX = 0;
      let entShakeY = 0;
      let playerIsEntering = false;

      if (this.activeEntrance && this.glacialEntrance && this.playerRig && !isLuck) {
        const ent = this.activeEntrance;
        let anchorX = this.px;
        let anchorY = this.py;
        let anchorZ = this.pz;
        let targetYaw = 0.08;
        let vfxScale = 0.44;
        let cancelMissing = false;

        if (ent.isFriend) {
          const slotEntry = this.lobbySquadRigs.find((e) => e.playerId === ent.allyPlayerId);
          if (slotEntry) {
            anchorX = slotEntry.rig.root.position.x;
            anchorY = slotEntry.rig.root.position.y;
            anchorZ = slotEntry.rig.root.position.z;
            targetYaw = slotEntry.slotYaw;
            vfxScale = 0.36;
          } else {
            const stillInParty = this.lobbyTeamPreview.allies.some(
              (a) => a.playerId === ent.allyPlayerId
            );
            if (!stillInParty) {
              cancelMissing = true;
            } else {
              anchorX = 1.08;
              anchorY = this.py;
              anchorZ = 13.45;
              targetYaw = -0.22;
              vfxScale = 0.36;
            }
          }
        }

        if (cancelMissing) {
          this.cancelEntrance();
        } else {
          const elapsedSec = (now - ent.startedAt) / 1000;
          const actorRig = ent.friendRig ?? this.playerRig;
          const actorWings = ent.friendRig
            ? ent.friendHasWings
            : Boolean(this.equippedCosmetics.wings);

          const res = updateGlacialEntrance(
            this.glacialEntrance,
            actorRig,
            actorWings,
            this.camera,
            anchorX,
            anchorY,
            anchorZ,
            elapsedSec,
            portrait,
            _camGoal,
            _camTarget,
            lobbyFov,
            true,
            targetYaw,
            vfxScale
          );

          if (res.finished) {
            this.cancelEntrance();
          } else {
            entShakeX = res.shakeX;
            entShakeY = res.shakeY;
            playerIsEntering = !ent.isFriend;
            if (playerIsEntering && this.playerShadow) {
              this.playerShadow.visible = false;
            }
          }
        }
      }

      let lobbyLift = 0;
      if (!playerIsEntering) {
        const isAscenso = emoteId === 'ascenso_angelical';
        const isBlackHoleEmote = emoteId === 'abismo_cosmico_awm';
        const isChromaticEmote = emoteId === 'cromatico_mp40';
        const lockedFacingYaw = this.activeEmote ? this.emoteLockedYaw : this.pyaw;
        if (this.playerRig) {
          this.playerRig.root.visible = true;
          this.playerRig.angelWings.visible =
            isAscenso ||
            Boolean(this.equippedCosmetics.wings) ||
            isLuck;
        }

        if (isAscenso && this.activeEmote) {
          const elapsed = (now - this.activeEmote.startedAt) / 1000;
          lobbyLift = Math.sin(Math.min(1, elapsed / 3.8) * Math.PI) * 0.42;
          this.playerRig.root.position.set(this.px, this.py + lobbyLift, this.pz);
          this.playerRig.root.rotation.y = lockedFacingYaw;
          this.alokAuraMesh.visible = true;
          (this.alokAuraMesh.material as THREE.MeshBasicMaterial).color.set('#fbbf24');
          this.alokAuraMesh.position.set(this.px, this.py + 0.06, this.pz);
        } else if ((isBlackHoleEmote || isChromaticEmote) && this.activeEmote) {
          this.playerRig.root.position.set(this.px, this.py, this.pz);
          this.playerRig.root.rotation.y = lockedFacingYaw;
          this.alokAuraMesh.visible = true;
          (this.alokAuraMesh.material as THREE.MeshBasicMaterial).color.set(
            isBlackHoleEmote ? '#9333ea' : Math.sin(timeSec * 4) > 0 ? '#22d3ee' : '#e879f9'
          );
          this.alokAuraMesh.position.set(this.px, this.py + 0.06, this.pz);
        } else {
          const hoverY = isLuck && !this.activeEmote ? 0.22 + Math.sin(timeSec * 2.8) * 0.09 : 0;
          this.playerRig.root.position.set(this.px, this.py + hoverY, this.pz);
          this.playerRig.root.rotation.y = lockedFacingYaw;
          this.alokAuraMesh.visible = false;
        }

        const emoteProgress = this.activeEmote
          ? Math.min(
              1,
              (now - this.activeEmote.startedAt) /
                Math.max(1, this.activeEmote.endsAt - this.activeEmote.startedAt)
            )
          : 0;
        animateCharacterRig(
          this.playerRig,
          timeSec,
          0,
          false,
          false,
          false,
          isLuck,
          0,
          emoteId,
          emoteProgress
        );
        animateEvoWeaponMesh(this.playerRig.weaponSocket, timeSec, { isLobby: true });
        if (this.playerShadow) {
          this.playerShadow.visible = true;
          this.playerShadow.position.set(this.px, this.py + 0.02, this.pz);
        }
      }

      let visibleSquadCount = 0;
      const enteringAllyId = this.activeEntrance?.isFriend ? this.activeEntrance.allyPlayerId : null;
      for (const entry of this.lobbySquadRigs) {
        if (!entry.rig.root.visible) {
          if (enteringAllyId !== null && entry.playerId === enteringAllyId) {
            visibleSquadCount++;
          }
          continue;
        }
        visibleSquadCount++;
        animateCharacterRig(
          entry.rig,
          timeSec + entry.phaseOffset,
          0,
          false,
          false,
          false,
          false,
          0,
          null,
          0,
          0,
          false,
          WEAPONS[entry.weaponId]?.category,
          entry.weaponId
        );
        animateEvoWeaponMesh(entry.rig.weaponSocket, timeSec + entry.phaseOffset, { isLobby: true });
      }

      const isEvoEmoteLobby = emoteId === 'abismo_cosmico_awm' || emoteId === 'cromatico_mp40';
      const entrancePad = (this.activeEntrance && !isLuck ? 0.55 : 0) + (isEvoEmoteLobby ? 0.32 : 0);
      const dist =
        (isLuck
          ? portrait
            ? 4.9
            : 3.7
          : visibleSquadCount >= 3
            ? portrait
              ? 6.6
              : 5.45
            : visibleSquadCount === 2
              ? portrait
                ? 6.15
                : 5.05
              : visibleSquadCount === 1
                ? portrait
                  ? 5.55
                  : 4.6
                : portrait
                  ? 4.9
                  : 3.95) + entrancePad;
      const targetX =
        isLuck && !portrait
          ? -1.05
          : visibleSquadCount >= 3
            ? 0.24
            : visibleSquadCount === 2
              ? -0.14
              : visibleSquadCount === 1
                ? 0.36
                : 0.18;
      const camY =
        (visibleSquadCount >= 3
          ? 1.56
          : visibleSquadCount === 2
            ? 1.5
            : visibleSquadCount === 1
              ? 1.44
              : portrait
                ? 1.38
                : 1.34) + (this.activeEntrance && !isLuck ? 0.18 : 0);

      if (this.activeEmote || this.lobbyEmoteOrbitReturn) {
        const orbitRate = this.activeEmote ? 14 : 10;
        this.lobbyOrbitYawCur = THREE.MathUtils.damp(
          this.lobbyOrbitYawCur,
          this.lobbyOrbitYaw,
          orbitRate,
          dt
        );
        this.lobbyOrbitPitchCur = THREE.MathUtils.damp(
          this.lobbyOrbitPitchCur,
          this.activeEmote ? this.lobbyOrbitPitch : 0,
          orbitRate,
          dt
        );
        const orbitYaw = this.lobbyOrbitYawCur;
        const cosPitch = Math.cos(this.lobbyOrbitPitchCur);
        const backFactor = isLuck ? 0 : Math.max(0, -Math.cos(orbitYaw));
        const orbitDist = Math.min(dist, THREE.MathUtils.lerp(dist, 2.9, backFactor * backFactor));
        const centerX = this.activeEmote ? (isLuck && !portrait ? -1.05 : this.px) : targetX;
        const centerZ = this.activeEmote ? this.pz : 14.0;
        const centerY = this.py + 1.12 + lobbyLift * 0.55;
        _camTarget.set(centerX + entShakeX * 0.5, centerY + entShakeY * 0.5, centerZ);
        _camGoal.set(
          centerX + Math.sin(orbitYaw) * orbitDist * cosPitch + entShakeX,
          centerY + (camY - 1.12) * cosPitch + Math.sin(this.lobbyOrbitPitchCur) * orbitDist + entShakeY,
          centerZ + Math.cos(orbitYaw) * orbitDist * cosPitch
        );
        if (_camGoal.y < this.py + 0.34) _camGoal.y = this.py + 0.34;
        this.camera.position.lerp(_camGoal, 1 - Math.exp(-16 * dt));
        this.camera.lookAt(_camTarget);
        if (
          !this.activeEmote &&
          Math.abs(this.lobbyOrbitYawCur - this.lobbyOrbitYaw) < 0.015 &&
          Math.abs(this.lobbyOrbitPitchCur) < 0.015
        ) {
          this.lobbyOrbitYawCur = this.lobbyOrbitYaw;
          this.lobbyOrbitPitchCur = 0;
          this.lobbyEmoteOrbitReturn = false;
        }
      } else {
        this.lobbyOrbitYawCur = this.lobbyOrbitYaw;
        this.lobbyOrbitPitchCur = 0;
        const swayYaw = this.lobbyOrbitYaw + Math.sin(timeSec * 0.45) * 0.03;
        _camTarget.set(
          targetX + entShakeX * 0.5,
          this.py + 1.12 + (this.activeEntrance && !isLuck ? 0.16 : 0) + entShakeY * 0.5,
          14.0
        );
        _camGoal.set(
          targetX + Math.sin(swayYaw) * dist + entShakeX,
          this.py + camY + entShakeY,
          14.0 + Math.cos(swayYaw) * dist
        );
        this.camera.position.lerp(_camGoal, 1 - Math.exp(-8 * dt));
        this.camera.lookAt(_camTarget);
      }
      this.sunLight.position.set(4, 18, 24);
      this.sunLight.target.position.set(0, this.py, 14);
      return;
    }

    this.elapsedMatchSec =
      this.mode === 'br_bermuda' && this.phase === 'plane' && this.brPlaneStage === 'waiting'
        ? 0
        : (now - this.matchStartTime) / 1000;

    if (this.roundResetAt > 0 && now >= this.roundResetAt) {
      this.roundResetAt = 0;
      this.squadScore.round++;
      this.startClashRound();
      return;
    }

    // Clash Squad phase countdown (buy barrier -> combat -> timeout tie-breaker)
    if (this.mode === 'clash_squad' && this.phase === 'combat' && this.roundResetAt === 0) {
      this.clashPhaseTimerSec = Math.max(0, this.clashPhaseTimerSec - dt);
      if (this.clashPhase === 'buy') {
        const pulse = 0.14 + Math.sin(timeSec * 3.8) * 0.03;
        for (const mat of this.clashBarrierMats) {
          mat.opacity = pulse;
        }
        if (this.clashPhaseTimerSec <= 0) {
          this.startClashCombatNow();
        }
      } else if (this.clashPhase === 'combat' && this.clashPhaseTimerSec <= 0) {
        this.resolveClashTimeout();
      }
    }

    // Read keyboard combined with touch joystick
    let moveX = this.moveAxis.x;
    let moveY = this.moveAxis.y;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) moveY += 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) moveY -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) moveX += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) moveX -= 1;

    const len = Math.hypot(moveX, moveY);
    if (len > 1) {
      moveX /= len;
      moveY /= len;
    }

    // Plane phase (Battle Royale 40s waiting orbit -> Bermuda crossing & drop)
    if (this.phase === 'plane') {
      this.playerRig.root.visible = false;
      this.playerShadow.visible = false;

      if (this.brPlaneStage === 'waiting') {
        this.brWaitLeftSec = Math.max(0, this.brWaitLeftSec - dt);
        const waitCeil = Math.ceil(this.brWaitLeftSec);
        if (waitCeil >= 1 && waitCeil <= 5 && waitCeil !== this.brLastCountdownTick) {
          this.brLastCountdownTick = waitCeil;
          soundEngine.playBrCountdownTick(waitCeil);
        }

        const elapsedWait = this.brWaitTotalSec - this.brWaitLeftSec;
        let joined = 1;
        for (const b of this.bots) {
          if (b.alive && b.joinedAtSec <= elapsedWait) joined++;
        }
        this.brJoinedCount = Math.min(this.brTargetPlayers, joined);

        this.brWaitOrbitAngle += dt * 0.095;
        const orbitR = 148;
        const orbitY = 128;
        const ox = Math.cos(this.brWaitOrbitAngle) * orbitR;
        const oz = Math.sin(this.brWaitOrbitAngle) * orbitR;
        const tx = -Math.sin(this.brWaitOrbitAngle);
        const tz = Math.cos(this.brWaitOrbitAngle);
        this.dropPlane.position.set(ox, orbitY, oz);
        _v2.set(ox + tx * 30, orbitY, oz + tz * 30);
        this.dropPlane.lookAt(_v2);
        this.brPlaneHeadingRad = Math.atan2(tx, -tz);
        animateDropPlane(this.dropPlane, timeSec, dt, {
          rampOpen: 0,
          engineRev: waitCeil <= 5 ? 1.25 : 0.96,
          jumpReady: false,
          bankRad: 0.16,
        });

        this.px = ox;
        this.py = orbitY - 2.2;
        this.pz = oz;

        this.computePlaneCameraGoal(_camGoal);
        this.camera.position.lerp(_camGoal, 1 - Math.exp(-7 * dt));
        _camTarget.set(ox, orbitY + 1.4, oz);
        this.camera.lookAt(_camTarget);

        if (waitCeil !== this.brLastWaitEmitSec || this.brJoinedCount !== this.brLastJoinedEmit) {
          this.brLastWaitEmitSec = waitCeil;
          this.brLastJoinedEmit = this.brJoinedCount;
          this.hudEmitAccum = 999;
        }

        if (this.brWaitLeftSec <= 0) {
          this.beginBrFlightDrop(now);
        }
      } else {
        this.advanceBrPlaneFlight(dt, timeSec);
        this.px = this.dropPlane.position.x;
        this.py = this.dropPlane.position.y - 2.2;
        this.pz = this.dropPlane.position.z;

        this.computePlaneCameraGoal(_camGoal);
        this.camera.position.lerp(_camGoal, 1 - Math.exp(-7 * dt));
        _camTarget.set(
          this.dropPlane.position.x,
          this.dropPlane.position.y + 1.2,
          this.dropPlane.position.z
        );
        this.camera.lookAt(_camTarget);

        if (this.planeProgress >= 0.88) {
          this.jumpFromPlane();
        }
      }
    } else if (this.phase === 'skydiving' || this.phase === 'parachute') {
      this.playerRig.root.visible = true;
      const isPara = this.phase === 'parachute';
      const horizSpeed = isPara ? 16.5 : 26;
      const forwardX = -Math.sin(this.pyaw);
      const forwardZ = -Math.cos(this.pyaw);
      const rightX = Math.cos(this.pyaw);
      const rightZ = -Math.sin(this.pyaw);

      this.px += (forwardX * moveY + rightX * moveX) * horizSpeed * dt;
      this.pz += (forwardZ * moveY + rightZ * moveX) * horizSpeed * dt;
      this.px = THREE.MathUtils.clamp(this.px, -MAP_HALF_SIZE + 10, MAP_HALF_SIZE - 10);
      this.pz = THREE.MathUtils.clamp(this.pz, -MAP_HALF_SIZE + 10, MAP_HALF_SIZE - 10);

      this.pvy = isPara ? -7.2 : -22.5;
      this.py += this.pvy * dt;

      const groundY = getTerrainHeight(this.px, this.pz);
      if (!isPara && this.py - groundY < 26) {
        this.phase = 'parachute';
      }
      if (this.py <= groundY + 0.1) {
        this.py = groundY;
        this.pvy = 0;
        this.onGround = true;
        this.phase = 'combat';
        this.antiCheat.resetRoundPosition(this.px, this.py, this.pz);
        this.checkMatchState();
      }

      this.playerRig.root.position.set(this.px, this.py, this.pz);
      this.playerRig.root.rotation.y = this.pyaw + Math.PI;
      animateCharacterRig(
        this.playerRig,
        timeSec,
        0,
        false,
        false,
        this.phase === 'skydiving',
        this.phase === 'parachute',
        0
      );

      this.playerShadow.visible = true;
      this.playerShadow.position.set(this.px, groundY + 0.04, this.pz);

      const camDist = isPara ? 6.5 : 5.2;
      _camTarget.set(this.px, this.py + 1.5, this.pz);
      _camGoal.set(
        this.px + Math.sin(this.pyaw) * camDist,
        this.py + 3.2 + this.ppitch * 2.5,
        this.pz + Math.cos(this.pyaw) * camDist
      );
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-9 * dt));
      this.camera.lookAt(_camTarget);
    } else if (this.phase === 'combat') {
      this.updateCombatPlayer(dt, now, timeSec, moveX, moveY);
    }

    // Keep the BR drop plane flying across the sky after the player jumps so remaining bots exit smoothly
    if (
      this.mode === 'br_bermuda' &&
      this.phase !== 'plane' &&
      this.brPlaneWasActive &&
      this.dropPlane.visible
    ) {
      this.advanceBrPlaneFlight(dt, timeSec);
    }

    // Update bots, safe zone & airdrop
    this.updateBots(dt, now, timeSec);
    this.updateSafeZone(dt, now);

    // Gently sway smoke clouds, spin ground scope pickups, respawn Training scopes & sync lighting
    for (const cloud of this.smokeClouds) {
      for (const child of cloud.children) {
        const ud = child.userData;
        if (ud && typeof ud.phase === 'number') {
          child.position.x = ud.baseX + Math.sin(timeSec * 0.55 + ud.phase) * 0.28;
          child.position.y = ud.baseY + Math.cos(timeSec * 0.42 + ud.phase) * 0.14;
        }
      }
    }
    for (const entry of this.loots) {
      if (entry.spinTarget && entry.baseY !== undefined) {
        const ph = entry.phase ?? 0;
        entry.spinTarget.rotation.y = timeSec * 1.35 + ph;
        entry.spinTarget.position.y = entry.baseY + Math.sin(timeSec * 2.4 + ph) * 0.055;
      }
    }
    if (this.pendingScopeRespawns.length > 0 && this.mode === 'training') {
      for (let i = this.pendingScopeRespawns.length - 1; i >= 0; i--) {
        const r = this.pendingScopeRespawns[i];
        if (now >= r.at) {
          this.pendingScopeRespawns.splice(i, 1);
          this.createLootDrop({
            id: r.id,
            type: 'scope',
            scopeId: r.scopeId,
            amount: 1,
            x: r.x,
            y: getTerrainHeight(r.x, r.z),
            z: r.z,
            label: SCOPES[r.scopeId].name,
          });
        }
      }
    }
    this.applyMatchLighting(dt);

    // Move shadow light around player for crisp shadows everywhere
    this.sunLight.position.set(this.px + 55, 95, this.pz + 45);
    this.sunLight.target.position.set(this.px, 0, this.pz);

    const activeOptic = this.getActiveAdsScope();
    const isSpecialOptic = activeOptic === 'thermal' || activeOptic === 'night';
    this.hudEmitAccum += dt;
    const hudInterval = isSpecialOptic
      ? 0.035
      : this.activeFinisher ||
          this.bots.some((b) => b.alive && (b.knocked || (this.mode === 'br_bermuda' && b.team === 'ally')))
        ? 0.045
        : 0.08;
    if (this.hudEmitAccum >= hudInterval) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateCombatPlayer(dt: number, now: number, timeSec: number, moveX: number, moveY: number) {
    if (this.canSpectateAllies()) {
      this.playerRig.root.visible = false;
      this.playerShadow.visible = false;
      this.alokAuraMesh.visible = false;

      const target =
        this.bots.find((b) => b.id === this.spectatingBotId && b.team === 'ally' && b.alive) ??
        this.bots.find((b) => b.team === 'ally' && b.alive && !b.knocked) ??
        this.bots.find((b) => b.team === 'ally' && b.alive);

      if (target) {
        this.spectatingBotId = target.id;
        this.px = target.x;
        this.pz = target.z;
        const specYaw = this.pyaw;
        const camDist = this.camera.aspect < 1 ? 4.8 : 4.2;
        const fx = -Math.sin(specYaw);
        const fz = -Math.cos(specYaw);
        const rx = Math.cos(specYaw);
        const rz = -Math.sin(specYaw);
        _camTarget.set(target.x + rx * 0.45 + fx * 6, target.y + 1.45 - Math.sin(this.ppitch) * 6, target.z + rz * 0.45 + fz * 6);
        _camGoal.set(
          target.x + rx * 0.45 - fx * camDist * Math.cos(this.ppitch),
          target.y + 1.7 + Math.sin(this.ppitch) * camDist * 0.7,
          target.z + rz * 0.45 - fz * camDist * Math.cos(this.ppitch)
        );
        const camTerrain = getTerrainHeight(_camGoal.x, _camGoal.z) + 0.5;
        if (_camGoal.y < camTerrain) _camGoal.y = camTerrain;
        this.camera.position.lerp(_camGoal, 1 - Math.exp(-14 * dt));
        this.camera.lookAt(_camTarget);
      }
      return;
    }

    this.playerRig.root.visible = true;
    this.playerShadow.visible = true;

    if (this.activeFinisher) {
      this.updateActiveFinisher(dt, now, timeSec);
      return;
    }

    const charDef = CHARACTERS[this.selectedChar];
    const slot = this.slots[this.activeSlot];
    const wepDef = slot ? WEAPONS[slot.weaponId] : WEAPONS.fists;

    // Reload completion
    if (this.isReloading && now >= this.reloadEndTime) {
      this.isReloading = false;
      if (slot && WEAPONS[slot.weaponId].category !== 'MELEE') {
        const needed = wepDef.magSize - slot.magAmmo;
        const take = Math.min(needed, slot.reserveAmmo);
        slot.magAmmo += take;
        slot.reserveAmmo -= take;
      }
    }

    // Heal completion
    if (this.isHealing && now >= this.healEndTime) {
      this.isHealing = false;
      if (this.medkits > 0) {
        if (this.mode !== 'training') this.medkits--;
        this.hp = Math.min(this.maxHp, this.hp + 75);
      }
    }

    // Active Skill Aura
    const skillActive = now < this.skillActiveEnd;
    const activeSkillId = this.skillLoadout.active;
    if (skillActive && activeSkillId) {
      this.alokAuraMesh.visible = true;
      this.alokAuraMesh.position.set(this.px, this.py + 0.08, this.pz);
      if (activeSkillId === 'alok_sonido') {
        this.hp = Math.min(this.maxHp, this.hp + 6 * dt);
      } else if (activeSkillId === 'k_maestro') {
        this.ep = Math.min(this.maxEp, this.ep + 4 * dt);
        this.hp = Math.min(this.maxHp, this.hp + 3 * dt);
      }
    } else {
      this.alokAuraMesh.visible = false;
    }

    // No survival rank points in BR Clasificatoria (performance-only scoring)

    // EP conversion regen
    if (this.ep > 0 && this.hp < this.maxHp) {
      const conv = Math.min(this.ep, 2.5 * dt);
      this.ep -= conv;
      this.hp = Math.min(this.maxHp, this.hp + conv);
    }

    // Cancel combat emote as soon as the player intentionally moves (WASD/arrows/joystick); otherwise stay completely still
    if (this.activeEmote && Math.hypot(moveX, moveY) > 0.15) {
      this.cancelEmote();
    }
    const isEmotingCombat = Boolean(this.activeEmote);
    if (isEmotingCombat) {
      this.sprintLocked = false;
      this.isCrouching = false;
    }
    const isSprinting =
      !isEmotingCombat &&
      (this.sprintLocked || (moveY > 0.72 && !this.isAds && !this.isCrouching)) &&
      !this.isHealing;
    const kellyBonus = this.hasPassiveSkill('kelly_carrera') ? 0.14 : charDef.speedBonus;
    let speed = 6.9 * wepDef.moveSpeedMult * (1 + kellyBonus);
    if (skillActive) {
      if (activeSkillId === 'tatsuya_impulso') speed *= 1.38;
      else if (activeSkillId === 'alok_sonido') speed *= 1.15;
      else if (activeSkillId === 'chrono_escudo') speed *= 1.1;
    }
    if (this.isCrouching) speed *= 0.56;
    else if (this.isAds) speed *= 0.62;
    else if (this.isHealing) speed *= 0.42;
    else if (isSprinting) speed *= 1.24;

    const forwardX = -Math.sin(this.pyaw);
    const forwardZ = -Math.cos(this.pyaw);
    const rightX = Math.cos(this.pyaw);
    const rightZ = -Math.sin(this.pyaw);

    const vx = isEmotingCombat ? 0 : (forwardX * moveY + rightX * moveX) * speed;
    const vz = isEmotingCombat ? 0 : (forwardZ * moveY + rightZ * moveX) * speed;

    let nextX = THREE.MathUtils.clamp(this.px + vx * dt, -MAP_HALF_SIZE + 2, MAP_HALF_SIZE - 2);
    let nextZ = THREE.MathUtils.clamp(this.pz + vz * dt, -MAP_HALF_SIZE + 2, MAP_HALF_SIZE - 2);

    // Keep player inside the Clash Squad protective spawn barrier during buy phase
    if (this.mode === 'clash_squad' && this.clashPhase === 'buy') {
      nextX = THREE.MathUtils.clamp(
        nextX,
        this.clashAllySpawn.x - (CLASH_SPAWN_HALF_X - 0.65),
        this.clashAllySpawn.x + (CLASH_SPAWN_HALF_X - 0.65)
      );
      nextZ = THREE.MathUtils.clamp(
        nextZ,
        this.clashAllySpawn.z - (CLASH_SPAWN_HALF_Z - 0.65),
        this.clashAllySpawn.z + (CLASH_SPAWN_HALF_Z - 0.65)
      );
    }

    // Resolve collisions against buildings & gloo walls
    const resolved = this.resolveCollisions(nextX, nextZ, this.py, 0.48);

    // Gravity & terrain ground
    const groundY = Math.max(-1.6, getTerrainHeight(resolved.x, resolved.z));
    this.pvy -= 21 * dt;
    const candidateY = this.py + this.pvy * dt;
    let finalY = candidateY;
    if (finalY <= groundY) {
      finalY = groundY;
      this.pvy = 0;
      this.onGround = true;
    }

    // Clamp HP/EP against memory tampering
    if (this.hp > this.maxHp || this.ep > this.maxEp) {
      this.hp = Math.min(this.hp, this.maxHp);
      this.ep = Math.min(this.ep, this.maxEp);
      this.antiCheat.registerViolation('tamper', 'Salud o EP fuera de rango permitido', now);
    }

    // Anti-Cheat movement verification (Speed Hack, Fly Hack, Wallhack/No-Clip)
    const validatedPos = this.antiCheat.validateCombatMovement({
      x: resolved.x,
      y: finalY,
      z: resolved.z,
      groundY,
      pvy: this.pvy,
      onGround: this.onGround,
      maxAllowedSpeed: Math.max(speed, 11.5),
      dt,
      colliders: this.colliders,
      gloos: this.gloos,
      nowPerf: now,
    });
    this.px = validatedPos.x;
    this.py = validatedPos.y;
    this.pz = validatedPos.z;
    if (this.antiCheat.isBlocked()) {
      this.endMatch(false, true);
      return;
    }

    // Footsteps
    const moveMag = Math.hypot(vx, vz);
    if (this.onGround && moveMag > 1.5) {
      this.footstepAccum += dt * (isSprinting ? 2.8 : 2.0);
      if (this.footstepAccum >= 1) {
        this.footstepAccum = 0;
        soundEngine.playFootstep();
      }
    }

    // Continuous auto-fire
    if (this.isFiring && wepDef.auto) {
      this.tryFirePlayer(now);
    }

    // Always auto-collect nearby FF Coin piles in Battle Royale
    if (this.mode === 'br_bermuda' && this.hp > 0) {
      for (let i = this.loots.length - 1; i >= 0; i--) {
        const l = this.loots[i].item;
        if (l.type === 'coin' && Math.hypot(l.x - this.px, l.z - this.pz) < 1.95) {
          this.applyLootPickup(i);
        }
      }
    }

    // Auto pickup nearby needed loot
    if (this.settings.autoPickup) {
      for (let i = this.loots.length - 1; i >= 0; i--) {
        const l = this.loots[i].item;
        if (Math.hypot(l.x - this.px, l.z - this.pz) < 2.2) {
          const isMeleePickup = l.type === 'weapon' && l.weaponId && WEAPONS[l.weaponId]?.category === 'MELEE';
          const wantsWeapon =
            l.type === 'weapon' &&
            (isMeleePickup ? this.slots[2].weaponId === 'fists' : !this.slots[0] || !this.slots[1]);
          const wantsMed = l.type === 'medkit' && this.medkits < 5;
          const wantsGloo = l.type === 'gloo' && this.glooWalls < 6;
          const wantsVest = l.type === 'vest' && (l.level || 1) > this.vestLevel;
          const wantsHelmet = l.type === 'helmet' && (l.level || 1) > this.helmetLevel;
          const wantsAmmo = l.type === 'ammo';
          const wantsScope =
            l.type === 'scope' && Boolean(l.scopeId) && this.shouldAutoPickupScope(l.scopeId!, l.id);
          if (wantsWeapon || wantsMed || wantsGloo || wantsVest || wantsHelmet || wantsAmmo || wantsScope) {
            this.applyLootPickup(i);
          }
        }
      }
    }

    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 14, dt);

    // Cancel combat emote only when attacking or aiming
    if (this.activeEmote && (this.isFiring || this.isAds)) {
      this.cancelEmote();
    }

    const combatEmote = this.activeEmote ? this.activeEmote.id : null;
    const isCombatAscenso = combatEmote === 'ascenso_angelical';
    const isCombatBlackHoleEmote = combatEmote === 'abismo_cosmico_awm';
    const isCombatChromaticEmote = combatEmote === 'cromatico_mp40';
    if (isCombatAscenso || isCombatBlackHoleEmote || isCombatChromaticEmote) {
      this.alokAuraMesh.visible = true;
      (this.alokAuraMesh.material as THREE.MeshBasicMaterial).color.set(
        isCombatBlackHoleEmote
          ? '#9333ea'
          : isCombatChromaticEmote
            ? Math.sin(timeSec * 4) > 0
              ? '#22d3ee'
              : '#e879f9'
            : '#fbbf24'
      );
      this.alokAuraMesh.position.set(this.px, this.py + 0.08, this.pz);
    } else if (now < this.skillActiveEnd && this.skillLoadout.active) {
      (this.alokAuraMesh.material as THREE.MeshBasicMaterial).color.set(
        SKILLS_CATALOG[this.skillLoadout.active].color
      );
    }

    this.playerRig.angelWings.visible =
      isCombatAscenso || Boolean(this.equippedCosmetics.wings);

    // Update character rig
    const combatLift = isCombatAscenso && this.activeEmote
      ? Math.sin(Math.min(1, (now - this.activeEmote.startedAt) / 3800) * Math.PI) * 0.38
      : 0;
    this.playerRig.root.position.set(this.px, this.py + combatLift, this.pz);
    this.playerRig.root.rotation.y = (this.activeEmote ? this.emoteLockedYaw : this.pyaw) + Math.PI;
    this.playerRig.vestMesh.visible = this.vestLevel > 0;
    this.playerRig.helmetMesh.visible = this.helmetLevel > 0;
    const combatEmoteProgress = this.activeEmote
      ? Math.min(
          1,
          (now - this.activeEmote.startedAt) /
            Math.max(1, this.activeEmote.endsAt - this.activeEmote.startedAt)
        )
      : 0;
    const reloadAnimProg = this.isReloading
      ? Math.max(0, Math.min(1, 1 - (this.reloadEndTime - now) / Math.max(1, wepDef.reloadTimeMs)))
      : 0;
    const firingThirdPerson = this.isFiring || now < this.fireThirdPersonUntil;
    animateCharacterRig(
      this.playerRig,
      timeSec,
      Math.min(1, moveMag / 7.5),
      this.isCrouching,
      this.isAds || firingThirdPerson,
      false,
      false,
      this.recoilKick,
      combatEmote,
      combatEmoteProgress,
      reloadAnimProg,
      isSprinting,
      wepDef.category,
      slot?.weaponId
    );
    animateEvoWeaponMesh(this.playerRig.weaponSocket, timeSec, {
      recoilKick: this.recoilKick,
      reloadProgress: reloadAnimProg,
      isFiring: this.isFiring,
      isAiming: this.isAds,
      isLobby: false,
    });
    this.playerShadow.position.set(this.px, groundY + 0.04, this.pz);

    // Exact Free Fire ADS optical zoom: snaps smoothly into centered first-person scope for every firearm
    const activeScope =
      !combatEmote && this.isAds && wepDef.category !== 'MELEE' ? resolveSlotScope(slot) : null;
    const baseFov = activeScope ? SCOPES[activeScope].fov : isSprinting ? 63 : 58;
    const targetFov = this.getAdaptiveFov(baseFov);
    const fovDamp = activeScope ? 22 : 16;
    if (Math.abs(this.camera.fov - targetFov) > 0.04) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, fovDamp, dt);
      this.camera.updateProjectionMatrix();
    }

    const useFp =
      !combatEmote &&
      (Boolean(activeScope) || (this.firstPerson && !firingThirdPerson));
    this.playerRig.root.visible = !useFp;
    this.playerShadow.visible = !useFp;

    const shoulderOffset = useFp ? 0 : firingThirdPerson ? 0.66 : 0.62;
    const camDist = useFp
      ? -0.14
      : firingThirdPerson
        ? this.camera.aspect < 1
          ? 4.25
          : 3.8
        : this.camera.aspect < 1
          ? 4.15
          : 3.65;
    const eyeH = this.isCrouching ? 1.12 : 1.56;

    if (combatEmote) {
      const portrait = this.camera.aspect < 1;
      const isEvoEmote = isCombatBlackHoleEmote || isCombatChromaticEmote;
      const orbitDist = isEvoEmote
        ? portrait
          ? 4.9
          : 4.25
        : isCombatAscenso
          ? portrait
            ? 4.7
            : 4.05
          : portrait
            ? 4.4
            : 3.85;
      this.emoteCamYawCur = THREE.MathUtils.damp(this.emoteCamYawCur, this.emoteCamYaw, 16, dt);
      this.emoteCamPitchCur = THREE.MathUtils.damp(this.emoteCamPitchCur, this.emoteCamPitch, 16, dt);
      const cosPitch = Math.cos(this.emoteCamPitchCur);
      const focusY = this.py + 1.12 + combatLift * 0.65;
      _camTarget.set(this.px, focusY, this.pz);
      _camGoal.set(
        this.px + Math.sin(this.emoteCamYawCur) * orbitDist * cosPitch,
        focusY + Math.sin(this.emoteCamPitchCur) * orbitDist,
        this.pz + Math.cos(this.emoteCamYawCur) * orbitDist * cosPitch
      );
      const camTerrain = getTerrainHeight(_camGoal.x, _camGoal.z) + 0.45;
      if (_camGoal.y < camTerrain) _camGoal.y = camTerrain;
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-20 * dt));
      this.camera.lookAt(_camTarget);
    } else if (this.emoteCamReturnActive && !useFp && !this.isFiring && !this.isAds) {
      const yawDiff = this.shortestAngleDiff(this.emoteCamYawCur, this.pyaw);
      const pitchDiff = this.ppitch - this.emoteCamPitchCur;
      const dampAlpha = 1 - Math.exp(-12 * dt);
      this.emoteCamYawCur += yawDiff * dampAlpha;
      this.emoteCamPitchCur += pitchDiff * dampAlpha;
      const blend = THREE.MathUtils.clamp(Math.abs(yawDiff) / 0.85, 0, 1);
      const curShoulder = shoulderOffset * (1 - blend);
      const cosPitch = Math.cos(this.emoteCamPitchCur);
      const focusY = THREE.MathUtils.lerp(this.py + eyeH, this.py + 1.12, blend);
      _camGoal.set(
        this.px + rightX * curShoulder + Math.sin(this.emoteCamYawCur) * camDist * cosPitch,
        focusY + Math.sin(this.emoteCamPitchCur) * Math.max(0.2, camDist) * 0.82,
        this.pz + rightZ * curShoulder + Math.cos(this.emoteCamYawCur) * camDist * cosPitch
      );
      const camTerrain = getTerrainHeight(_camGoal.x, _camGoal.z) + 0.45;
      if (_camGoal.y < camTerrain) _camGoal.y = camTerrain;
      const lookDist = 28;
      _camTarget.set(
        this.px + rightX * curShoulder + forwardX * lookDist * (1 - blend),
        focusY - Math.sin(this.ppitch) * lookDist * (1 - blend),
        this.pz + rightZ * curShoulder + forwardZ * lookDist * (1 - blend)
      );
      this.camera.position.lerp(_camGoal, 1 - Math.exp(-20 * dt));
      this.camera.lookAt(_camTarget);
      if (Math.abs(yawDiff) < 0.025 && Math.abs(pitchDiff) < 0.025) {
        this.emoteCamReturnActive = false;
      }
    } else {
      this.emoteCamReturnActive = false;
      const lookDist = useFp ? 120 : 28;
      _camTarget.set(
        this.px + rightX * shoulderOffset + forwardX * lookDist,
        this.py + eyeH - Math.sin(this.ppitch) * lookDist,
        this.pz + rightZ * shoulderOffset + forwardZ * lookDist
      );

      _camGoal.set(
        this.px + rightX * shoulderOffset - forwardX * camDist * Math.cos(this.ppitch),
        this.py + eyeH + Math.sin(this.ppitch) * Math.max(0.2, camDist) * 0.82,
        this.pz + rightZ * shoulderOffset - forwardZ * camDist * Math.cos(this.ppitch)
      );

      // Keep camera above terrain
      const camTerrain = getTerrainHeight(_camGoal.x, _camGoal.z) + 0.45;
      if (_camGoal.y < camTerrain) _camGoal.y = camTerrain;

      const camLerp = 1 - Math.exp(-(useFp ? 36 : 18) * dt);
      this.camera.position.lerp(_camGoal, camLerp);
      this.camera.lookAt(_camTarget);
    }
  }

  private updateActiveFinisher(dt: number, now: number, timeSec: number) {
    const fin = this.activeFinisher;
    if (!fin) return;
    const target = this.bots.find((b) => b.id === fin.targetId);

    if (!fin.killDone && (!target || !target.alive || !target.knocked)) {
      this.activeFinisher = null;
      this.emitHud();
      return;
    }

    if (target && target.alive) {
      fin.targetX = target.x;
      fin.targetY = target.y;
      fin.targetZ = target.z;
    }

    const p = Math.min(1, (now - fin.startedAt) / fin.duration);

    // Keep active skill aura accurate during finisher
    if (now < this.skillActiveEnd && this.skillLoadout.active) {
      this.alokAuraMesh.visible = true;
      this.alokAuraMesh.position.set(this.px, this.py + 0.08, this.pz);
    } else {
      this.alokAuraMesh.visible = false;
    }

    // Smoothly turn attacker toward downed victim
    const dxToTarget = fin.targetX - this.px;
    const dzToTarget = fin.targetZ - this.pz;
    if (Math.hypot(dxToTarget, dzToTarget) > 0.01) {
      const desiredYaw = Math.atan2(-dxToTarget, -dzToTarget);
      let diff = desiredYaw - this.pyaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.pyaw += diff * (1 - Math.exp(-18 * dt));
    }

    // Smoothly step to ~1.12m stand-off point via collision & anti-cheat checks
    const dist = Math.hypot(this.px - fin.targetX, this.pz - fin.targetZ);
    const awayX = dist > 0.05 ? (this.px - fin.targetX) / dist : Math.sin(this.pyaw);
    const awayZ = dist > 0.05 ? (this.pz - fin.targetZ) / dist : Math.cos(this.pyaw);
    const goalX = fin.targetX + awayX * 1.12;
    const goalZ = fin.targetZ + awayZ * 1.12;
    const stepDx = goalX - this.px;
    const stepDz = goalZ - this.pz;
    const stepDist = Math.hypot(stepDx, stepDz);
    const maxStep = 9.0 * dt;
    const ratio = stepDist > 0.001 ? Math.min(1, maxStep / stepDist) : 0;
    const candX = THREE.MathUtils.clamp(this.px + stepDx * ratio, -MAP_HALF_SIZE + 2, MAP_HALF_SIZE - 2);
    const candZ = THREE.MathUtils.clamp(this.pz + stepDz * ratio, -MAP_HALF_SIZE + 2, MAP_HALF_SIZE - 2);
    const resolved = this.resolveCollisions(candX, candZ, this.py, 0.48);

    const groundY = Math.max(-1.6, getTerrainHeight(resolved.x, resolved.z));
    this.pvy -= 21 * dt;
    let finalY = this.py + this.pvy * dt;
    if (finalY <= groundY) {
      finalY = groundY;
      this.pvy = 0;
      this.onGround = true;
    }

    const validated = this.antiCheat.validateCombatMovement({
      x: resolved.x,
      y: finalY,
      z: resolved.z,
      groundY,
      pvy: this.pvy,
      onGround: this.onGround,
      maxAllowedSpeed: 13.5,
      dt,
      colliders: this.colliders,
      gloos: this.gloos,
      nowPerf: now,
    });
    this.px = validated.x;
    this.py = validated.y;
    this.pz = validated.z;

    if (target && target.alive) {
      target.yaw = Math.atan2(this.px - target.x, this.pz - target.z);
    }

    this.recoilKick = THREE.MathUtils.damp(this.recoilKick, 0, 12, dt);

    // Impact moment
    if (p >= FINISHER_IMPACT_P && !fin.impactDone) {
      fin.impactDone = true;
      this.recoilKick = 0.55;
      this.lastHitmarker = { headshot: true, time: now };
      soundEngine.playFinisherImpact();
      if (fin.useFirearm) {
        soundEngine.playGunshot(fin.weaponId, 0.85);
        _v1.set(
          this.px + Math.cos(this.pyaw) * 0.2,
          this.py + 0.96,
          this.pz - Math.sin(this.pyaw) * 0.2
        );
        _v2.set(fin.targetX, fin.targetY + 0.36, fin.targetZ);
        const activeSkin = this.getEquippedSkinDef(fin.weaponId);
        this.spawnTracer(_v1, _v2, activeSkin?.emissiveColor || activeSkin?.accentColor || '#fbbf24');
      }
      this.emitFloatingDamageAt(fin.targetX, fin.targetY + 0.72, fin.targetZ, 200, true);
      this.combatBanner = {
        type: 'finish',
        victimName: fin.targetName,
        headshot: false,
        time: now,
      };
      this.emitHud();
    }

    // Elimination moment
    if (p >= FINISHER_KILL_P && !fin.killDone) {
      fin.killDone = true;
      if (target && target.alive) {
        this.killBot(target, 'Tú', 'Remate', false, true, 'finish');
      }
      if (!this.activeFinisher) return;
    }

    // Animate attacker rig in 3rd-person
    const wepDef = WEAPONS[fin.weaponId];
    this.playerRig.root.visible = true;
    this.playerShadow.visible = true;
    this.playerRig.root.position.set(this.px, this.py, this.pz);
    this.playerRig.root.rotation.y = this.pyaw + Math.PI;
    this.playerRig.vestMesh.visible = this.vestLevel > 0;
    this.playerRig.helmetMesh.visible = this.helmetLevel > 0;
    this.playerShadow.position.set(this.px, groundY + 0.04, this.pz);
    animateCharacterRig(
      this.playerRig,
      timeSec,
      0,
      false,
      false,
      false,
      false,
      this.recoilKick,
      null,
      0,
      0,
      false,
      wepDef.category,
      fin.weaponId,
      'finisher_attacker',
      p
    );

    // Cinematic side/over-shoulder camera framing attacker & downed enemy
    const finFov = this.getAdaptiveFov(52);
    if (Math.abs(this.camera.fov - finFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, finFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
    const fx = -Math.sin(this.pyaw);
    const fz = -Math.cos(this.pyaw);
    const rx = Math.cos(this.pyaw);
    const rz = -Math.sin(this.pyaw);
    const midX = (this.px + fin.targetX) * 0.5;
    const midY = (this.py + fin.targetY) * 0.5 + 0.68;
    const midZ = (this.pz + fin.targetZ) * 0.5;
    const camDist = this.camera.aspect < 1 ? 3.55 : 2.95;
    const sideDist = (this.camera.aspect < 1 ? 1.55 : 1.38) + (p - 0.5) * 0.45;

    _camTarget.set(midX, midY, midZ);
    _camGoal.set(
      midX - fx * camDist + rx * sideDist,
      midY + 1.18 + this.recoilKick * 0.18,
      midZ - fz * camDist + rz * sideDist
    );
    const camTerrain = getTerrainHeight(_camGoal.x, _camGoal.z) + 0.45;
    if (_camGoal.y < camTerrain) _camGoal.y = camTerrain;
    this.camera.position.lerp(_camGoal, 1 - Math.exp(-12 * dt));
    this.camera.lookAt(_camTarget);

    if (p >= 1) {
      this.activeFinisher = null;
      this.emitHud();
    }
  }

  private getAdaptiveFov(baseFov: number): number {
    if (!this.camera || this.camera.aspect >= 1) return baseFov;
    // Widen vertical FOV on portrait/vertical Android viewports so horizontal view stays wide
    const scale = Math.max(0.66, Math.sqrt(this.camera.aspect));
    return Math.min(92, baseFov / scale);
  }

  private resolveCollisions(x: number, z: number, y: number, radius: number): { x: number; z: number } {
    let rx = x;
    let rz = z;
    const checkBox = (c: ColliderBox) => {
      if (y > c.maxY - 0.15) return;
      const closestX = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const closestZ = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = radius - dist;
        rx += (dx / dist) * overlap;
        rz += (dz / dist) * overlap;
      }
    };

    for (const c of this.colliders) checkBox(c);
    for (const g of this.gloos) checkBox(g.collider);
    for (const v of this.vendingMachines) checkBox(v.collider);
    return { x: rx, z: rz };
  }

  private updateBots(dt: number, now: number, timeSec: number) {
    for (const b of this.bots) {
      if (!b.alive) continue;

      if (b.state === 'riding_plane') {
        b.x = this.dropPlane.position.x;
        b.y = this.dropPlane.position.y;
        b.z = this.dropPlane.position.z;
        b.rig.root.visible = false;
        b.shadowMesh.visible = false;
        b.downedRingMesh.visible = false;
        continue;
      }

      if (b.state === 'skydiving') {
        if (this.mode === 'br_bermuda' && b.team === 'ally' && this.phase !== 'plane') {
          const formAng = (b.squadSlot - 1) * 2.1;
          const goalX = this.px + Math.cos(formAng) * 5.2;
          const goalZ = this.pz + Math.sin(formAng) * 5.2;
          b.glideVx = THREE.MathUtils.clamp((goalX - b.x) * 2.1, -18, 18);
          b.glideVz = THREE.MathUtils.clamp((goalZ - b.z) * 2.1, -18, 18);
        }
        b.x = THREE.MathUtils.clamp(b.x + b.glideVx * 1.45 * dt, -MAP_HALF_SIZE + 16, MAP_HALF_SIZE - 16);
        b.z = THREE.MathUtils.clamp(b.z + b.glideVz * 1.45 * dt, -MAP_HALF_SIZE + 16, MAP_HALF_SIZE - 16);
        b.y -= 17.5 * dt;
        const gy = getTerrainHeight(b.x, b.z);
        if (b.y <= gy + 28) {
          b.state = 'parachute';
        }
        b.rig.root.visible = true;
        b.shadowMesh.visible = true;
        b.rig.root.position.set(b.x, b.y, b.z);
        if (Math.hypot(b.glideVx, b.glideVz) > 0.2) {
          b.rig.root.rotation.y = Math.atan2(b.glideVx, b.glideVz);
        }
        b.shadowMesh.position.set(b.x, gy + 0.04, b.z);
        animateCharacterRig(b.rig, timeSec, 0, false, false, true, false, 0);
        continue;
      }

      if (b.state === 'parachute') {
        if (this.mode === 'br_bermuda' && b.team === 'ally' && this.phase !== 'plane') {
          const formAng = (b.squadSlot - 1) * 2.1;
          const goalX = this.px + Math.cos(formAng) * 5.2;
          const goalZ = this.pz + Math.sin(formAng) * 5.2;
          b.glideVx = THREE.MathUtils.clamp((goalX - b.x) * 2.0, -16, 16);
          b.glideVz = THREE.MathUtils.clamp((goalZ - b.z) * 2.0, -16, 16);
        }
        b.x = THREE.MathUtils.clamp(b.x + b.glideVx * dt, -MAP_HALF_SIZE + 16, MAP_HALF_SIZE - 16);
        b.z = THREE.MathUtils.clamp(b.z + b.glideVz * dt, -MAP_HALF_SIZE + 16, MAP_HALF_SIZE - 16);
        b.y -= 8.8 * dt;
        const gy = getTerrainHeight(b.x, b.z);
        if (b.y <= gy) {
          b.y = gy;
          b.state = 'roam';
        }
        b.rig.root.visible = true;
        b.shadowMesh.visible = true;
        b.rig.root.position.set(b.x, b.y, b.z);
        if (Math.hypot(b.glideVx, b.glideVz) > 0.2) {
          b.rig.root.rotation.y = Math.atan2(b.glideVx, b.glideVz);
        }
        b.shadowMesh.position.set(b.x, gy + 0.04, b.z);
        animateCharacterRig(b.rig, timeSec, 0, false, false, false, true, 0);
        continue;
      }

      if (b.knocked) {
        if (!b.beingFinished) {
          let crawlDx = 0;
          let crawlDz = 0;
          if (b.team === 'enemy' && this.phase === 'combat' && this.hp > 0) {
            const awayX = b.x - this.px;
            const awayZ = b.z - this.pz;
            const dAway = Math.hypot(awayX, awayZ);
            if (dAway > 0.25 && dAway < 28) {
              crawlDx = awayX / dAway;
              crawlDz = awayZ / dAway;
            }
          } else if (b.team === 'ally' && this.phase === 'combat' && this.hp > 0) {
            const toPx = this.px - b.x;
            const toPz = this.pz - b.z;
            const dP = Math.hypot(toPx, toPz);
            if (dP > 2.0 && dP < 48) {
              crawlDx = toPx / dP;
              crawlDz = toPz / dP;
            }
          }
          if (crawlDx === 0 && crawlDz === 0 && (this.mode === 'br_bermuda' || this.mode === 'clash_squad')) {
            const toZx = this.zoneCenter.x - b.x;
            const toZz = this.zoneCenter.z - b.z;
            const dZ = Math.hypot(toZx, toZz);
            if (dZ > 4) {
              crawlDx = toZx / dZ;
              crawlDz = toZz / dZ;
            }
          }
          if (crawlDx !== 0 || crawlDz !== 0) {
            b.yaw = Math.atan2(crawlDx, crawlDz);
            b.x += crawlDx * 0.95 * dt;
            b.z += crawlDz * 0.95 * dt;
          }
          const res = this.resolveCollisions(b.x, b.z, b.y, 0.45);
          b.x = THREE.MathUtils.clamp(res.x, -MAP_HALF_SIZE + 4, MAP_HALF_SIZE - 4);
          b.z = THREE.MathUtils.clamp(res.z, -MAP_HALF_SIZE + 4, MAP_HALF_SIZE - 4);
          b.y = Math.max(-1.5, getTerrainHeight(b.x, b.z));

          let bleedRate = this.mode === 'training' ? 11 : this.mode === 'clash_squad' ? 10 : 8;
          if (this.mode === 'br_bermuda' || this.mode === 'clash_squad') {
            if (Math.hypot(b.x - this.zoneCenter.x, b.z - this.zoneCenter.z) > this.zoneRadius) {
              bleedRate *= 2;
            }
          }
          b.bleedHp -= bleedRate * dt;
          if (b.bleedHp <= 0) {
            const creditPlayer = b.knockedByPlayer;
            this.killBot(
              b,
              creditPlayer ? 'Tú' : b.knockedBy ?? 'Zona Segura',
              b.knockedWeapon || 'Desangrado',
              false,
              creditPlayer,
              'kill'
            );
            continue;
          }
        } else {
          b.y = Math.max(-1.5, getTerrainHeight(b.x, b.z));
        }

        const ringPulse = 1 + Math.sin(timeSec * 4.5) * 0.06;
        b.downedRingMesh.visible = true;
        b.downedRingMesh.position.set(b.x, b.y + 0.05, b.z);
        b.downedRingMesh.scale.set(ringPulse, ringPulse, 1);
        (b.downedRingMesh.material as THREE.MeshBasicMaterial).opacity = b.beingFinished
          ? 0.95
          : 0.62 + Math.sin(timeSec * 4.5) * 0.22;

        b.rig.root.position.set(b.x, b.y, b.z);
        b.rig.root.rotation.y = b.yaw;
        b.shadowMesh.position.set(b.x, b.y + 0.04, b.z);

        const victimProg =
          b.beingFinished && this.activeFinisher?.targetId === b.id
            ? Math.min(1, (now - this.activeFinisher.startedAt) / this.activeFinisher.duration)
            : 0;
        animateCharacterRig(
          b.rig,
          timeSec,
          b.beingFinished ? 0 : 0.75,
          false,
          false,
          false,
          false,
          0,
          null,
          0,
          0,
          false,
          WEAPONS[b.weaponId]?.category,
          b.weaponId,
          b.beingFinished ? 'finisher_victim' : 'downed',
          victimProg
        );
        continue;
      }

      b.recoilKick = THREE.MathUtils.damp(b.recoilKick, 0, 14, dt);

      if (this.mode === 'clash_squad' && (this.clashPhase === 'buy' || this.roundResetAt > 0)) {
        b.y = Math.max(-1.5, getTerrainHeight(b.x, b.z));
        if (this.clashPhase === 'buy') {
          b.yaw = Math.atan2(this.clashArenaCenter.x - b.x, this.clashArenaCenter.z - b.z);
        }
        b.rig.root.position.set(b.x, b.y, b.z);
        b.rig.root.rotation.y = b.yaw;
        b.shadowMesh.position.set(b.x, b.y + 0.04, b.z);
        animateCharacterRig(
          b.rig,
          timeSec,
          0,
          false,
          false,
          false,
          false,
          0,
          null,
          0,
          0,
          false,
          WEAPONS[b.weaponId]?.category,
          b.weaponId
        );
        continue;
      }

      const isBrAlly = this.mode === 'br_bermuda' && b.team === 'ally';
      const distToPlayer = Math.hypot(this.px - b.x, this.pz - b.z);
      const allyCatchingUp = isBrAlly && this.phase === 'combat' && this.hp > 0 && distToPlayer > 44;

      // Find nearest opposing target (strongly preferring standing targets over downed ones)
      let targetPos: { x: number; y: number; z: number; isPlayer: boolean; bot?: BotEntity } | null = null;
      const maxDetectDist = this.mode === 'clash_squad' ? 88 : allyCatchingUp ? 22 : 58;
      let bestScore = maxDetectDist;
      let targetDist = maxDetectDist;

      if (b.team === 'enemy' && this.phase === 'combat' && this.hp > 0) {
        if (distToPlayer < bestScore) {
          bestScore = distToPlayer;
          targetDist = distToPlayer;
          targetPos = { x: this.px, y: this.py, z: this.pz, isPlayer: true };
        }
      }

      for (const other of this.bots) {
        if (!other.alive || other === b || other.squadId === b.squadId) continue;
        if (other.state === 'riding_plane' || other.state === 'skydiving') continue;
        if (this.mode === 'training') continue; // Training bots only target player lightly
        if (other.knocked && (other.beingFinished || now - other.knockedAt < KNOCK_GRACE_MS)) continue;
        const d = Math.hypot(other.x - b.x, other.z - b.z);
        const score = d + (other.knocked ? 40 : 0);
        if (d < maxDetectDist && score < bestScore) {
          bestScore = score;
          targetDist = d;
          targetPos = { x: other.x, y: other.y, z: other.z, isPlayer: false, bot: other };
        }
      }

      let moveSpeed = this.mode === 'training' ? 2.6 : 4.3;
      const engageRange = this.mode === 'clash_squad' ? 95 : 54;

      if (targetPos && targetDist < engageRange) {
        const dx = targetPos.x - b.x;
        const dz = targetPos.z - b.z;
        const safeDist = Math.max(0.001, targetDist);
        b.yaw = Math.atan2(dx, dz);

        // Strafe or close in
        if (targetDist > 22) {
          b.x += (dx / safeDist) * moveSpeed * dt;
          b.z += (dz / safeDist) * moveSpeed * dt;
        } else {
          // Strafe sideways
          const strafe = Math.sin(timeSec * 1.8 + b.x) > 0 ? 1 : -1;
          b.x += (-dz / safeDist) * strafe * moveSpeed * 0.55 * dt;
          b.z += (dx / safeDist) * strafe * moveSpeed * 0.55 * dt;
        }

        // Fire periodically with line-of-sight check
        const wep = WEAPONS[b.weaponId];
        const fireCooldown = this.mode === 'training' ? 1400 : Math.max(260, wep.fireRateMs * 2.8);
        if (now - b.lastShotTime > fireCooldown) {
          b.lastShotTime = now;
          b.lastFiringTime = now;
          b.recoilKick = 0.25;

          const aimHeight = targetPos.bot?.knocked ? 0.38 : 1.2;
          _v1.set(b.x, b.y + 1.4, b.z);
          _v2.set(targetPos.x, targetPos.y + aimHeight, targetPos.z);
          _dir.subVectors(_v2, _v1).normalize();
          _ray.set(_v1, _dir);
          _ray.far = targetDist;

          const glooObjs = this.gloos.map((g) => g.mesh);
          const blockedByWall = _ray.intersectObjects(this.wallMeshes, true).length > 0;
          const glooHit = _ray.intersectObjects(glooObjs, true);

          const tracerColor = b.team === 'ally' ? '#38bdf8' : '#f87171';
          if (glooHit.length > 0) {
            this.spawnTracer(_v1, glooHit[0].point, tracerColor);
            const hitGloo = this.gloos.find((g) => g.mesh.children.includes(glooHit[0].object as THREE.Mesh));
            if (hitGloo) this.damageGloo(hitGloo, wep.damage);
          } else if (!blockedByWall) {
            this.spawnTracer(_v1, _v2, tracerColor);
            const hitChance = this.mode === 'training' ? 0.18 : 0.36;
            if (Math.random() < hitChance) {
              const botDmg = this.mode === 'training' ? 5 : Math.round(wep.damage * 0.52);
              if (targetPos.isPlayer) {
                this.damagePlayer(botDmg, b.x, b.z, b.name, wep.name);
              } else if (targetPos.bot) {
                this.damageBotFromNpc(targetPos.bot, botDmg, b.name, wep.name);
              }
            }
          }
        }
      } else if (isBrAlly && this.phase === 'combat' && this.hp > 0) {
        // Stay in tactical formation alongside the player in BR Dúo / Escuadra
        const slotAngle = this.pyaw + (b.squadSlot - 2.5) * 1.05;
        const followX = THREE.MathUtils.clamp(
          this.px + Math.sin(slotAngle) * 4.8,
          -MAP_HALF_SIZE + 8,
          MAP_HALF_SIZE - 8
        );
        const followZ = THREE.MathUtils.clamp(
          this.pz + Math.cos(slotAngle) * 4.8,
          -MAP_HALF_SIZE + 8,
          MAP_HALF_SIZE - 8
        );
        const dx = followX - b.x;
        const dz = followZ - b.z;
        const d = Math.hypot(dx, dz);
        if (d > 2.4) {
          moveSpeed = d > 18 ? 7.6 : d > 8 ? 5.8 : 4.4;
          b.yaw = Math.atan2(dx, dz);
          b.x += (dx / d) * moveSpeed * dt;
          b.z += (dz / d) * moveSpeed * dt;
        } else {
          moveSpeed = 0;
        }
      } else {
        // Roam toward safe zone center
        if (now > b.nextDecisionTime) {
          b.nextDecisionTime = now + 2600 + Math.random() * 2400;
          const distToZone = Math.hypot(b.x - this.zoneCenter.x, b.z - this.zoneCenter.z);
          if (distToZone > this.zoneRadius * 0.78) {
            b.targetX = this.zoneCenter.x + (Math.random() - 0.5) * this.zoneRadius * 0.5;
            b.targetZ = this.zoneCenter.z + (Math.random() - 0.5) * this.zoneRadius * 0.5;
          } else {
            b.targetX = b.x + (Math.random() - 0.5) * 28;
            b.targetZ = b.z + (Math.random() - 0.5) * 28;
          }
        }
        const dx = b.targetX - b.x;
        const dz = b.targetZ - b.z;
        const d = Math.hypot(dx, dz);
        if (d > 1.2) {
          b.yaw = Math.atan2(dx, dz);
          b.x += (dx / d) * moveSpeed * dt;
          b.z += (dz / d) * moveSpeed * dt;
        } else {
          moveSpeed = 0;
        }
      }

      // Resolve collisions & ground
      const res = this.resolveCollisions(b.x, b.z, b.y, 0.45);
      b.x = THREE.MathUtils.clamp(res.x, -MAP_HALF_SIZE + 4, MAP_HALF_SIZE - 4);
      b.z = THREE.MathUtils.clamp(res.z, -MAP_HALF_SIZE + 4, MAP_HALF_SIZE - 4);
      b.y = Math.max(-1.5, getTerrainHeight(b.x, b.z));

      // Safe zone damage to bots
      if (this.mode === 'br_bermuda' || this.mode === 'clash_squad') {
        const dz = Math.hypot(b.x - this.zoneCenter.x, b.z - this.zoneCenter.z);
        if (dz > this.zoneRadius) {
          b.hp -= (this.mode === 'clash_squad' ? 9 : 5) * dt;
          if (b.hp <= 0) {
            if (this.shouldKnockBot(b)) {
              this.knockBot(b, 'Zona Segura', 'Tormenta', false, false);
            } else {
              this.killBot(b, 'Zona Segura', 'Tormenta', false, false);
            }
            continue;
          }
        }
      }

      b.rig.root.position.set(b.x, b.y, b.z);
      b.rig.root.rotation.y = b.yaw;
      b.shadowMesh.position.set(b.x, b.y + 0.04, b.z);
      animateCharacterRig(
        b.rig,
        timeSec,
        moveSpeed > 0.5 ? 0.75 : 0,
        false,
        Boolean(targetPos),
        false,
        false,
        b.recoilKick,
        null,
        0,
        0,
        moveSpeed > 3.8 && !targetPos,
        WEAPONS[b.weaponId]?.category,
        b.weaponId
      );
    }
  }

  private updateSafeZone(dt: number, now: number) {
    if (this.mode === 'training' || this.phase === 'lobby' || this.phase === 'plane') return;
    if (this.mode === 'clash_squad' && (this.clashPhase === 'buy' || this.roundResetAt > 0)) return;

    this.zoneTimerSec -= dt;
    if (!this.zoneShrinking) {
      if (this.zoneTimerSec <= 0) {
        this.zoneShrinking = true;
        this.zoneTimerSec = this.mode === 'clash_squad' ? 18 : 22;

        // Drop Airdrop on Phase 2 in BR
        if (this.mode === 'br_bermuda' && !this.airdropDropped) {
          this.airdropDropped = true;
          this.spawnAirdrop(this.nextZoneCenter.x + 12, this.nextZoneCenter.z - 10);
        }
      }
    } else {
      const shrinkSpeed = Math.max(0.5, (this.zoneRadius - this.nextZoneRadius) / Math.max(1, this.zoneTimerSec));
      this.zoneRadius = Math.max(this.nextZoneRadius, this.zoneRadius - shrinkSpeed * dt);
      this.zoneCenter.x = THREE.MathUtils.lerp(this.zoneCenter.x, this.nextZoneCenter.x, dt * 0.15);
      this.zoneCenter.z = THREE.MathUtils.lerp(this.zoneCenter.z, this.nextZoneCenter.z, dt * 0.15);
      this.updateZoneMesh();

      if (this.zoneTimerSec <= 0 || this.zoneRadius <= this.nextZoneRadius + 0.5) {
        this.zoneShrinking = false;
        this.zonePhase++;
        this.zoneTimerSec = 20;
        this.nextZoneRadius = Math.max(12, this.zoneRadius * 0.52);
        this.nextZoneCenter = {
          x: this.zoneCenter.x + (Math.random() - 0.5) * this.zoneRadius * 0.25,
          z: this.zoneCenter.z + (Math.random() - 0.5) * this.zoneRadius * 0.25,
        };
      }
    }

    // Outside safe zone damage to player
    const dist = Math.hypot(this.px - this.zoneCenter.x, this.pz - this.zoneCenter.z);
    if (this.phase === 'combat' && this.hp > 0 && dist > this.zoneRadius && now - this.lastZoneDamageTime > 1000) {
      this.lastZoneDamageTime = now;
      this.damagePlayer(4 + this.zonePhase * 3, this.zoneCenter.x, this.zoneCenter.z, 'Zona Segura', 'Tormenta');
    }
  }

  private spawnAirdrop(ax: number, az: number) {
    const group = new THREE.Group();
    const gy = getTerrainHeight(ax, az);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.8, 1.5, 1.8),
      new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.4, metalness: 0.5 })
    );
    crate.position.y = 0.75;
    const topBand = new THREE.Mesh(
      new THREE.BoxGeometry(1.86, 0.25, 1.86),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.3 })
    );
    topBand.position.y = 1.4;
    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, 34, 8),
      new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.35 })
    );
    beacon.position.y = 18;
    group.add(crate, topBand, beacon);
    group.position.set(ax, gy, az);
    this.scene.add(group);
    this.airdropMesh = group;

    const airdropGuns: WeaponId[] = ['awm', 'm82b', 'groza', 'svd', 'm249'];
    const airWepId = airdropGuns[Math.floor(Math.random() * airdropGuns.length)];
    const airWepDef = WEAPONS[airWepId];
    this.createLootDrop({
      id: `airdrop_${airWepId}_${Date.now()}`,
      type: 'weapon',
      weaponId: airWepId,
      amount: airWepDef.magSize,
      x: ax + 1.4,
      y: gy,
      z: az,
      label: `${airWepDef.name} (Airdrop)`,
    });
    this.createLootDrop({
      id: `airdrop_vest_${Date.now()}`,
      type: 'vest',
      level: 3,
      amount: 180,
      x: ax - 1.4,
      y: gy,
      z: az,
      label: 'Chaleco Nv.3',
    });
    const rareScopes: ScopeId[] = ['6x', 'thermal', 'night'];
    const airScopeId = rareScopes[Math.floor(Math.random() * rareScopes.length)];
    this.createLootDrop({
      id: `airdrop_scope_${Date.now()}`,
      type: 'scope',
      scopeId: airScopeId,
      amount: 1,
      x: ax,
      y: gy,
      z: az + 1.45,
      label: SCOPES[airScopeId].name,
    });
    this.spawnSmokeCloudAt(ax - 1.5, az - 1.2);
  }

  private updateZoneMesh() {
    this.zoneMesh.position.set(this.zoneCenter.x, 32, this.zoneCenter.z);
    this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
  }

  private emitHud() {
    const now = performance.now();
    const nearbyLoot = this.loots
      .map((l) => ({ item: l.item, d: Math.hypot(l.item.x - this.px, l.item.z - this.pz) }))
      .filter((entry) => entry.d < 3.6)
      .sort((a, b) => a.d - b.d)
      .slice(0, 5)
      .map((entry) => entry.item);

    const minimapActors: MinimapActor[] = [];
    for (const b of this.bots) {
      if (!b.alive || b.state === 'riding_plane') continue;
      if (b.team === 'ally') {
        minimapActors.push({ x: b.x, z: b.z, yaw: b.yaw, type: 'ally' });
      } else if (b.knocked) {
        if (b.knockedByPlayer || Math.hypot(b.x - this.px, b.z - this.pz) < 55) {
          minimapActors.push({ x: b.x, z: b.z, yaw: b.yaw, type: 'enemy_downed' });
        }
      } else if (now - b.lastFiringTime < 2200 || now < b.markedUntil) {
        minimapActors.push({ x: b.x, z: b.z, yaw: b.yaw, type: 'enemy_firing' });
      }
    }
    if (this.airdropMesh) {
      minimapActors.push({ x: this.airdropMesh.position.x, z: this.airdropMesh.position.z, yaw: 0, type: 'airdrop' });
    }
    if (this.mode === 'br_bermuda') {
      for (const v of this.vendingMachines) {
        minimapActors.push({ x: v.x, z: v.z, yaw: 0, type: 'vending' });
      }
    }

    const activeSlotObj = this.slots[this.activeSlot];
    const activeWepDef = activeSlotObj ? WEAPONS[activeSlotObj.weaponId] : WEAPONS.fists;
    const reloadProgress = this.isReloading
      ? Math.max(0, Math.min(1, 1 - (this.reloadEndTime - now) / activeWepDef.reloadTimeMs))
      : 0;
    const healProgress = this.isHealing
      ? Math.max(0, Math.min(1, 1 - (this.healEndTime - now) / 2600))
      : 0;

    const aliveTotal = this.bots.filter((b) => b.alive).length + (this.hp > 0 ? 1 : 0);
    const distToZone = Math.hypot(this.px - this.zoneCenter.x, this.pz - this.zoneCenter.z);

    let teamsAlive: number | undefined;
    let totalTeams: number | undefined;
    if (this.mode === 'br_bermuda') {
      totalTeams = BR_TEAM_SIZE_META[this.brTeamSize].totalTeams;
      const aliveSquadSet = new Set<string>();
      if (this.hp > 0) aliveSquadSet.add('player_squad');
      for (const b of this.bots) {
        if (b.alive) aliveSquadSet.add(b.squadId);
      }
      teamsAlive = aliveSquadSet.size;
    }

    const allyBotsSorted = this.bots
      .filter((b) => b.team === 'ally')
      .sort((a, b) => a.squadSlot - b.squadSlot);

    const squadMembers: SquadMemberHud[] | undefined =
      this.mode === 'br_bermuda' && this.brTeamSize !== 'solo'
        ? allyBotsSorted.map((b) => ({
            id: b.id,
            name: b.name,
            slotNumber: b.squadSlot,
            color: b.squadColor,
            hp: Math.max(0, Math.ceil(b.hp)),
            maxHp: b.maxHp,
            bleedRatio: Math.max(0, Math.min(1, b.bleedHp / b.maxBleedHp)),
            alive: b.alive,
            knocked: b.knocked,
            distance: Math.round(Math.hypot(b.x - this.px, b.z - this.pz)),
          }))
        : undefined;

    const spectateTeammates =
      this.mode === 'clash_squad' || (this.mode === 'br_bermuda' && this.brTeamSize !== 'solo')
        ? allyBotsSorted.map((b) => ({
            id: b.id,
            name: b.name,
            hp: Math.max(0, Math.ceil(b.hp)),
            maxHp: b.maxHp,
            alive: b.alive,
            knocked: b.knocked,
          }))
        : [];
    const activeSpectateTarget =
      this.canSpectateAllies()
        ? spectateTeammates.find((t) => t.id === this.spectatingBotId && t.alive) ??
          spectateTeammates.find((t) => t.alive && !t.knocked) ??
          spectateTeammates.find((t) => t.alive) ??
          null
        : null;

    const closestFinish = this.findClosestFinishTarget();
    const finishTarget: FinishTargetInfo | null = closestFinish
      ? {
          id: closestFinish.bot.id,
          name: closestFinish.bot.name,
          distance: closestFinish.dist,
          bleedRatio: Math.max(0, Math.min(1, closestFinish.bot.bleedHp / closestFinish.bot.maxBleedHp)),
        }
      : null;

    const finishing: ActiveFinisherInfo | null = this.activeFinisher
      ? {
          targetId: this.activeFinisher.targetId,
          targetName: this.activeFinisher.targetName,
          progress: Math.max(
            0,
            Math.min(1, (now - this.activeFinisher.startedAt) / this.activeFinisher.duration)
          ),
          canCancel: !this.activeFinisher.impactDone,
        }
      : null;

    const downedMarkers: DownedMarkerInfo[] = [];
    const allyMarkers: AllyMarkerInfo[] = [];
    const vendingMarkers: BrVendingMarkerInfo[] = [];
    const scopeTargets: ScopeTargetMarker[] = [];
    const activeAdsScope = this.getActiveAdsScope();
    const projectScopeTargets =
      this.phase === 'combat' && (activeAdsScope === 'thermal' || activeAdsScope === 'night');
    const canProject =
      (this.phase === 'combat' || this.phase === 'skydiving' || this.phase === 'parachute') &&
      Boolean(this.container && this.camera);
    if (canProject) {
      this.camera.updateMatrixWorld();
      const cw = this.container.clientWidth;
      const ch = this.container.clientHeight;
      for (const b of this.bots) {
        if (!b.alive || b.state === 'riding_plane') continue;
        const dist = Math.hypot(b.x - this.px, b.z - this.pz);
        if (projectScopeTargets && b.id !== this.spectatingBotId && dist <= 195 && dist >= 1.2) {
          const bh = b.knocked ? 0.72 : 1.78;
          _proj.set(b.x, b.y, b.z).project(this.camera);
          _projHead.set(b.x, b.y + bh, b.z).project(this.camera);
          if (
            _proj.z > -1 &&
            _proj.z < 1 &&
            _projHead.z > -1 &&
            _projHead.z < 1 &&
            Math.abs(_projHead.x) <= 1.08 &&
            Math.abs((_proj.y + _projHead.y) * 0.5) <= 1.08
          ) {
            const topY = ((-_projHead.y + 1) / 2) * ch;
            const bottomY = ((-_proj.y + 1) / 2) * ch;
            scopeTargets.push({
              id: b.id,
              screenX: ((_proj.x + _projHead.x) * 0.25 + 0.5) * cw,
              topY,
              bottomY: Math.max(topY + 10, bottomY),
              distance: dist,
              knocked: b.knocked,
              isEnemy: b.team === 'enemy',
            });
          }
        }
        if (b.knocked && this.phase === 'combat') {
          const maxD = b.team === 'ally' ? 95 : 42;
          if (dist > maxD) continue;
          _proj.set(b.x, b.y + 1.08, b.z);
          _proj.project(this.camera);
          if (_proj.z >= 1 || _proj.x < -1.05 || _proj.x > 1.05 || _proj.y < -1.05 || _proj.y > 1.05) {
            continue;
          }
          downedMarkers.push({
            id: b.id,
            name: b.name,
            team: b.team,
            screenX: ((_proj.x + 1) / 2) * cw,
            screenY: ((-_proj.y + 1) / 2) * ch,
            distance: dist,
            bleedRatio: Math.max(0, Math.min(1, b.bleedHp / b.maxBleedHp)),
            inRange:
              b.team === 'enemy' &&
              dist <= FINISH_RANGE &&
              Math.abs(b.y - this.py) <= FINISH_MAX_DY &&
              !b.beingFinished,
            beingFinished: b.beingFinished,
          });
        } else if (
          b.team === 'ally' &&
          !b.knocked &&
          this.mode === 'br_bermuda' &&
          b.id !== this.spectatingBotId &&
          dist <= 130
        ) {
          _proj.set(b.x, b.y + 2.08, b.z);
          _proj.project(this.camera);
          if (_proj.z >= 1 || _proj.x < -1.0 || _proj.x > 1.0 || _proj.y < -1.0 || _proj.y > 1.0) {
            continue;
          }
          allyMarkers.push({
            id: b.id,
            name: b.name,
            slotNumber: b.squadSlot,
            color: b.squadColor,
            screenX: ((_proj.x + 1) / 2) * cw,
            screenY: ((-_proj.y + 1) / 2) * ch,
            distance: Math.round(dist),
          });
        }
      }
      if (downedMarkers.length > 6) {
        downedMarkers.sort((a, b) => a.distance - b.distance);
        downedMarkers.length = 6;
      }
      if (scopeTargets.length > 14) {
        scopeTargets.sort((a, b) => a.distance - b.distance);
        scopeTargets.length = 14;
      }
      if (this.mode === 'br_bermuda' && this.vendingMachines.length > 0) {
        for (const v of this.vendingMachines) {
          const dist = Math.hypot(v.x - this.px, v.z - this.pz);
          if (dist > BR_VENDING_MARKER_RANGE) continue;
          _proj.set(v.x, v.y + 3.05, v.z);
          _proj.project(this.camera);
          if (_proj.z >= 1 || _proj.x < -0.98 || _proj.x > 0.98 || _proj.y < -0.98 || _proj.y > 0.98) {
            continue;
          }
          vendingMarkers.push({
            id: v.id,
            name: v.name,
            screenX: ((_proj.x + 1) / 2) * cw,
            screenY: ((-_proj.y + 1) / 2) * ch,
            distance: Math.round(dist),
            inRange: dist <= BR_VENDING_RANGE && Math.abs(v.y - this.py) <= 3.2,
          });
        }
        if (vendingMarkers.length > 3) {
          vendingMarkers.sort((a, b) => a.distance - b.distance);
          vendingMarkers.length = 3;
        }
      }
    }

    const nearbyVending = this.findNearbyVendingMachine();

    const isBrWaiting =
      this.mode === 'br_bermuda' && this.phase === 'plane' && this.brPlaneStage === 'waiting';
    let brDrop: BrDropHud | undefined;
    if (
      this.mode === 'br_bermuda' &&
      (this.phase === 'plane' ||
        (this.brPlaneWasActive && this.dropPlane.visible) ||
        now < this.brTaglineBannerUntil)
    ) {
      let ridingBots = 0;
      for (const b of this.bots) {
        if (b.alive && b.state === 'riding_plane') ridingBots++;
      }
      brDrop = {
        stage: this.brPlaneStage,
        waitSecLeft: Math.max(0, Math.ceil(this.brWaitLeftSec)),
        waitTotalSec: this.brWaitTotalSec,
        joinedCount: this.brJoinedCount,
        targetCount: this.brTargetPlayers,
        onBoardCount: isBrWaiting ? this.brJoinedCount : (this.phase === 'plane' ? 1 : 0) + ridingBots,
        taglineVisible: now < this.brTaglineBannerUntil,
        planePos: {
          x: this.dropPlane.position.x,
          z: this.dropPlane.position.z,
          headingRad: this.brPlaneHeadingRad,
        },
        flightStart:
          this.brPlaneStage === 'flying'
            ? { x: this.planeStart.x, z: this.planeStart.z }
            : undefined,
        flightEnd:
          this.brPlaneStage === 'flying'
            ? { x: this.planeEnd.x, z: this.planeEnd.z }
            : undefined,
      };
    }

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      hp: Math.ceil(this.hp),
      maxHp: this.maxHp,
      ep: Math.floor(this.ep),
      maxEp: this.maxEp,
      vestLevel: this.vestLevel,
      vestHp: Math.ceil(this.vestHp),
      helmetLevel: this.helmetLevel,
      aliveCount: isBrWaiting ? this.brJoinedCount : aliveTotal,
      totalCount:
        this.mode === 'br_bermuda'
          ? BR_TEAM_SIZE_META[this.brTeamSize].enemyCount + 1 + this.brAllies.length
          : this.mode === 'clash_squad'
            ? 8
            : 9,
      kills: this.kills,
      assists: this.assists,
      damageDealt: this.damageDealt,
      headshots: this.headshots,
      medkits: this.medkits,
      glooWalls: this.glooWalls,
      activeSlot: this.activeSlot,
      slots: [
        this.slots[0] ? { ...this.slots[0] } : null,
        this.slots[1] ? { ...this.slots[1] } : null,
        { ...this.slots[2] },
      ],
      isReloading: this.isReloading,
      reloadProgress,
      isHealing: this.isHealing,
      healProgress,
      isAds: this.isAds,
      isCrouching: this.isCrouching,
      isSprinting: this.sprintLocked,
      skillCooldownLeft: Math.max(0, (this.skillCooldownEnd - now) / 1000),
      skillActiveLeft: Math.max(0, (this.skillActiveEnd - now) / 1000),
      altitude: Math.max(0, Math.round(this.py - getTerrainHeight(this.px, this.pz))),
      speedKmh:
        this.phase === 'plane'
          ? this.brPlaneStage === 'waiting'
            ? 245
            : 285
          : Math.round(Math.abs(this.pvy) * 3.6),
      zonePhase: this.zonePhase,
      zoneTimerSec: Math.max(0, Math.ceil(this.zoneTimerSec)),
      zoneShrinking: this.zoneShrinking,
      outsideZone: distToZone > this.zoneRadius,
      zoneCenter: { ...this.zoneCenter },
      zoneRadius: this.zoneRadius,
      nextZoneCenter: { ...this.nextZoneCenter },
      nextZoneRadius: this.nextZoneRadius,
      playerPos: { x: this.px, z: this.pz, yaw: this.pyaw },
      nearbyLoot,
      killFeed: [...this.killFeed],
      minimapActors,
      hitDirectionDeg: now - this.hitDirectionTime < 1200 ? this.hitDirectionDeg : null,
      lastHitmarker: this.lastHitmarker && now - this.lastHitmarker.time < 220 ? this.lastHitmarker : null,
      placement: this.getCurrentPlacement(),
      survivalTimeSec: Math.round(this.elapsedMatchSec),
      squadScore:
        this.mode === 'clash_squad'
          ? {
              ...this.squadScore,
              allyName: 'Vengadores',
              enemyName: 'Villanos',
              roundWinner: this.roundResetAt > 0 ? this.roundWinner : null,
              roundReason: this.roundResetAt > 0 ? this.roundReason : null,
            }
          : undefined,
      clash:
        this.mode === 'clash_squad'
          ? {
              phase: this.roundResetAt > 0 ? 'round_end' : this.clashPhase,
              timerSec: Math.max(0, Math.ceil(this.clashPhaseTimerSec)),
              cash: this.clashCash,
              arenaName: this.clashArenaName,
              maxWins: CLASH_MAX_WINS,
              allyAlive:
                this.bots.filter((b) => b.alive && !b.knocked && b.team === 'ally').length +
                (this.hp > 0 ? 1 : 0),
              enemyAlive: this.bots.filter((b) => b.alive && !b.knocked && b.team === 'enemy').length,
              allyTotal: 4,
              enemyTotal: 4,
              fightBannerActive: now < this.clashFightBannerUntil && this.clashPhase === 'combat',
              lastReward:
                this.clashLastReward &&
                (this.roundResetAt > 0 || now - this.clashLastReward.time < 2800)
                  ? this.clashLastReward
                  : null,
            }
          : undefined,
      spectating:
        this.canSpectateAllies() && this.phase === 'combat'
          ? {
              active: true,
              targetId: activeSpectateTarget?.id ?? null,
              targetName: activeSpectateTarget?.name ?? null,
              teammates: spectateTeammates,
            }
          : undefined,
      canJumpFromPlane:
        this.phase === 'plane' && (this.mode !== 'br_bermuda' || this.brPlaneStage === 'flying'),
      autoOpenParachuteAlt: 26,
      firstPerson: this.firstPerson,
      isFiringVisual: this.isFiring || now < this.fireThirdPersonUntil,
      activeEmote: this.activeEmote ? this.activeEmote.id : null,
      liveRankGain: this.matchRankGain,
      rankEvent: this.lastRankEvent && now - this.lastRankEvent.time < 2200 ? this.lastRankEvent : null,
      antiCheatAlert: this.antiCheat.getActiveAlert(now),
      finishTarget,
      finishing,
      downedMarkers,
      combatBanner:
        this.combatBanner &&
        now - this.combatBanner.time < (this.combatBanner.type === 'evo_kill' ? 2700 : 1650)
          ? this.combatBanner
          : null,
      brTeamSize: this.mode === 'br_bermuda' ? this.brTeamSize : undefined,
      teamsAlive,
      totalTeams,
      squadMembers,
      allyMarkers,
      brVending:
        this.mode === 'br_bermuda'
          ? {
              coins: this.brCoins,
              reviveCost: BR_REVIVE_COST,
              nearby: nearbyVending
                ? {
                    id: nearbyVending.id,
                    name: nearbyVending.name,
                    distance: nearbyVending.distance,
                  }
                : null,
              markers: vendingMarkers,
              lastCoinEvent:
                this.brLastCoinEvent && now - this.brLastCoinEvent.time < 2200
                  ? this.brLastCoinEvent
                  : null,
              reviveBanner:
                this.brReviveBanner && now - this.brReviveBanner.time < 2900
                  ? this.brReviveBanner
                  : null,
              fallenAllies: allyBotsSorted
                .filter((b) => !b.alive || b.knocked)
                .map((b) => ({
                  id: b.id,
                  name: b.name,
                  slotNumber: b.squadSlot,
                  color: b.squadColor,
                  knocked: b.alive && b.knocked,
                })),
              hasActiveSkill: Boolean(this.skillLoadout.active),
            }
          : undefined,
      brDrop,
      activeScope: activeAdsScope,
      scopeBag: this.scopeBag.map((entry) => ({ ...entry })),
      scopeTargets: projectScopeTargets ? scopeTargets : undefined,
      scopeToast: this.scopeToast && now - this.scopeToast.time < 2200 ? this.scopeToast : null,
      isNightMode: this.isNightMode,
    });
  }

  // ===== INPUT & LIFECYCLE =====
  private onKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (this.phase === 'lobby') return;
    const kb = this.settings.keybinds || DEFAULT_KEYBINDS;
    if (e.code === kb.jump) this.jump();
    if (e.code === kb.crouch) this.toggleCrouch();
    if (e.code === kb.reload) this.reload();
    if (e.code === kb.gloo) this.deployGlooWall();
    if (e.code === kb.medkit || e.code === 'Digit4') this.useMedkit();
    if (e.code === kb.skill) this.activateSkill();
    if (e.code === kb.view3d) this.toggleFirstPerson();
    if (e.code === 'Digit1') this.switchSlot(0);
    if (e.code === 'Digit2') this.switchSlot(1);
    if (e.code === 'Digit3') this.switchSlot(2);
    if (e.code === kb.interact) {
      if (this.phase === 'plane') this.jumpFromPlane();
      else if (this.tryFinishNearbyEnemy()) {
        // Finisher started
      } else if (this.loots.length > 0 && !this.activeFinisher) {
        let closestIdx = -1;
        let closestDist = 3.6;
        for (let i = 0; i < this.loots.length; i++) {
          const d = Math.hypot(this.loots[i].item.x - this.px, this.loots[i].item.z - this.pz);
          if (d < closestDist) {
            closestDist = d;
            closestIdx = i;
          }
        }
        if (closestIdx !== -1) this.applyLootPickup(closestIdx);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private onWindowBlur = () => {
    this.keys = {};
    this.isFiring = false;
    this.moveAxis.x = 0;
    this.moveAxis.y = 0;
    this.sprintLocked = false;
  };

  public resize() {
    this.onResize();
  }

  private onResize = () => {
    if (!this.container || !this.renderer) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private bindInput() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
  }

  public dispose() {
    this.disposed = true;
    this.activeEmote = null;
    this.setCanvasFilter('');
    soundEngine.stopEmote();
    soundEngine.stopPlaneAmbience(true);
    this.cancelEntrance(true);
    if (this.glacialEntrance) {
      this.scene.remove(this.glacialEntrance.root);
      this.glacialEntrance.dispose();
      this.glacialEntrance = null;
    }
    if (this.clashBarrierGroup) {
      const disposedGeos = new Set<THREE.BufferGeometry>();
      const disposedMats = new Set<THREE.Material>();
      this.clashBarrierGroup.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
          disposedGeos.add(mesh.geometry);
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!disposedMats.has(mat)) {
              disposedMats.add(mat);
              mat.dispose();
            }
          }
        }
      });
      this.scene.remove(this.clashBarrierGroup);
      this.clashBarrierMats = [];
    }
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.clearEvoShowcase();
    this.clearDynamicEntities();
    this.clearLobbySquadRigs();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
