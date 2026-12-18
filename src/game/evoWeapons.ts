import * as THREE from 'three';
import { EmoteId, WeaponId } from './types';

export type EvoSkinId =
  | 'skin_awm_agujero_negro'
  | 'skin_mp40_cromatica'
  | 'skin_ak47_navidad_evo';

export interface EvoTierPerk {
  level: number;
  title: string;
  detail: string;
}

export interface EvoAttribute {
  label: string;
  delta: string;
  positive: boolean;
}

export interface EvoWeaponMeta {
  skinId: EvoSkinId;
  weaponId: WeaponId;
  name: string;
  shortName: string;
  categoryLabel: string;
  emoteId: EmoteId;
  emoteName: string;
  scopeName: string;
  killEffectName: string;
  tagline: string;
  accentHex: string;
  secondaryHex: string;
  showcaseScale: number;
  showcaseOffsetZ: number;
  showcaseOffsetY: number;
  muzzleLocal: [number, number, number];
  attributes: EvoAttribute[];
  tiers: EvoTierPerk[];
}

export const EVO_SKIN_IDS: readonly EvoSkinId[] = [
  'skin_awm_agujero_negro',
  'skin_mp40_cromatica',
  'skin_ak47_navidad_evo',
];

export const EVO_WEAPON_META: Record<EvoSkinId, EvoWeaponMeta> = {
  skin_awm_agujero_negro: {
    skinId: 'skin_awm_agujero_negro',
    weaponId: 'awm',
    name: 'AWM Agujero Negro',
    shortName: 'AWM Abismo',
    categoryLabel: 'Francotirador · Evolutiva',
    emoteId: 'abismo_cosmico_awm',
    emoteName: 'AWM Abismo Cósmico',
    scopeName: 'Mira Óptica del Abismo',
    killEffectName: 'Singularidad y Vórtice Cósmico',
    tagline: 'Rifle forjado en una singularidad con alas de obsidiana, rayo gravitacional y mira abisal.',
    accentHex: '#a855f7',
    secondaryHex: '#f8fafc',
    showcaseScale: 1.56,
    showcaseOffsetZ: -0.22,
    showcaseOffsetY: -0.04,
    muzzleLocal: [0, 0.068, 1.12],
    attributes: [
      { label: 'Daño', delta: '++', positive: true },
      { label: 'Penetración', delta: '+', positive: true },
      { label: 'Movilidad', delta: '-', positive: false },
    ],
    tiers: [
      { level: 1, title: 'Aspecto Base', detail: 'Chasis de obsidiana y núcleo de singularidad.' },
      { level: 2, title: 'Efecto de Impacto', detail: 'Onda gravitacional violeta al acertar al objetivo.' },
      { level: 3, title: 'Anuncio de Baja', detail: 'Marco abisal exclusivo en el historial y pantalla.' },
      { level: 4, title: 'Efecto de Disparo', detail: 'Cañón lanza de plata, aros de gravedad y rayo de vacío.' },
      { level: 5, title: 'Mira Única', detail: 'Óptica cósmica animada con anillos y ojos del abismo.' },
      { level: 6, title: 'Efecto de Eliminación', detail: 'Colapso de agujero negro con pilar estelar y esquirlas.' },
      { level: 7, title: 'Forma Final + Emote', detail: 'Alas dobles de obsidiana, restos en órbita y emote exclusivo.' },
    ],
  },
  skin_mp40_cromatica: {
    skinId: 'skin_mp40_cromatica',
    weaponId: 'mp40',
    name: 'MP40 Cromática',
    shortName: 'MP40 Prisma',
    categoryLabel: 'Subfusil · Evolutiva',
    emoteId: 'cromatico_mp40',
    emoteName: 'MP40 Cromático',
    scopeName: 'Mira Holográfica Prisma',
    killEffectName: 'Pilares Cromáticos y Destello',
    tagline: 'Subfusil iridiscente de cristal vivo con cambio de color continuo, alas flotantes y mira holo.',
    accentHex: '#22d3ee',
    secondaryHex: '#e879f9',
    showcaseScale: 2.08,
    showcaseOffsetZ: -0.09,
    showcaseOffsetY: -0.02,
    muzzleLocal: [0, 0.064, 0.56],
    attributes: [
      { label: 'Cadencia', delta: '++', positive: true },
      { label: 'Precisión', delta: '+', positive: true },
      { label: 'Veloc. recarga', delta: '-', positive: false },
    ],
    tiers: [
      { level: 1, title: 'Aspecto Base', detail: 'Armazón cromado iridiscente y reactor prismático.' },
      { level: 2, title: 'Efecto de Impacto', detail: 'Estallido de cristales cian y magenta al impactar.' },
      { level: 3, title: 'Anuncio de Baja', detail: 'Insignia cromática brillante al eliminar enemigos.' },
      { level: 4, title: 'Efecto de Disparo', detail: 'Freno doble de plasma, aro giratorio y ráfaga prisma.' },
      { level: 5, title: 'Mira Única', detail: 'Mira réflex holográfica reactiva en diamante cromático.' },
      { level: 6, title: 'Efecto de Eliminación', detail: 'Holograma pulverizado entre pilares cian y magenta.' },
      { level: 7, title: 'Forma Final + Emote', detail: 'Alas laterales flotantes, culata suspendida y emote exclusivo.' },
    ],
  },
  skin_ak47_navidad_evo: {
    skinId: 'skin_ak47_navidad_evo',
    weaponId: 'ak47',
    name: 'AK47 Escarcha Navideña',
    shortName: 'AK47 Navidad',
    categoryLabel: 'Rifle de Asalto · Evolutiva Navidad',
    emoteId: 'destello_ak47_navidad',
    emoteName: 'AK47 Destello Invernal',
    scopeName: 'Mira Estrella Polar',
    killEffectName: 'Avalancha de Nieve y Luces',
    tagline: 'Rifle navideño forjado en hielo y oro con nieve flotante, guirnalda de luces y estrella giratoria.',
    accentHex: '#38bdf8',
    secondaryHex: '#ef4444',
    showcaseScale: 1.72,
    showcaseOffsetZ: -0.14,
    showcaseOffsetY: -0.02,
    muzzleLocal: [0, 0.068, 0.72],
    attributes: [
      { label: 'Daño', delta: '++', positive: true },
      { label: 'Cadencia', delta: '+', positive: true },
      { label: 'Veloc. recarga', delta: '-', positive: false },
    ],
    tiers: [
      { level: 1, title: 'Aspecto Base', detail: 'Chasis rojo terciopelo y ribete de escarcha invernal.' },
      { level: 2, title: 'Efecto de Impacto', detail: 'Estallido de copos de nieve celestes al impactar.' },
      { level: 3, title: 'Anuncio de Baja', detail: 'Anuncio festivo con estrella dorada en pantalla.' },
      { level: 4, title: 'Efecto de Disparo', detail: 'Luces navideñas parpadeantes y ráfaga glacial.' },
      { level: 5, title: 'Mira Única', detail: 'Óptica polar animada con destellos de hielo.' },
      { level: 6, title: 'Efecto de Eliminación', detail: 'Árbol de luz invernal y tormenta de nieve al eliminar.' },
      { level: 7, title: 'Forma Final + Emote', detail: 'Alas de hielo doradas, copos en órbita y emote exclusivo.' },
    ],
  },
};

export function isEvoSkinId(skinId?: string | null): skinId is EvoSkinId {
  return (
    skinId === 'skin_awm_agujero_negro' ||
    skinId === 'skin_mp40_cromatica' ||
    skinId === 'skin_ak47_navidad_evo'
  );
}

export function getEvoLevelForSkin(
  skinId?: string | null,
  evoLevels?: Record<string, number> | null
): number {
  if (!skinId || !evoLevels) return 1;
  const raw = evoLevels[skinId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.min(7, Math.floor(raw)));
}

export function getEvoEmoteForSkin(skinId?: string | null): EmoteId | null {
  if (!isEvoSkinId(skinId)) return null;
  return EVO_WEAPON_META[skinId].emoteId;
}

export function getEvoSkinForEmote(emoteId: EmoteId): EvoSkinId | null {
  if (emoteId === 'abismo_cosmico_awm') return 'skin_awm_agujero_negro';
  if (emoteId === 'cromatico_mp40') return 'skin_mp40_cromatica';
  if (emoteId === 'destello_ak47_navidad') return 'skin_ak47_navidad_evo';
  return null;
}

export function hasUnlockedEmote(
  emoteId: EmoteId,
  ownedEmoteIds: readonly EmoteId[] = [],
  ownedWeaponSkinIds: readonly string[] = [],
  evoLevels?: Record<string, number> | null
): boolean {
  if (ownedEmoteIds.includes(emoteId)) return true;
  const linkedSkin = getEvoSkinForEmote(emoteId);
  if (!linkedSkin) return false;
  if (!ownedWeaponSkinIds.includes(linkedSkin)) return false;
  // Evo weapon emotes unlock progressively at Level 7!
  return getEvoLevelForSkin(linkedSkin, evoLevels) >= 7;
}

// ===== SHARED PROCEDURAL CANVAS TEXTURES (cached once, never disposed) =====

let cachedRadialGlowTex: THREE.CanvasTexture | null = null;
const cachedRuneRingTex: Partial<Record<'void' | 'prism', THREE.CanvasTexture>> = {};

export function getRadialGlowTexture(): THREE.CanvasTexture {
  if (cachedRadialGlowTex) return cachedRadialGlowTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.28, 'rgba(255,255,255,0.72)');
    g.addColorStop(0.62, 'rgba(255,255,255,0.2)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedRadialGlowTex = tex;
  return tex;
}

export function getRuneRingTexture(variant: 'void' | 'prism'): THREE.CanvasTexture {
  const existing = cachedRuneRingTex[variant];
  if (existing) return existing;
  const size = 256;
  const half = size / 2;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    ctx.translate(half, half);

    const primary = variant === 'void' ? '#f3e8ff' : '#e0f2fe';
    const secondary = variant === 'void' ? '#c084fc' : '#f0abfc';
    const accent = variant === 'void' ? '#a855f7' : '#22d3ee';

    // Outer dashed rune arcs
    ctx.lineCap = 'butt';
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI * 2 + 0.08;
      const a1 = a0 + (Math.PI * 2) / 6 - 0.24;
      ctx.strokeStyle = i % 2 === 0 ? primary : secondary;
      ctx.lineWidth = i % 2 === 0 ? 5 : 3;
      ctx.beginPath();
      ctx.arc(0, 0, 108, a0, a1);
      ctx.stroke();
    }

    // Crisp middle ring
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, 94, 0, Math.PI * 2);
    ctx.stroke();

    // Inner broken ring
    for (let i = 0; i < 4; i++) {
      const a0 = (i / 4) * Math.PI * 2 + 0.22;
      ctx.strokeStyle = primary;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 74, a0, a0 + Math.PI * 0.34);
      ctx.stroke();
    }

    // Angular tactical glyph chevrons around perimeter
    const count = variant === 'void' ? 12 : 8;
    for (let i = 0; i < count; i++) {
      ctx.save();
      ctx.rotate((i / count) * Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? primary : secondary;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      if (variant === 'void') {
        ctx.moveTo(0, -120);
        ctx.lineTo(5, -100);
        ctx.lineTo(0, -104);
        ctx.lineTo(-5, -100);
      } else {
        ctx.moveTo(0, -118);
        ctx.lineTo(7, -103);
        ctx.lineTo(0, -88);
        ctx.lineTo(-7, -103);
      }
      ctx.closePath();
      ctx.fill();

      // Radial tick mark
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -86);
      ctx.lineTo(0, -78);
      ctx.stroke();
      ctx.restore();
    }

    // Soft ring glow wash
    ctx.globalAlpha = 0.32;
    const g = ctx.createRadialGradient(0, 0, 56, 0, 0, 122);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.55, accent);
    g.addColorStop(0.85, secondary);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 122, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  tex.needsUpdate = true;
  cachedRuneRingTex[variant] = tex;
  return tex;
}

// ===== GEOMETRY & DISPOSAL HELPERS =====

/**
 * Extrudes a 2D (forwardZ, upY) side profile across weapon width X, centered on X = 0.
 * Under right-handed rotateY(-PI/2): (x, y, z) -> (-z, y, +x).
 */
function extrudeSideProfile(
  points: ReadonlyArray<[number, number]>,
  depth: number,
  bevelSize = 0.004,
  bevelThickness = 0.004
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    shape.lineTo(points[i][0], points[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0,
    bevelSegments: 2,
    steps: 1,
    bevelSize,
    bevelThickness,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function markNoShadow(obj: THREE.Object3D) {
  obj.userData.noShadow = true;
  obj.castShadow = false;
  obj.receiveShadow = false;
  obj.traverse((child) => {
    child.userData.noShadow = true;
    child.castShadow = false;
    child.receiveShadow = false;
  });
}

export function disposeEvoObject3D(root: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !mesh.geometry.userData?.shared && !geos.has(mesh.geometry)) {
      geos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const mat of list) {
        if (mat && !mat.userData?.shared && !mats.has(mat)) {
          mats.add(mat);
          mat.dispose();
        }
      }
    }
  });
}

// ===== ANIMATION RIG INTERFACE & ZERO-GC UPDATER =====

interface EvoSpinner {
  obj: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
  phase: number;
  scalePulse?: number;
}

interface EvoWingPair {
  left: THREE.Object3D;
  right: THREE.Object3D;
  baseX: number;
  baseRotZ: number;
  baseRotY: number;
  breathAmp: number;
  flareAmp: number;
  phase: number;
}

interface EvoFloatingPart {
  obj: THREE.Object3D;
  baseY: number;
  baseZ: number;
  ampY: number;
  ampZ: number;
  speed: number;
  phase: number;
  reloadSepZ: number;
}

interface EvoOrbiter {
  obj: THREE.Object3D;
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  ry: number;
  rz: number;
  speed: number;
  phase: number;
}

interface EvoPulseMat {
  mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | THREE.MeshPhysicalMaterial;
  baseIntensity: number;
  amp: number;
  speed: number;
  phase: number;
  isOpacity: boolean;
}

interface EvoHueMat {
  mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | THREE.MeshPhysicalMaterial;
  hueOffset: number;
  sat: number;
  light: number;
  emissiveSat?: number;
  emissiveLight?: number;
}

interface EvoWeaponAnimRig {
  kind: 'mp40_chromatic' | 'awm_blackhole' | 'pedestal';
  spinners: EvoSpinner[];
  muzzleRings: THREE.Object3D[];
  wingPairs: EvoWingPair[];
  floatingParts: EvoFloatingPart[];
  orbiters: EvoOrbiter[];
  pulseMats: EvoPulseMat[];
  hueMats: EvoHueMat[];
  magGroup: THREE.Object3D | null;
  magBaseY: number;
  magBaseRotX: number;
}

export interface EvoAnimOptions {
  recoilKick?: number;
  reloadProgress?: number;
  isFiring?: boolean;
  isAiming?: boolean;
  isLobby?: boolean;
}

// Module-scope zero-GC scratch objects
const _tmpColor = new THREE.Color();
const _tmpUp = new THREE.Vector3(0, 1, 0);
const _tmpDir = new THREE.Vector3();
const _tmpMid = new THREE.Vector3();

function applyEvoRigAnimation(rig: EvoWeaponAnimRig, timeSec: number, opts: EvoAnimOptions) {
  const recoil = Math.max(0, Math.min(1, opts.recoilKick ?? 0));
  const reload = Math.max(0, Math.min(1, opts.reloadProgress ?? 0));
  const firing = opts.isFiring ? 1 : 0;
  const lobbyBoost = opts.isLobby ? 1.15 : 1.0;
  const energy = Math.min(1.6, recoil * 1.45 + firing * 0.55);

  // Smooth chromatic hue shift
  if (rig.hueMats.length > 0) {
    const baseHue = (timeSec * 0.135 + 0.52) % 1;
    for (let i = 0; i < rig.hueMats.length; i++) {
      const h = rig.hueMats[i];
      const hue = (baseHue + h.hueOffset) % 1;
      _tmpColor.setHSL(hue, h.sat, h.light);
      h.mat.color.copy(_tmpColor);
      if ('emissive' in h.mat && h.mat.emissive && h.emissiveSat !== undefined && h.emissiveLight !== undefined) {
        _tmpColor.setHSL(hue, h.emissiveSat, h.emissiveLight);
        h.mat.emissive.copy(_tmpColor);
      }
    }
  }

  // Spinning singularity rings, prism cores, holo reticles & pedestal glyphs
  const recoilTwist = recoil * 1.45 + firing * 0.4;
  for (let i = 0; i < rig.spinners.length; i++) {
    const s = rig.spinners[i];
    const dir = s.speed >= 0 ? 1 : -1;
    const angle = timeSec * s.speed + recoilTwist * dir + s.phase;
    if (s.axis === 'x') s.obj.rotation.x = angle;
    else if (s.axis === 'y') s.obj.rotation.y = angle;
    else s.obj.rotation.z = angle;
    if (s.scalePulse) {
      const sc = 1 + Math.sin(timeSec * 4.2 + s.phase) * s.scalePulse + recoil * 0.18;
      s.obj.scale.setScalar(sc);
    }
  }

  // Muzzle halo rings flare & snap on shot
  for (let i = 0; i < rig.muzzleRings.length; i++) {
    const r = rig.muzzleRings[i];
    const dir = i % 2 === 0 ? 1 : -1;
    r.rotation.z = timeSec * 2.8 * dir + (recoil * 3.4 + firing * 0.8) * dir + i * 1.1;
    const sc = 1 + Math.sin(timeSec * 5.2 + i) * 0.05 + recoil * 0.42 + firing * 0.14;
    r.scale.setScalar(sc);
  }

  // Breathing & flaring twin sculpted wings
  const reloadFlare = reload > 0.05 && reload < 0.95 ? Math.sin(reload * Math.PI) * 0.32 : 0;
  for (let i = 0; i < rig.wingPairs.length; i++) {
    const w = rig.wingPairs[i];
    const breath = Math.sin(timeSec * 2.4 + w.phase) * w.breathAmp * lobbyBoost;
    const flare = (energy * 0.62 + reloadFlare) * w.flareAmp;
    const total = breath + flare;
    const offsetX = w.baseX + total * 0.032;
    w.left.position.x = -offsetX;
    w.right.position.x = offsetX;
    w.left.rotation.z = w.baseRotZ + total;
    w.right.rotation.z = -(w.baseRotZ + total);
    w.left.rotation.y = w.baseRotY + total * 0.42;
    w.right.rotation.y = -(w.baseRotY + total * 0.42);
  }

  // Floating detached stock, tail spikes & hovering crystal cores
  const reloadSep = reload > 0.04 && reload < 0.96 ? Math.sin(reload * Math.PI) : 0;
  for (let i = 0; i < rig.floatingParts.length; i++) {
    const f = rig.floatingParts[i];
    f.obj.position.y = f.baseY + Math.sin(timeSec * f.speed + f.phase) * f.ampY * lobbyBoost;
    f.obj.position.z =
      f.baseZ +
      Math.cos(timeSec * f.speed * 0.8 + f.phase) * f.ampZ * lobbyBoost +
      f.reloadSepZ * reloadSep -
      recoil * 0.022;
  }

  // Orbiting debris / prismatic crystal shards
  for (let i = 0; i < rig.orbiters.length; i++) {
    const o = rig.orbiters[i];
    const a = timeSec * o.speed + o.phase;
    o.obj.position.set(
      o.cx + Math.cos(a) * o.rx,
      o.cy + Math.sin(a * 1.15) * o.ry,
      o.cz + Math.sin(a) * o.rz
    );
    o.obj.rotation.x = a * 1.7;
    o.obj.rotation.y = a * 2.1;
  }

  // Magazine tactical drop during reload
  if (rig.magGroup) {
    if (reload > 0.08 && reload < 0.92) {
      const drop = Math.sin(((reload - 0.08) / 0.84) * Math.PI);
      rig.magGroup.position.y = rig.magBaseY - drop * 0.14;
      rig.magGroup.rotation.x = rig.magBaseRotX + drop * 0.35;
    } else {
      rig.magGroup.position.y = rig.magBaseY;
      rig.magGroup.rotation.x = rig.magBaseRotX;
    }
  }

  // Emissive & opacity pulse
  for (let i = 0; i < rig.pulseMats.length; i++) {
    const p = rig.pulseMats[i];
    const val = p.baseIntensity + Math.sin(timeSec * p.speed + p.phase) * p.amp + energy * p.amp * 2.2;
    if (p.isOpacity) {
      p.mat.opacity = Math.max(0.08, Math.min(1, val));
    } else if ('emissiveIntensity' in p.mat) {
      p.mat.emissiveIntensity = Math.max(0.1, val);
    }
  }
}

export function animateEvoWeaponMesh(
  root: THREE.Object3D | null | undefined,
  timeSec: number,
  opts: EvoAnimOptions = {}
) {
  if (!root || !root.visible) return;
  const direct = root.userData?.evoRig as EvoWeaponAnimRig | undefined;
  if (direct) {
    applyEvoRigAnimation(direct, timeSec, opts);
    return;
  }
  const children = root.children;
  for (let i = 0; i < children.length; i++) {
    const child = children[i];
    const rig = child.userData?.evoRig as EvoWeaponAnimRig | undefined;
    if (rig) {
      applyEvoRigAnimation(rig, timeSec, opts);
    }
  }
}

// ===== 1. MP40 CROMÁTICA (EVO LV. 1..7) =====

export function buildChromaticMp40EvoMesh(
  darkSteelMat: THREE.Material,
  level = 7
): THREE.Group {
  const lv = Math.max(1, Math.min(7, Math.round(level)));
  const group = new THREE.Group();

  const chromeMat = new THREE.MeshPhysicalMaterial({
    color: '#eef2f7',
    metalness: 0.96,
    roughness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    iridescence: 0.85,
    iridescenceIOR: 1.45,
    iridescenceThicknessRange: [180, 520],
  });
  const obsidianTrimMat = new THREE.MeshPhysicalMaterial({
    color: '#111624',
    metalness: 0.88,
    roughness: 0.24,
    clearcoat: 0.55,
  });
  const bronzeMat = new THREE.MeshPhysicalMaterial({
    color: '#ca8a04',
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.65,
  });
  const prismArmorMat = new THREE.MeshPhysicalMaterial({
    color: '#22d3ee',
    metalness: 0.82,
    roughness: 0.14,
    clearcoat: 1.0,
    iridescence: 1.0,
    emissive: '#06b6d4',
    emissiveIntensity: lv >= 2 ? 0.65 : 0.3,
  });
  const prismCoreMat = new THREE.MeshStandardMaterial({
    color: '#f0abfc',
    metalness: 0.32,
    roughness: 0.1,
    emissive: '#c026d3',
    emissiveIntensity: lv >= 2 ? 1.45 : 0.75,
  });
  const prismAuraMat = new THREE.MeshBasicMaterial({
    color: '#67e8f9',
    transparent: true,
    opacity: lv >= 4 ? 0.72 : 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const whiteFlareMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const runeMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture('prism'),
    color: '#7dd3fc',
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const rig: EvoWeaponAnimRig = {
    kind: 'mp40_chromatic',
    spinners: [],
    muzzleRings: [],
    wingPairs: [],
    floatingParts: [],
    orbiters: [],
    pulseMats: [
      { mat: prismCoreMat, baseIntensity: lv >= 2 ? 1.4 : 0.75, amp: 0.42, speed: 4.5, phase: 0, isOpacity: false },
      { mat: prismArmorMat, baseIntensity: lv >= 2 ? 0.62 : 0.28, amp: 0.22, speed: 3.1, phase: 1.2, isOpacity: false },
      { mat: prismAuraMat, baseIntensity: lv >= 4 ? 0.66 : 0.38, amp: 0.18, speed: 5.0, phase: 0.5, isOpacity: true },
    ],
    hueMats: [
      { mat: prismArmorMat, hueOffset: 0.0, sat: 0.84, light: 0.54, emissiveSat: 0.92, emissiveLight: 0.42 },
      { mat: prismCoreMat, hueOffset: 0.34, sat: 0.94, light: 0.72, emissiveSat: 0.96, emissiveLight: 0.56 },
      { mat: prismAuraMat, hueOffset: 0.12, sat: 0.95, light: 0.68 },
      { mat: runeMat, hueOffset: 0.56, sat: 0.9, light: 0.74 },
    ],
    magGroup: null,
    magBaseY: -0.105,
    magBaseRotX: 0.09,
  };

  // Sculpted angular main receiver
  const receiverGeo = extrudeSideProfile(
    [
      [-0.095, 0.018],
      [0.33, 0.022],
      [0.365, 0.056],
      [0.325, 0.105],
      [0.08, 0.112],
      [-0.085, 0.098],
      [-0.115, 0.06],
    ],
    0.058,
    0.005,
    0.005
  );
  const receiver = new THREE.Mesh(receiverGeo, chromeMat);
  group.add(receiver);

  // Inner dark metallic chassis recess
  const innerChassis = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.044, 0.34), obsidianTrimMat);
  innerChassis.position.set(0, 0.058, 0.12);
  group.add(innerChassis);

  // Glowing prismatic side plasma conduit strips
  const conduitGeo = new THREE.BoxGeometry(0.072, 0.014, 0.29);
  const conduit = new THREE.Mesh(conduitGeo, prismCoreMat);
  conduit.position.set(0, 0.062, 0.13);
  markNoShadow(conduit);
  group.add(conduit);

  // Spinning prismatic reactor diamond core inside mid-receiver window
  const corePivot = new THREE.Group();
  corePivot.position.set(0, 0.062, 0.13);
  const prismGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.044, 0), prismCoreMat);
  prismGem.scale.set(1.05, 0.85, 1.3);
  const coreHalo = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.006, 8, 22), prismAuraMat);
  coreHalo.rotation.y = Math.PI / 2;
  markNoShadow(prismGem);
  markNoShadow(coreHalo);
  corePivot.add(prismGem, coreHalo);
  group.add(corePivot);
  rig.spinners.push({ obj: prismGem, axis: 'x', speed: 2.6, phase: 0, scalePulse: 0.08 });
  rig.spinners.push({ obj: coreHalo, axis: 'x', speed: -3.2, phase: 0.8 });

  // Swept beveled chrome cobra-hood top shroud + dorsal blade crest
  const topShroudGeo = extrudeSideProfile(
    [
      [-0.08, 0.098],
      [0.37, 0.096],
      [0.33, 0.122],
      [0.14, 0.128],
      [-0.03, 0.148],
      [-0.125, 0.172],
      [-0.06, 0.122],
    ],
    0.022,
    0.004,
    0.004
  );
  const topShroud = new THREE.Mesh(topShroudGeo, chromeMat);
  group.add(topShroud);

  // Dorsal crystalline fin spine (bright core blade behind optic)
  const dorsalFinGeo = extrudeSideProfile(
    [
      [-0.04, 0.132],
      [0.05, 0.124],
      [-0.055, 0.188],
      [-0.145, 0.198],
      [-0.095, 0.148],
    ],
    0.01,
    0.002,
    0.002
  );
  const dorsalFin = new THREE.Mesh(dorsalFinGeo, prismCoreMat);
  markNoShadow(dorsalFin);
  group.add(dorsalFin);

  // Sleek side cheek armor plates (Lv. 3+)
  if (lv >= 3) {
    const cheekGeo = extrudeSideProfile(
      [
        [0.01, 0.042],
        [0.29, 0.048],
        [0.33, 0.072],
        [0.24, 0.092],
        [0.05, 0.088],
        [-0.03, 0.066],
      ],
      0.012,
      0.003,
      0.003
    );
    const cheekL = new THREE.Mesh(cheekGeo, prismArmorMat);
    cheekL.position.x = -0.041;
    const cheekR = new THREE.Mesh(cheekGeo, prismArmorMat);
    cheekR.position.x = 0.041;
    group.add(cheekL, cheekR);
  }

  // Custom 3D Chromatic Holo-Sight on top rail
  const sightGroup = new THREE.Group();
  sightGroup.position.set(0, 0.126, 0.155);
  const sightBase = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.014, 0.095), obsidianTrimMat);
  const prongGeo = extrudeSideProfile(
    [
      [-0.042, 0],
      [0.046, 0],
      [0.028, 0.052],
      [-0.018, 0.06],
      [-0.048, 0.032],
    ],
    0.007,
    0.002,
    0.002
  );
  const prongL = new THREE.Mesh(prongGeo, chromeMat);
  prongL.position.x = -0.022;
  const prongR = new THREE.Mesh(prongGeo, chromeMat);
  prongR.position.x = 0.022;
  const lensGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.038, 0.042),
    new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  lensGlass.position.set(0, 0.032, 0.008);
  markNoShadow(lensGlass);
  sightGroup.add(sightBase, prongL, prongR, lensGlass);

  if (lv >= 5) {
    const holoDiamond = new THREE.Mesh(new THREE.RingGeometry(0.012, 0.016, 4), whiteFlareMat);
    holoDiamond.position.set(0, 0.034, 0.012);
    markNoShadow(holoDiamond);
    sightGroup.add(holoDiamond);
    rig.spinners.push({ obj: holoDiamond, axis: 'z', speed: 2.2, phase: 0.4, scalePulse: 0.12 });
  }
  group.add(sightGroup);

  // Extended crystalline magazine (drops on reload)
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.105, 0.185);
  magGroup.rotation.x = 0.09;
  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.245, 0.056), obsidianTrimMat);
  const magGlowCore = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.195, 0.022), prismCoreMat);
  markNoShadow(magGlowCore);
  magGroup.add(magBody, magGlowCore);
  for (let i = 0; i < 4; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.062), prismArmorMat);
    rib.position.y = -0.075 + i * 0.05;
    rib.rotation.x = -0.18;
    magGroup.add(rib);
  }
  const magFang = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.058, 4), bronzeMat);
  magFang.rotation.x = Math.PI + 0.25;
  magFang.rotation.y = Math.PI / 4;
  magFang.position.set(0, -0.145, 0.008);
  magGroup.add(magFang);
  group.add(magGroup);
  rig.magGroup = magGroup;

  // Bronze foregrip collar, trigger guard & ergonomic pistol grip
  const bronzeFore = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.115, 0.044), bronzeMat);
  bronzeFore.rotation.x = 0.26;
  bronzeFore.position.set(0, -0.042, 0.135);
  const bronzeBand = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.032, 10), bronzeMat);
  bronzeBand.rotation.x = Math.PI / 2;
  bronzeBand.position.set(0, 0.064, 0.355);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.145, 0.058), darkSteelMat);
  grip.rotation.x = 0.28;
  grip.position.set(0, -0.055, -0.018);
  const gripCap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.064), bronzeMat);
  gripCap.rotation.x = 0.28;
  gripCap.position.set(0, -0.122, -0.038);
  const guard = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.005, 6, 12, Math.PI), chromeMat);
  guard.rotation.y = Math.PI / 2;
  guard.rotation.z = Math.PI;
  guard.position.set(0, -0.008, 0.038);
  group.add(bronzeFore, bronzeBand, grip, gripCap, guard);

  // Fluted plasma barrel + twin-blade prismatic compensator (Lv. 4+)
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.24, 10), obsidianTrimMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.064, 0.445);
  const barrelPlasma = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.21), prismCoreMat);
  barrelPlasma.position.set(0, 0.064, 0.43);
  markNoShadow(barrelPlasma);
  group.add(barrel, barrelPlasma);

  if (lv >= 4) {
    const jawGeo = extrudeSideProfile(
      [
        [0.37, 0.074],
        [0.54, 0.082],
        [0.59, 0.098],
        [0.51, 0.106],
        [0.39, 0.094],
      ],
      0.016,
      0.0025,
      0.0025
    );
    const upperJaw = new THREE.Mesh(jawGeo, chromeMat);
    const lowerJaw = new THREE.Mesh(jawGeo, prismArmorMat);
    lowerJaw.scale.y = -1;
    lowerJaw.position.y = 0.128;
    group.add(upperJaw, lowerJaw);

    // Spinning muzzle prismatic halo ring
    const muzzleRing = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.135), runeMat);
    muzzleRing.position.set(0, 0.064, 0.505);
    const muzzleTorus = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0055, 8, 20), prismAuraMat);
    muzzleRing.add(muzzleTorus);
    markNoShadow(muzzleRing);
    group.add(muzzleRing);
    rig.muzzleRings.push(muzzleRing);
  }

  // Floating twin predatory lateral side wings (Lv. 6+)
  if (lv >= 6) {
    const wingBladeGeo = extrudeSideProfile(
      [
        [-0.08, 0.03],
        [0.24, 0.015],
        [0.31, 0.048],
        [0.14, 0.072],
        [-0.14, 0.11],
        [-0.04, 0.062],
      ],
      0.008,
      0.002,
      0.002
    );
    const wingGlowGeo = extrudeSideProfile(
      [
        [-0.11, 0.05],
        [0.21, 0.032],
        [0.12, 0.06],
        [-0.19, 0.125],
      ],
      0.005,
      0,
      0
    );
    const wingL = new THREE.Group();
    const wingR = new THREE.Group();
    const bladeL = new THREE.Mesh(wingBladeGeo, chromeMat);
    const glowL = new THREE.Mesh(wingGlowGeo, prismAuraMat);
    glowL.position.x = -0.006;
    markNoShadow(glowL);
    wingL.add(bladeL, glowL);

    const bladeR = new THREE.Mesh(wingBladeGeo, chromeMat);
    const glowR = new THREE.Mesh(wingGlowGeo, prismAuraMat);
    glowR.position.x = 0.006;
    markNoShadow(glowR);
    wingR.add(bladeR, glowR);

    wingL.position.set(-0.068, 0.048, 0.04);
    wingR.position.set(0.068, 0.048, 0.04);
    group.add(wingL, wingR);
    rig.wingPairs.push({
      left: wingL,
      right: wingR,
      baseX: 0.068,
      baseRotZ: 0.24,
      baseRotY: -0.08,
      breathAmp: 0.09,
      flareAmp: 0.34,
      phase: 0,
    });
  }

  // Rear stock (compact at Lv.1-5, detached hovering crystalline crescent at Lv.6+)
  if (lv >= 6) {
    const stockGroup = new THREE.Group();
    stockGroup.position.set(0, 0.056, -0.22);
    const stockHub = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.078, 0.072), obsidianTrimMat);
    const upperFangGeo = extrudeSideProfile(
      [
        [-0.02, 0.02],
        [0.035, 0.032],
        [-0.065, 0.145],
        [-0.125, 0.128],
        [-0.042, 0.048],
      ],
      0.012,
      0.0025,
      0.0025
    );
    const lowerFangGeo = extrudeSideProfile(
      [
        [-0.02, -0.02],
        [0.035, -0.028],
        [-0.055, -0.145],
        [-0.115, -0.128],
        [-0.038, -0.048],
      ],
      0.012,
      0.0025,
      0.0025
    );
    const upperFang = new THREE.Mesh(upperFangGeo, chromeMat);
    const lowerFang = new THREE.Mesh(lowerFangGeo, prismArmorMat);
    const upperCrystal = new THREE.Mesh(upperFangGeo, prismCoreMat);
    upperCrystal.scale.set(0.6, 0.85, 0.85);
    upperCrystal.position.set(0, 0.008, -0.018);
    markNoShadow(upperCrystal);
    const gapCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.024, 0), whiteFlareMat);
    gapCrystal.position.set(0, 0.002, 0.068);
    markNoShadow(gapCrystal);
    stockGroup.add(stockHub, upperFang, lowerFang, upperCrystal, gapCrystal);
    group.add(stockGroup);
    rig.floatingParts.push({
      obj: stockGroup,
      baseY: 0.056,
      baseZ: -0.22,
      ampY: 0.014,
      ampZ: 0.009,
      speed: 2.8,
      phase: 0.4,
      reloadSepZ: -0.055,
    });
    rig.spinners.push({ obj: gapCrystal, axis: 'y', speed: 4.5, phase: 0, scalePulse: 0.16 });
  } else {
    const baseStock = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.072, 0.15), obsidianTrimMat);
    baseStock.position.set(0, 0.052, -0.17);
    group.add(baseStock);
  }

  // Orbiting prismatic crystal shards (Lv. 7)
  if (lv >= 7) {
    const shardGeo = new THREE.OctahedronGeometry(0.016, 0);
    for (let i = 0; i < 6; i++) {
      const shard = new THREE.Mesh(shardGeo, i % 2 === 0 ? prismCoreMat : prismAuraMat);
      shard.scale.set(0.65, 1.5, 0.65);
      markNoShadow(shard);
      group.add(shard);
      rig.orbiters.push({
        obj: shard,
        cx: 0,
        cy: 0.09,
        cz: i < 3 ? 0.14 : -0.16,
        rx: 0.115 + (i % 2) * 0.035,
        ry: 0.085 + (i % 3) * 0.022,
        rz: 0.14,
        speed: (i % 2 === 0 ? 1 : -1) * (1.8 + (i % 3) * 0.45),
        phase: (i / 6) * Math.PI * 2,
      });
    }
  }

  group.userData.evoRig = rig;
  group.userData.evoSkinId = 'skin_mp40_cromatica';
  animateEvoWeaponMesh(group, 0, { isLobby: true });
  return group;
}

// ===== 2. AWM AGUJERO NEGRO (EVO LV. 1..7) =====

export function buildBlackHoleAwmEvoMesh(level = 7): THREE.Group {
  const lv = Math.max(1, Math.min(7, Math.round(level)));
  const group = new THREE.Group();

  const obsidianMat = new THREE.MeshPhysicalMaterial({
    color: '#09090f',
    metalness: 0.94,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    emissive: '#3b0764',
    emissiveIntensity: lv >= 2 ? 0.28 : 0.14,
  });
  const silverMat = new THREE.MeshPhysicalMaterial({
    color: '#f8fafc',
    metalness: 0.98,
    roughness: 0.08,
    clearcoat: 1.0,
    emissive: '#e2e8f0',
    emissiveIntensity: 0.44,
  });
  const voidCoreMat = new THREE.MeshBasicMaterial({
    color: '#000000',
  });
  const violetPlasmaMat = new THREE.MeshStandardMaterial({
    color: '#d8b4fe',
    metalness: 0.28,
    roughness: 0.1,
    emissive: '#9333ea',
    emissiveIntensity: lv >= 2 ? 1.55 : 0.8,
  });
  const magentaArcMat = new THREE.MeshBasicMaterial({
    color: '#e879f9',
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const violetAuraMat = new THREE.MeshBasicMaterial({
    color: '#a855f7',
    transparent: true,
    opacity: 0.68,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const whitePhotonMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const voidRuneMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture('void'),
    color: '#c084fc',
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const glowSpriteMat = new THREE.MeshBasicMaterial({
    map: getRadialGlowTexture(),
    color: '#a855f7',
    transparent: true,
    opacity: lv >= 4 ? 0.58 : 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const rig: EvoWeaponAnimRig = {
    kind: 'awm_blackhole',
    spinners: [],
    muzzleRings: [],
    wingPairs: [],
    floatingParts: [],
    orbiters: [],
    pulseMats: [
      { mat: violetPlasmaMat, baseIntensity: lv >= 2 ? 1.55 : 0.8, amp: 0.45, speed: 4.0, phase: 0, isOpacity: false },
      { mat: violetAuraMat, baseIntensity: 0.66, amp: 0.18, speed: 3.4, phase: 1.0, isOpacity: true },
      { mat: glowSpriteMat, baseIntensity: lv >= 4 ? 0.55 : 0.3, amp: 0.18, speed: 4.6, phase: 0.4, isOpacity: true },
    ],
    hueMats: [],
    magGroup: null,
    magBaseY: -0.072,
    magBaseRotX: -0.22,
  };

  // Sculpted jagged obsidian sniper receiver
  const receiverGeo = extrudeSideProfile(
    [
      [-0.08, 0.02],
      [0.39, 0.024],
      [0.44, 0.064],
      [0.38, 0.106],
      [0.06, 0.112],
      [-0.06, 0.095],
      [-0.1, 0.052],
    ],
    0.056,
    0.005,
    0.005
  );
  const receiver = new THREE.Mesh(receiverGeo, obsidianMat);
  group.add(receiver);

  // Starlight-silver dorsal rail & inner plasma channel
  const topSilverRail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.014, 0.78), silverMat);
  topSilverRail.position.set(0, 0.106, 0.48);
  const plasmaChannel = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.52), violetPlasmaMat);
  plasmaChannel.position.set(0, 0.068, 0.42);
  markNoShadow(plasmaChannel);
  group.add(topSilverRail, plasmaChannel);

  // Sculpted side obsidian-silver fangs (Lv. 3+)
  if (lv >= 3) {
    const fangGeo = extrudeSideProfile(
      [
        [0.22, 0.036],
        [0.52, 0.048],
        [0.6, 0.072],
        [0.46, 0.088],
        [0.26, 0.078],
      ],
      0.01,
      0.002,
      0.002
    );
    const fangL = new THREE.Mesh(fangGeo, silverMat);
    fangL.position.x = -0.036;
    const fangR = new THREE.Mesh(fangGeo, silverMat);
    fangR.position.x = 0.036;
    group.add(fangL, fangR);
  }

  // ===== CENTERPIECE: BLACK HOLE SINGULARITY CORE =====
  const coreZ = 0.16;
  const coreY = 0.072;
  const coreGroup = new THREE.Group();
  coreGroup.position.set(0, coreY, coreZ);

  const blackHoleSphere = new THREE.Mesh(new THREE.SphereGeometry(0.068, 18, 16), voidCoreMat);
  markNoShadow(blackHoleSphere);
  coreGroup.add(blackHoleSphere);

  // Blazing white photon rings facing each side (+X / -X) for clear silhouette in side profile
  const photonRingSide = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.01, 10, 32), whitePhotonMat);
  photonRingSide.rotation.y = Math.PI / 2;
  markNoShadow(photonRingSide);
  coreGroup.add(photonRingSide);
  rig.spinners.push({ obj: photonRingSide, axis: 'x', speed: 2.2, phase: 0, scalePulse: 0.06 });

  // Soft radiant violet radial aura disc on both faces
  const auraPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), glowSpriteMat);
  auraPlane.rotation.y = Math.PI / 2;
  markNoShadow(auraPlane);
  coreGroup.add(auraPlane);

  // Spinning violet rune accretion disc (Lv. 2+)
  if (lv >= 2) {
    const runeDiscTilt = new THREE.Group();
    runeDiscTilt.rotation.set(0.28, Math.PI / 2 - 0.16, 0.12);
    const runeDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.29), voidRuneMat);
    markNoShadow(runeDisc);
    runeDiscTilt.add(runeDisc);
    coreGroup.add(runeDiscTilt);
    rig.spinners.push({ obj: runeDisc, axis: 'z', speed: -1.85, phase: 0.3 });
  }

  // Counter-rotating inner magenta plasma arc (Lv. 4+)
  if (lv >= 4) {
    const magArcTilt = new THREE.Group();
    magArcTilt.rotation.set(-0.42, Math.PI / 2 + 0.22, 0);
    const magArc = new THREE.Mesh(
      new THREE.TorusGeometry(0.112, 0.012, 8, 28, Math.PI * 1.45),
      magentaArcMat
    );
    markNoShadow(magArc);
    magArcTilt.add(magArc);
    coreGroup.add(magArcTilt);
    rig.spinners.push({ obj: magArc, axis: 'z', speed: 3.1, phase: 1.4 });
  }

  // Third dramatic tilted white outer photon orbit (Lv. 7)
  if (lv >= 7) {
    const crossTilt = new THREE.Group();
    crossTilt.rotation.set(Math.PI / 2 + 0.34, 0, 0.26);
    const crossRing = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.0085, 8, 32), whitePhotonMat);
    markNoShadow(crossRing);
    crossTilt.add(crossRing);
    coreGroup.add(crossTilt);
    rig.spinners.push({ obj: crossRing, axis: 'z', speed: -3.6, phase: 0.7 });
  }
  group.add(coreGroup);

  // ===== SWEPT-BACK DOUBLE-LAYERED ABYSSAL DORSAL WINGS =====
  const wingSpecs = [
    { minLv: 4, len: 0.34, y: 0.14, z: 0.02, rx: -0.58, baseX: 0.028, rotZ: 0.18, h: 0.044 },
    { minLv: 4, len: 0.31, y: 0.12, z: -0.06, rx: -0.44, baseX: 0.026, rotZ: 0.14, h: 0.038 },
    { minLv: 6, len: 0.44, y: 0.18, z: -0.01, rx: -0.64, baseX: 0.048, rotZ: 0.34, h: 0.052 },
    { minLv: 6, len: 0.39, y: 0.15, z: -0.1, rx: -0.48, baseX: 0.044, rotZ: 0.28, h: 0.044 },
    { minLv: 7, len: 0.48, y: 0.22, z: -0.05, rx: -0.7, baseX: 0.064, rotZ: 0.46, h: 0.056 },
  ];
  for (let i = 0; i < wingSpecs.length; i++) {
    const ws = wingSpecs[i];
    if (lv < ws.minLv) continue;
    const isOuterEthereal = i === 4;
    const bladeGeo = extrudeSideProfile(
      [
        [0, -ws.h * 0.35],
        [-ws.len * 0.35, ws.h * 0.48],
        [-ws.len, ws.h * 0.22],
        [-ws.len * 0.65, -ws.h * 0.45],
      ],
      isOuterEthereal ? 0.006 : 0.01,
      isOuterEthereal ? 0 : 0.002,
      isOuterEthereal ? 0 : 0.002
    );
    const edgeGeo = extrudeSideProfile(
      [
        [0, ws.h * 0.08],
        [-ws.len * 0.36, ws.h * 0.62],
        [-ws.len * 1.06, ws.h * 0.3],
        [-ws.len * 0.34, ws.h * 0.36],
      ],
      0.006,
      0.001,
      0.001
    );

    const buildPinion = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * ws.baseX, ws.y, ws.z);
      pivot.rotation.x = ws.rx;
      const blade = new THREE.Mesh(bladeGeo, isOuterEthereal ? violetAuraMat : obsidianMat);
      const edge = new THREE.Mesh(edgeGeo, isOuterEthereal ? whitePhotonMat : silverMat);
      const vein = new THREE.Mesh(
        new THREE.BoxGeometry(0.013, 0.006, ws.len * 0.72),
        violetPlasmaMat
      );
      vein.position.set(0, 0, -ws.len * 0.4);
      markNoShadow(vein);
      if (isOuterEthereal) {
        markNoShadow(blade);
        markNoShadow(edge);
      }
      pivot.add(blade, edge, vein);
      return pivot;
    };

    const left = buildPinion(-1);
    const right = buildPinion(1);
    group.add(left, right);
    rig.wingPairs.push({
      left,
      right,
      baseX: ws.baseX,
      baseRotZ: ws.rotZ,
      baseRotY: -0.1,
      breathAmp: 0.065 + i * 0.014,
      flareAmp: 0.28 + i * 0.06,
      phase: i * 0.55,
    });
  }

  // ===== ELONGATED RAILGUN BARREL & SPEARHEAD MUZZLE =====
  const barrelBody = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, 0.68, 8), obsidianMat);
  barrelBody.rotation.x = Math.PI / 2;
  barrelBody.position.set(0, 0.068, 0.62);
  const barrelVein = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.56, 6), violetPlasmaMat);
  barrelVein.rotation.x = Math.PI / 2;
  barrelVein.position.set(0, 0.068, 0.68);
  markNoShadow(barrelVein);
  group.add(barrelBody, barrelVein);

  if (lv >= 4) {
    // Split twin razor-sharp silver-and-obsidian cosmic spearhead muzzle
    const upperLanceGeo = extrudeSideProfile(
      [
        [0.76, 0.08],
        [1.02, 0.088],
        [1.16, 0.072],
        [0.98, 0.118],
        [0.79, 0.104],
      ],
      0.014,
      0.0025,
      0.0025
    );
    const upperLance = new THREE.Mesh(upperLanceGeo, silverMat);
    const lowerLance = new THREE.Mesh(upperLanceGeo, obsidianMat);
    lowerLance.scale.set(1, -0.92, 0.96);
    lowerLance.position.set(0, 0.132, 0.02);

    const tipCore = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.18, 4), violetAuraMat);
    tipCore.rotation.x = Math.PI / 2;
    tipCore.position.set(0, 0.068, 1.05);
    markNoShadow(tipCore);
    group.add(upperLance, lowerLance, tipCore);

    // Gravitational muzzle ring 1
    const ring1 = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.14), voidRuneMat);
    ring1.position.set(0, 0.068, 0.88);
    const torus1 = new THREE.Mesh(new THREE.TorusGeometry(0.048, 0.0055, 8, 22), whitePhotonMat);
    ring1.add(torus1);
    markNoShadow(ring1);
    group.add(ring1);
    rig.muzzleRings.push(ring1);

    if (lv >= 7) {
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.006, 8, 24), violetAuraMat);
      ring2.position.set(0, 0.068, 0.68);
      markNoShadow(ring2);
      group.add(ring2);
      rig.muzzleRings.push(ring2);
    }
  } else {
    const basicTip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.14, 4), silverMat);
    basicTip.rotation.x = Math.PI / 2;
    basicTip.position.set(0, 0.068, 0.98);
    group.add(basicTip);
  }

  // ===== CUSTOM 3D ABYSSAL SNIPER SCOPE =====
  const scopeGroup = new THREE.Group();
  scopeGroup.position.set(0, 0.162, 0.27);
  const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.019, 0.25, 10), obsidianMat);
  scopeTube.rotation.x = Math.PI / 2;
  const scopeCollarF = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.005, 8, 18), silverMat);
  scopeCollarF.position.z = 0.09;
  const scopeCollarR = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.005, 8, 18), silverMat);
  scopeCollarR.position.z = -0.09;
  const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.048, 0.14), obsidianMat);
  scopeMount.position.y = -0.032;
  const objLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.02, 16),
    new THREE.MeshBasicMaterial({
      color: '#e879f9',
      side: THREE.DoubleSide,
    })
  );
  objLens.position.z = 0.126;
  markNoShadow(objLens);
  scopeGroup.add(scopeTube, scopeCollarF, scopeCollarR, scopeMount, objLens);

  if (lv >= 3) {
    // Fierce swept-back abyssal crown horns on top of scope
    const hornGeo = extrudeSideProfile(
      [
        [0.06, 0.018],
        [0.01, 0.024],
        [-0.08, 0.072],
        [-0.03, 0.032],
      ],
      0.006,
      0.001,
      0.001
    );
    const hornL = new THREE.Mesh(hornGeo, silverMat);
    hornL.position.set(-0.018, 0.002, 0);
    hornL.rotation.z = 0.28;
    const hornR = new THREE.Mesh(hornGeo, silverMat);
    hornR.position.set(0.018, 0.002, 0);
    hornR.rotation.z = -0.28;
    scopeGroup.add(hornL, hornR);
  }

  if (lv >= 5) {
    const scopeHolo = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.09), voidRuneMat);
    scopeHolo.position.set(0, 0, 0.148);
    markNoShadow(scopeHolo);
    scopeGroup.add(scopeHolo);
    rig.spinners.push({ obj: scopeHolo, axis: 'z', speed: 2.6, phase: 0.9, scalePulse: 0.08 });
  }
  group.add(scopeGroup);

  // ===== SKELETONIZED FLOATING ABYSSAL REAR STOCK =====
  const stockUpperGeo = extrudeSideProfile(
    [
      [-0.04, 0.045],
      [-0.36, 0.028],
      [-0.41, 0.046],
      [-0.32, 0.076],
      [-0.06, 0.082],
    ],
    0.03,
    0.003,
    0.003
  );
  const stockLowerGeo = extrudeSideProfile(
    [
      [-0.03, -0.02],
      [-0.31, -0.095],
      [-0.38, -0.068],
      [-0.28, -0.035],
      [-0.05, 0.008],
    ],
    0.024,
    0.003,
    0.003
  );
  const stockGroup = new THREE.Group();
  stockGroup.add(
    new THREE.Mesh(stockUpperGeo, obsidianMat),
    new THREE.Mesh(stockLowerGeo, obsidianMat)
  );

  if (lv >= 6) {
    const stockCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.03, 0), violetPlasmaMat);
    stockCore.scale.set(0.8, 0.8, 1.8);
    stockCore.position.set(0, -0.008, -0.22);
    markNoShadow(stockCore);
    stockGroup.add(stockCore);
    rig.spinners.push({ obj: stockCore, axis: 'z', speed: 3.4, phase: 0.2, scalePulse: 0.14 });
  }
  if (lv >= 7) {
    const tailSpear = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.2, 4), whitePhotonMat);
    tailSpear.rotation.x = -Math.PI / 2 - 0.12;
    tailSpear.scale.set(0.32, 1, 1);
    tailSpear.position.set(0, 0.006, -0.45);
    markNoShadow(tailSpear);
    stockGroup.add(tailSpear);
  }
  group.add(stockGroup);
  rig.floatingParts.push({
    obj: stockGroup,
    baseY: 0,
    baseZ: 0,
    ampY: lv >= 6 ? 0.008 : 0,
    ampZ: lv >= 6 ? 0.007 : 0,
    speed: 2.3,
    phase: 1.1,
    reloadSepZ: lv >= 6 ? -0.045 : 0,
  });

  // Pistol grip & angled obsidian magazine (drops on reload)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.135, 0.056), obsidianMat);
  grip.rotation.x = 0.32;
  grip.position.set(0, -0.055, 0.01);
  group.add(grip);

  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.072, 0.245);
  magGroup.rotation.x = -0.22;
  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.074), obsidianMat);
  const magGlow = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 0.026), violetPlasmaMat);
  markNoShadow(magGlow);
  const magRim = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.018, 0.08), silverMat);
  magRim.position.y = -0.062;
  magGroup.add(magBody, magGlow, magRim);
  group.add(magGroup);
  rig.magGroup = magGroup;

  // Orbiting obsidian & violet micro-debris shards around black hole core (Lv. 7)
  if (lv >= 7) {
    const debrisGeo = new THREE.OctahedronGeometry(0.015, 0);
    for (let i = 0; i < 8; i++) {
      const mat = i % 3 === 0 ? whitePhotonMat : i % 3 === 1 ? violetPlasmaMat : obsidianMat;
      const shard = new THREE.Mesh(debrisGeo, mat);
      shard.scale.set(0.65, 1.45, 0.55);
      if (mat !== obsidianMat) markNoShadow(shard);
      group.add(shard);
      rig.orbiters.push({
        obj: shard,
        cx: 0,
        cy: coreY + (i >= 5 ? 0.04 : 0),
        cz: i >= 5 ? 0.55 : coreZ,
        rx: 0.12 + (i % 3) * 0.038,
        ry: 0.1 + (i % 2) * 0.045,
        rz: 0.15 + (i % 3) * 0.04,
        speed: (i % 2 === 0 ? 1 : -1) * (1.7 + (i % 4) * 0.38),
        phase: (i / 8) * Math.PI * 2,
      });
    }
  }

  group.userData.evoRig = rig;
  group.userData.evoSkinId = 'skin_awm_agujero_negro';
  animateEvoWeaponMesh(group, 0, { isLobby: true });
  return group;
}

// ===== 2B. AK-47 ESCARCHA NAVIDEÑA (EVO LV. 1..7) =====

export function buildChristmasAk47EvoMesh(level = 1): THREE.Group {
  const lv = Math.max(1, Math.min(7, Math.round(level)));
  const group = new THREE.Group();

  const velvetRedMat = new THREE.MeshPhysicalMaterial({
    color: '#b91c1c',
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 1.0,
    emissive: '#7f1d1d',
    emissiveIntensity: lv >= 2 ? 0.45 : 0.18,
  });
  const frostWhiteMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    metalness: 0.3,
    roughness: 0.32,
    emissive: '#bae6fd',
    emissiveIntensity: lv >= 4 ? 0.6 : 0.25,
  });
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: '#fbbf24',
    metalness: 0.94,
    roughness: 0.18,
    emissive: '#b45309',
    emissiveIntensity: lv >= 3 ? 0.55 : 0.22,
  });
  const pineGreenMat = new THREE.MeshStandardMaterial({
    color: '#15803d',
    metalness: 0.4,
    roughness: 0.48,
  });
  const iceGlowMat = new THREE.MeshBasicMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: lv >= 4 ? 0.78 : 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const rig: EvoWeaponAnimRig = {
    kind: 'mp40_chromatic',
    spinners: [],
    muzzleRings: [],
    wingPairs: [],
    floatingParts: [],
    orbiters: [],
    pulseMats: [
      { mat: iceGlowMat, baseIntensity: lv >= 4 ? 0.68 : 0.38, amp: 0.2, speed: 3.8, phase: 0, isOpacity: true },
      { mat: goldMat, baseIntensity: lv >= 3 ? 0.55 : 0.25, amp: 0.28, speed: 3.2, phase: 1.1, isOpacity: false },
    ],
    hueMats: [],
    magGroup: null,
    magBaseY: -0.1,
    magBaseRotX: 0.18,
  };

  // Main red velvet receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.092, 0.46), velvetRedMat);
  receiver.position.set(0, 0.064, 0.14);
  group.add(receiver);

  // Frost trim top rail & barrel jacket
  const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.44), frostWhiteMat);
  topTrim.position.set(0, 0.114, 0.14);
  const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.064, 0.24), pineGreenMat);
  handguard.position.set(0, 0.062, 0.42);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.36, 10), frostWhiteMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.072, 0.6);
  group.add(topTrim, handguard, barrel);

  // Curved candy-cane magazine
  const magGroup = new THREE.Group();
  magGroup.position.set(0, -0.1, 0.24);
  magGroup.rotation.x = 0.22;
  const magBody = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 0.068), velvetRedMat);
  const magStripe1 = new THREE.Mesh(new THREE.BoxGeometry(0.043, 0.03, 0.07), frostWhiteMat);
  magStripe1.position.y = 0.04;
  const magStripe2 = new THREE.Mesh(new THREE.BoxGeometry(0.043, 0.03, 0.07), frostWhiteMat);
  magStripe2.position.y = -0.04;
  magGroup.add(magBody, magStripe1, magStripe2);
  group.add(magGroup);
  rig.magGroup = magGroup;

  // Grip & wooden/gold stock
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.135, 0.056), goldMat);
  grip.rotation.x = 0.32;
  grip.position.set(0, -0.055, -0.02);
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.095, 0.28), velvetRedMat);
  stock.position.set(0, 0.048, -0.22);
  const stockButt = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.11, 0.028), frostWhiteMat);
  stockButt.position.set(0, 0.048, -0.36);
  group.add(grip, stock, stockButt);

  // Twinkling Christmas lights along handguard (Lv. 2+)
  if (lv >= 2) {
    const bulbColors = ['#ef4444', '#22c55e', '#fbbf24', '#38bdf8'];
    for (let i = 0; i < 6; i++) {
      const bulbMat = new THREE.MeshStandardMaterial({
        color: bulbColors[i % bulbColors.length],
        emissive: bulbColors[i % bulbColors.length],
        emissiveIntensity: lv >= 4 ? 1.8 : 1.0,
      });
      const bulbL = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), bulbMat);
      bulbL.position.set(-0.038, 0.09, 0.04 + i * 0.085);
      const bulbR = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 8), bulbMat);
      bulbR.position.set(0.038, 0.09, 0.04 + i * 0.085);
      markNoShadow(bulbL);
      markNoShadow(bulbR);
      group.add(bulbL, bulbR);
      rig.pulseMats.push({
        mat: bulbMat,
        baseIntensity: lv >= 4 ? 1.5 : 0.9,
        amp: 0.7,
        speed: 4.0 + (i % 3),
        phase: i * 0.85,
        isOpacity: false,
      });
    }
  }

  // Spinning golden star crest & ice muzzle halo (Lv. 4+)
  if (lv >= 4) {
    const muzzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.008, 8, 20), iceGlowMat);
    muzzleRing.position.set(0, 0.072, 0.74);
    markNoShadow(muzzleRing);
    group.add(muzzleRing);
    rig.muzzleRings.push(muzzleRing);

    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.038, 0), goldMat);
    star.position.set(0, 0.165, 0.14);
    star.scale.set(0.45, 1.35, 1.35);
    markNoShadow(star);
    group.add(star);
    rig.spinners.push({ obj: star, axis: 'y', speed: 2.4, phase: 0, scalePulse: 0.12 });
  }

  // Floating twin ice-crystal wings (Lv. 6+)
  if (lv >= 6) {
    const wingGeo = new THREE.ConeGeometry(0.055, 0.28, 4);
    const wingL = new THREE.Mesh(wingGeo, iceGlowMat);
    wingL.rotation.set(-0.9, 0, 0.5);
    wingL.position.set(-0.085, 0.11, 0.06);
    const wingR = new THREE.Mesh(wingGeo, iceGlowMat);
    wingR.rotation.set(-0.9, 0, -0.5);
    wingR.position.set(0.085, 0.11, 0.06);
    markNoShadow(wingL);
    markNoShadow(wingR);
    group.add(wingL, wingR);
    rig.wingPairs.push({
      left: wingL,
      right: wingR,
      baseX: 0.085,
      baseRotZ: 0.5,
      baseRotY: -0.06,
      breathAmp: 0.08,
      flareAmp: 0.28,
      phase: 0,
    });
  }

  // Orbiting snowflakes & golden sparks (Lv. 7)
  if (lv >= 7) {
    const flakeGeo = new THREE.OctahedronGeometry(0.017, 0);
    for (let i = 0; i < 8; i++) {
      const mat = i % 2 === 0 ? iceGlowMat : goldMat;
      const flake = new THREE.Mesh(flakeGeo, mat);
      markNoShadow(flake);
      group.add(flake);
      rig.orbiters.push({
        obj: flake,
        cx: 0,
        cy: 0.1,
        cz: i < 4 ? 0.2 : -0.1,
        rx: 0.15 + (i % 2) * 0.04,
        ry: 0.11 + (i % 3) * 0.02,
        rz: 0.18,
        speed: (i % 2 === 0 ? 1 : -1) * (1.7 + (i % 3) * 0.35),
        phase: (i / 8) * Math.PI * 2,
      });
    }
  }

  group.userData.evoRig = rig;
  group.userData.evoSkinId = 'skin_ak47_navidad_evo';
  animateEvoWeaponMesh(group, 0, { isLobby: true });
  return group;
}

// ===== 3. TRANSIENT COMBAT VFX (MUZZLE FLASH, TRACER, HIT IMPACT) =====

export interface EvoTransientVfxHandle {
  group: THREE.Group;
  update: (t: number, dt: number, timeSec: number) => void;
}

export function buildEvoMuzzleFlash(skinId: EvoSkinId): EvoTransientVfxHandle {
  const isAwm = skinId === 'skin_awm_agujero_negro';
  const isXmas = skinId === 'skin_ak47_navidad_evo';
  const group = new THREE.Group();

  const coreMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const outerMat = new THREE.MeshBasicMaterial({
    color: isAwm ? '#a855f7' : isXmas ? '#38bdf8' : '#22d3ee',
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ringMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(isAwm ? 'void' : 'prism'),
    color: isAwm ? '#e879f9' : isXmas ? '#bae6fd' : '#f0abfc',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const scaleBase = isAwm ? 1.55 : isXmas ? 1.05 : 0.85;
  const coneLen = 0.62 * scaleBase;
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16 * scaleBase, coneLen, 6), outerMat);
  cone.rotation.x = Math.PI / 2;
  cone.position.z = coneLen * 0.48;

  const coreCone = new THREE.Mesh(new THREE.ConeGeometry(0.08 * scaleBase, coneLen * 0.72, 6), coreMat);
  coreCone.rotation.x = Math.PI / 2;
  coreCone.position.z = coneLen * 0.34;

  const ring = new THREE.Mesh(new THREE.PlaneGeometry(0.46 * scaleBase, 0.46 * scaleBase), ringMat);
  ring.position.z = 0.08 * scaleBase;

  const crossMat = outerMat.clone();
  crossMat.color.set(isAwm ? '#f3e8ff' : isXmas ? '#fde68a' : '#e879f9');
  const cross1 = new THREE.Mesh(new THREE.PlaneGeometry(0.75 * scaleBase, 0.1 * scaleBase), crossMat);
  const cross2 = cross1.clone();
  cross2.rotation.z = Math.PI / 2;

  group.add(cone, coreCone, ring, cross1, cross2);
  markNoShadow(group);

  return {
    group,
    update(t) {
      const fade = Math.max(0, 1 - t);
      const expand = 0.65 + t * (isAwm ? 1.85 : 1.15);
      ring.scale.setScalar(expand);
      ring.rotation.z = t * 6.5;
      ring.position.z = 0.08 + t * (isAwm ? 0.42 : 0.18);
      cone.scale.set(fade * 0.9 + 0.25, 1 + t * 0.5, fade * 0.9 + 0.25);
      coreCone.scale.setScalar(fade * 0.95 + 0.1);
      cross1.scale.set(1 + t * 0.9, fade, 1);
      cross2.scale.set(1 + t * 0.9, fade, 1);
      cross1.rotation.z = t * 1.4;
      cross2.rotation.z = Math.PI / 2 + t * 1.4;
      coreMat.opacity = fade;
      outerMat.opacity = fade * 0.9;
      crossMat.opacity = fade * 0.85;
      ringMat.opacity = fade * 0.95;
    },
  };
}

export function buildEvoTracerGroup(
  from: THREE.Vector3,
  to: THREE.Vector3,
  skinId: EvoSkinId
): EvoTransientVfxHandle {
  const isAwm = skinId === 'skin_awm_agujero_negro';
  const isXmas = skinId === 'skin_ak47_navidad_evo';
  const group = new THREE.Group();

  _tmpDir.subVectors(to, from);
  const len = Math.max(0.25, _tmpDir.length());
  _tmpDir.multiplyScalar(1 / len);
  _tmpMid.addVectors(from, to).multiplyScalar(0.5);

  group.position.copy(_tmpMid);
  group.quaternion.setFromUnitVectors(_tmpUp, _tmpDir);

  const coreMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerMat = new THREE.MeshBasicMaterial({
    color: isAwm ? '#a855f7' : isXmas ? '#38bdf8' : '#22d3ee',
    transparent: true,
    opacity: isAwm ? 0.82 : 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(isAwm ? 0.032 : 0.015, isAwm ? 0.032 : 0.015, len, 6, 1, true),
    coreMat
  );
  const outer = new THREE.Mesh(
    new THREE.CylinderGeometry(isAwm ? 0.11 : 0.044, isAwm ? 0.11 : 0.044, len, 8, 1, true),
    outerMat
  );
  group.add(core, outer);

  const rings: THREE.Mesh[] = [];
  const ringMat = new THREE.MeshBasicMaterial({
    color: isAwm ? '#e879f9' : isXmas ? '#fde68a' : '#f0abfc',
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  if (isAwm) {
    const ringCount = Math.min(3, Math.max(1, Math.floor(len / 4)));
    for (let i = 0; i < ringCount; i++) {
      const frac = -0.34 + i * 0.24;
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.22 + i * 0.05, 0.018, 6, 18), ringMat);
      r.rotation.x = Math.PI / 2;
      r.position.y = len * frac;
      group.add(r);
      rings.push(r);
    }
  } else {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.012, 6, 14), ringMat);
    r.rotation.x = Math.PI / 2;
    r.position.y = -len * 0.35;
    group.add(r);
    rings.push(r);
  }

  markNoShadow(group);

  return {
    group,
    update(t, _dt, timeSec) {
      const fade = Math.max(0, 1 - t);
      const shrink = 1 - t * (isAwm ? 0.72 : 0.8);
      core.scale.set(shrink, 1, shrink);
      outer.scale.set(1 + t * (isAwm ? 0.45 : 0.2), 1, 1 + t * (isAwm ? 0.45 : 0.2));
      coreMat.opacity = fade;
      outerMat.opacity = fade * (isAwm ? 0.82 : 0.7);
      if (!isAwm && !isXmas) {
        _tmpColor.setHSL((timeSec * 2.4 + 0.5) % 1, 0.95, 0.64);
        outerMat.color.copy(_tmpColor);
      }
      ringMat.opacity = fade * 0.88;
      for (let i = 0; i < rings.length; i++) {
        const sc = 0.7 + t * (isAwm ? 2.4 : 1.5);
        rings[i].scale.setScalar(sc);
      }
    },
  };
}

export function buildEvoHitImpact(skinId: EvoSkinId, headshot: boolean): EvoTransientVfxHandle {
  const isAwm = skinId === 'skin_awm_agujero_negro';
  const isXmas = skinId === 'skin_ak47_navidad_evo';
  const group = new THREE.Group();
  const s = (isAwm ? 1.25 : 0.88) * (headshot ? 1.4 : 1.0);

  const ringMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(isAwm ? 'void' : 'prism'),
    color: headshot ? '#fb7185' : isAwm ? '#c084fc' : isXmas ? '#bae6fd' : '#22d3ee',
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(0.65 * s, 0.65 * s), ringMat);
  const ring2 = ring.clone();
  ring2.rotation.y = Math.PI / 2;

  const coreMat = new THREE.MeshBasicMaterial({
    color: isAwm && !headshot ? '#000000' : '#ffffff',
    transparent: true,
    opacity: 0.95,
    blending: isAwm && !headshot ? THREE.NormalBlending : THREE.AdditiveBlending,
    depthWrite: false,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.14 * s, 10, 8), coreMat);
  group.add(ring, ring2, core);

  const shardMat = new THREE.MeshBasicMaterial({
    color: headshot ? '#fbbf24' : isAwm ? '#e879f9' : isXmas ? '#fde68a' : '#67e8f9',
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const shardGeo = new THREE.OctahedronGeometry(0.055 * s, 0);
  const shards: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const mesh = new THREE.Mesh(shardGeo, shardMat);
    mesh.scale.set(0.6, 1.5, 0.6);
    group.add(mesh);
    shards.push({
      mesh,
      vx: Math.cos(a) * (2.2 * s),
      vy: (0.8 + (i % 3) * 0.7) * s,
      vz: Math.sin(a) * (2.2 * s),
    });
  }

  markNoShadow(group);

  return {
    group,
    update(t, dt) {
      const fade = Math.max(0, 1 - t);
      const sc = 0.55 + t * 1.9;
      ring.scale.setScalar(sc);
      ring2.scale.setScalar(sc);
      ring.rotation.z = t * 5.2;
      ring2.rotation.z = -t * 5.2;
      core.scale.setScalar(isAwm ? 1.2 - t * 0.95 : fade);
      ringMat.opacity = fade;
      coreMat.opacity = fade;
      shardMat.opacity = fade;
      for (let i = 0; i < shards.length; i++) {
        const sh = shards[i];
        sh.mesh.position.x += sh.vx * dt;
        sh.mesh.position.y += sh.vy * dt;
        sh.mesh.position.z += sh.vz * dt;
        sh.vy -= 4.2 * dt;
        sh.mesh.rotation.x += dt * 9;
        sh.mesh.rotation.y += dt * 7;
      }
    },
  };
}

// ===== 4. LIVE 3D ARMORY SHOWCASE PEDESTAL =====

export function buildEvoShowcasePedestal(skinId: EvoSkinId): THREE.Group {
  const isAwm = skinId === 'skin_awm_agujero_negro';
  const isXmas = skinId === 'skin_ak47_navidad_evo';
  const group = new THREE.Group();

  const baseMat = new THREE.MeshPhysicalMaterial({
    color: '#0b0e18',
    metalness: 0.9,
    roughness: 0.22,
    clearcoat: 0.85,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: isAwm ? '#c084fc' : isXmas ? '#ef4444' : '#22d3ee',
    metalness: 0.7,
    roughness: 0.16,
    emissive: isAwm ? '#9333ea' : isXmas ? '#b91c1c' : '#06b6d4',
    emissiveIntensity: 1.35,
  });
  const runeMat = new THREE.MeshBasicMaterial({
    map: getRuneRingTexture(isAwm ? 'void' : 'prism'),
    color: isAwm ? '#c084fc' : isXmas ? '#bae6fd' : '#67e8f9',
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const curtainMat = new THREE.MeshBasicMaterial({
    color: isAwm ? '#7e22ce' : isXmas ? '#38bdf8' : '#0ea5e9',
    transparent: true,
    opacity: 0.14,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const lowerDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.54, 0.16, 24), baseMat);
  lowerDisc.position.y = 0.08;
  lowerDisc.receiveShadow = true;

  const upperDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.24, 0.1, 24), baseMat);
  upperDisc.position.y = 0.21;
  upperDisc.receiveShadow = true;

  const glowRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.022, 8, 40), rimMat);
  glowRim.rotation.x = Math.PI / 2;
  glowRim.position.y = 0.255;

  const runeOuter = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 2.55), runeMat);
  runeOuter.rotation.x = -Math.PI / 2;
  runeOuter.position.y = 0.272;
  markNoShadow(runeOuter);

  const runeInnerMat = runeMat.clone();
  runeInnerMat.color.set(isAwm ? '#f8fafc' : isXmas ? '#fde68a' : '#f0abfc');
  runeInnerMat.opacity = 0.62;
  const runeInner = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 1.62), runeInnerMat);
  runeInner.rotation.x = -Math.PI / 2;
  runeInner.position.y = 0.278;
  markNoShadow(runeInner);

  const curtain = new THREE.Mesh(
    new THREE.CylinderGeometry(1.04, 1.04, 1.85, 24, 1, true),
    curtainMat
  );
  curtain.position.y = 1.18;
  markNoShadow(curtain);

  group.add(lowerDisc, upperDisc, glowRim, runeOuter, runeInner, curtain);

  const rig: EvoWeaponAnimRig = {
    kind: 'pedestal',
    spinners: [
      { obj: runeOuter, axis: 'z', speed: 0.48, phase: 0 },
      { obj: runeInner, axis: 'z', speed: -0.82, phase: 0.6 },
    ],
    muzzleRings: [],
    wingPairs: [],
    floatingParts: [],
    orbiters: [],
    pulseMats: [
      { mat: rimMat, baseIntensity: 1.25, amp: 0.35, speed: 2.8, phase: 0, isOpacity: false },
      { mat: curtainMat, baseIntensity: 0.13, amp: 0.05, speed: 2.2, phase: 0.8, isOpacity: true },
    ],
    hueMats: isAwm || isXmas
      ? []
      : [
          { mat: rimMat, hueOffset: 0.0, sat: 0.88, light: 0.56, emissiveSat: 0.94, emissiveLight: 0.46 },
          { mat: runeMat, hueOffset: 0.08, sat: 0.92, light: 0.7 },
          { mat: runeInnerMat, hueOffset: 0.42, sat: 0.92, light: 0.72 },
          { mat: curtainMat, hueOffset: 0.04, sat: 0.88, light: 0.54 },
        ],
    magGroup: null,
    magBaseY: 0,
    magBaseRotX: 0,
  };

  // Floating subtle energy sparks around showcase stage
  const moteGeo = new THREE.OctahedronGeometry(0.032, 0);
  for (let i = 0; i < 6; i++) {
    const mote = new THREE.Mesh(moteGeo, rimMat);
    markNoShadow(mote);
    group.add(mote);
    rig.orbiters.push({
      obj: mote,
      cx: 0,
      cy: 1.05 + (i % 3) * 0.25,
      cz: 0,
      rx: 1.18,
      ry: 0.32,
      rz: 1.18,
      speed: (i % 2 === 0 ? 0.55 : -0.45),
      phase: (i / 6) * Math.PI * 2,
    });
  }

  group.userData.evoRig = rig;
  return group;
}
