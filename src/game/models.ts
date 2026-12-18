import * as THREE from 'three';
import {
  CharacterDef,
  EmoteId,
  EquippedCosmetics,
  EquippedWeaponSkins,
  ScopeId,
  WeaponCategory,
  WeaponId,
  WeaponSkinDef,
} from './types';
import { COSMETIC_ITEMS, getDefaultScopeForWeapon, MAP_HALF_SIZE, SCOPES, WEAPON_SKINS, WEAPONS } from './constants';
import {
  animateEvoWeaponMesh,
  buildBlackHoleAwmEvoMesh,
  buildChromaticMp40EvoMesh,
  buildChristmasAk47EvoMesh,
  getRuneRingTexture,
} from './evoWeapons';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

/**
 * Deterministic rolling island terrain height at world (x, z).
 * Smoothly flattens around POIs and slopes down into sandy beaches & ocean beyond MAP_HALF_SIZE.
 */
export function getTerrainHeight(x: number, z: number): number {
  const dist = Math.hypot(x, z);
  // Gentle rolling hills
  let h =
    Math.sin(x * 0.018) * Math.cos(z * 0.017) * 2.5 +
    Math.sin((x + z) * 0.036) * 0.75;

  // Peak elevation in northwest (-118, -142)
  const dPeak = Math.hypot(x + 118, z + 142);
  if (dPeak < 75) {
    const t = 1 - dPeak / 75;
    h += t * t * 9.0;
  }

  // Flatten POI courtyards
  const flattenZones: [number, number, number][] = [
    [0, 0, 38],
    [148, -118, 42],
    [-146, 128, 38],
    [145, 142, 36],
    [-18, 178, 32],
    [195, 18, 34],
    [-198, -24, 36],
    [12, -196, 34],
    [-168, 215, 30],
  ];
  for (const [zx, zz, zr] of flattenZones) {
    const d = Math.hypot(x - zx, z - zz);
    if (d < zr) {
      const blend = Math.max(0, (d - zr * 0.45) / (zr * 0.55));
      h *= blend;
    }
  }

  // Coastal drop-off to sandy beach and ocean
  if (dist > MAP_HALF_SIZE - 34) {
    const t = Math.min(1.35, (dist - (MAP_HALF_SIZE - 34)) / 42);
    h = THREE.MathUtils.lerp(h, -4.5, t);
  }

  return Math.max(-5.5, h);
}

let _sharedSmokePuffTex: THREE.CanvasTexture | null = null;

function getSmokePuffTexture(): THREE.CanvasTexture {
  if (_sharedSmokePuffTex) return _sharedSmokePuffTex;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, size * 0.08, size * 0.5, size * 0.5, size * 0.5);
    grad.addColorStop(0, 'rgba(226, 232, 240, 0.94)');
    grad.addColorStop(0.45, 'rgba(192, 204, 218, 0.68)');
    grad.addColorStop(0.78, 'rgba(156, 170, 186, 0.24)');
    grad.addColorStop(1, 'rgba(140, 154, 170, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  _sharedSmokePuffTex = tex;
  return tex;
}

/**
 * Dense volumetric-look smoke screen cluster for testing Thermal Vision (Mira Térmica).
 */
export function buildSmokeCloudMesh(): THREE.Group {
  const group = new THREE.Group();
  const tex = getSmokePuffTexture();
  const puffs: Array<[number, number, number, number, number, string]> = [
    [0, 1.55, 0, 5.2, 0.9, '#dce4ee'],
    [-1.7, 1.35, 0.6, 4.4, 0.84, '#cfd9e6'],
    [1.65, 1.4, -0.5, 4.5, 0.86, '#d6dfe9'],
    [-0.75, 2.35, -0.45, 4.1, 0.8, '#e2e8f0'],
    [0.9, 2.25, 0.65, 4.0, 0.78, '#cbd5e1'],
    [-2.4, 1.15, -0.8, 3.6, 0.72, '#c5d0de'],
    [2.35, 1.1, 0.85, 3.7, 0.74, '#cbd5e1'],
    [0.15, 1.25, 1.45, 4.2, 0.82, '#d9e1ec'],
    [-0.2, 1.3, -1.45, 4.2, 0.82, '#d2dce8'],
  ];
  puffs.forEach(([px, py, pz, scale, opacity, tint], idx) => {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: tint,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(px, py, pz);
    sprite.scale.set(scale, scale * 0.86, 1);
    sprite.userData = { baseX: px, baseY: py, baseZ: pz, phase: idx * 0.95 };
    group.add(sprite);
  });
  return group;
}

/**
 * Composite 6-8 part procedural tactical scope 3D model (used both as ground loot and mounted on weapons).
 */
export function buildScopeMesh(scopeId: ScopeId): THREE.Group {
  const def = SCOPES[scopeId] ?? SCOPES['2x'];
  const group = new THREE.Group();

  const isBoxy = scopeId === 'thermal' || scopeId === 'night';
  const tubeLen =
    scopeId === '6x' ? 0.3 : scopeId === '4x' ? 0.21 : scopeId === 'thermal' ? 0.19 : scopeId === 'night' ? 0.22 : 0.14;
  const objRad =
    scopeId === '6x' ? 0.032 : scopeId === '4x' ? 0.027 : scopeId === 'night' ? 0.03 : 0.024;
  const eyeRad = scopeId === '6x' ? 0.024 : 0.021;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: scopeId === 'thermal' ? '#1e2430' : scopeId === 'night' ? '#152019' : '#141821',
    roughness: 0.34,
    metalness: 0.82,
  });
  const mountMat = new THREE.MeshStandardMaterial({
    color: '#0d1117',
    roughness: 0.42,
    metalness: 0.86,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: def.color,
    emissive: def.ringColor,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.72,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: def.color,
    emissive: def.ringColor,
    emissiveIntensity: 0.78,
    roughness: 0.08,
    metalness: 0.92,
  });

  // Picatinny rail mount + two clamp rings
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.016, Math.min(0.14, tubeLen * 0.68)), mountMat);
  rail.position.set(0, -0.024, 0);
  group.add(rail);

  if (isBoxy) {
    // Ruggedized FLIR / NVG optic housing
    const boxW = scopeId === 'night' ? 0.068 : 0.054;
    const boxH = 0.048;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(boxW, boxH, tubeLen * 0.72), bodyMat);
    housing.position.set(0, 0.008, -0.006);
    group.add(housing);

    // Objective lens shroud (single wide for thermal, twin emitter + lens for night vision)
    if (scopeId === 'night') {
      [-0.018, 0.018].forEach((ox) => {
        const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.055, 10), bodyMat);
        bell.rotation.x = Math.PI / 2;
        bell.position.set(ox, 0.008, tubeLen * 0.42);
        const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10), lensMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(ox, 0.008, tubeLen * 0.42 + 0.026);
        group.add(bell, lens);
      });
    } else {
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.052, 12), bodyMat);
      bell.rotation.x = Math.PI / 2;
      bell.position.set(0, 0.008, tubeLen * 0.42);
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.008, 12), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, 0.008, tubeLen * 0.42 + 0.024);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.0038, 6, 14), accentMat);
      bezel.position.set(0, 0.008, tubeLen * 0.42 + 0.025);
      group.add(bell, lens, bezel);
    }

    // Rubberized eyepiece
    const eye = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.04, 10), mountMat);
    eye.rotation.x = Math.PI / 2;
    eye.position.set(0, 0.008, -tubeLen * 0.44);
    group.add(eye);

    // Top control strip accent
    const strip = new THREE.Mesh(new THREE.BoxGeometry(boxW * 0.56, 0.009, 0.036), accentMat);
    strip.position.set(0, 0.036, 0.0);
    group.add(strip);
  } else {
    // Classic cylindrical tubular rifle/sniper optic (2x, 4x, 6x)
    const mainTube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, tubeLen * 0.62, 12), bodyMat);
    mainTube.rotation.x = Math.PI / 2;
    mainTube.position.set(0, 0.006, 0);
    group.add(mainTube);

    const objBell = new THREE.Mesh(new THREE.CylinderGeometry(objRad, 0.018, tubeLen * 0.34, 12), bodyMat);
    objBell.rotation.x = Math.PI / 2;
    objBell.position.set(0, 0.006, tubeLen * 0.34);
    group.add(objBell);

    const eyeBell = new THREE.Mesh(new THREE.CylinderGeometry(0.018, eyeRad, tubeLen * 0.28, 12), bodyMat);
    eyeBell.rotation.x = Math.PI / 2;
    eyeBell.position.set(0, 0.006, -tubeLen * 0.32);
    group.add(eyeBell);

    const frontLens = new THREE.Mesh(new THREE.CylinderGeometry(objRad * 0.82, objRad * 0.82, 0.008, 12), lensMat);
    frontLens.rotation.x = Math.PI / 2;
    frontLens.position.set(0, 0.006, tubeLen * 0.5);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(objRad * 0.9, 0.0036, 6, 14), accentMat);
    bezel.position.set(0, 0.006, tubeLen * 0.49);
    group.add(frontLens, bezel);

    // Mount rings
    [-tubeLen * 0.16, tubeLen * 0.16].forEach((rz) => {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 10), mountMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(0, 0.002, rz);
      group.add(ring);
    });

    // Elevation & windage adjustment turrets
    const topTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.011, 0.02, 8), accentMat);
    topTurret.position.set(0, 0.028, 0);
    const sideTurret = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.009, 0.018, 8), mountMat);
    sideTurret.rotation.z = Math.PI / 2;
    sideTurret.position.set(0.024, 0.006, 0);
    group.add(topTurret, sideTurret);
  }

  return group;
}

const _sharedScopeLabelTex = new Map<ScopeId, THREE.CanvasTexture>();

function getScopeLabelTexture(scopeId: ScopeId): THREE.CanvasTexture {
  const cached = _sharedScopeLabelTex.get(scopeId);
  if (cached) return cached;
  const def = SCOPES[scopeId] ?? SCOPES['2x'];
  const w = 224;
  const h = 64;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(7, 11, 20, 0.9)';
    ctx.beginPath();
    ctx.roundRect(4, 6, w - 8, h - 12, 8);
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = def.color;
    ctx.stroke();

    const text =
      scopeId === 'thermal'
        ? 'MIRA TÉRMICA'
        : scopeId === 'night'
          ? 'NOCTURNA'
          : `MIRA ${def.shortName}`;
    ctx.font = '800 26px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = def.color;
    ctx.fillText(text, w / 2, h / 2 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  _sharedScopeLabelTex.set(scopeId, tex);
  return tex;
}

/**
 * Floating readable billboard tag above ground scope pickups (shares cached CanvasTexture per scope type).
 */
export function buildScopePickupLabelSprite(scopeId: ScopeId): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: getScopeLabelTexture(scopeId),
    transparent: true,
    depthWrite: false,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.24, 0.35, 1);
  sprite.userData = { noShadow: true, sharedMap: true };
  return sprite;
}

/**
 * Composite 5-7 part procedural weapon 3D model
 */
export function buildWeaponMesh(
  weaponId: WeaponId,
  skin?: WeaponSkinDef,
  evoLevel = 7,
  attachedScope?: ScopeId
): THREE.Group {
  const def = WEAPONS[weaponId];
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: skin?.primaryColor ?? def.color,
    roughness: skin?.roughness ?? 0.35,
    metalness: skin?.metalness ?? 0.72,
    ...(skin?.emissiveColor
      ? { emissive: skin.emissiveColor, emissiveIntensity: 0.16 }
      : {}),
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: skin?.accentColor ?? def.accentColor,
    roughness: 0.22,
    metalness: 0.85,
    ...(skin?.emissiveColor
      ? { emissive: skin.emissiveColor, emissiveIntensity: 0.55 }
      : {}),
  });
  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: '#14181f',
    roughness: 0.3,
    metalness: 0.88,
  });

  const woodMat = new THREE.MeshStandardMaterial({
    color: '#6b3e26',
    roughness: 0.78,
    metalness: 0.06,
  });
  const polymerMat = new THREE.MeshStandardMaterial({
    color: '#1b2029',
    roughness: 0.55,
    metalness: 0.22,
  });
  const finishShadows = (target: THREE.Group = group) => {
    target.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      if (obj.userData?.noShadow) {
        m.castShadow = false;
        m.receiveShadow = false;
        return;
      }
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      m.castShadow = !(mat && 'transparent' in mat && mat.transparent);
    });
    return target;
  };
  const resolvedOptic =
    attachedScope && attachedScope !== 'red_dot'
      ? attachedScope
      : attachedScope === undefined
        ? getDefaultScopeForWeapon(weaponId)
        : undefined;
  const attachResolvedOptic = (scopeY: number, scopeZ: number, opticScale: number) => {
    if (!resolvedOptic || def.category === 'MELEE') return;
    const opticMesh = buildScopeMesh(resolvedOptic);
    opticMesh.scale.setScalar(opticScale);
    opticMesh.position.set(0, scopeY, scopeZ);
    group.add(opticMesh);
  };

  // ===== MELEE WEAPONS =====
  if (weaponId === 'fists') {
    return group;
  }

  if (weaponId === 'pan') {
    const panGeo = new THREE.CylinderGeometry(0.19, 0.17, 0.045, 18);
    const pan = new THREE.Mesh(panGeo, skin ? bodyMat : darkSteelMat);
    pan.rotation.x = Math.PI / 2;
    pan.position.set(0, 0.22, 0.08);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.03), accentMat);
    handle.position.set(0, 0.02, 0.08);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.014, 8, 18), accentMat);
    rim.position.set(0, 0.22, 0.1);
    group.add(pan, handle, rim);
    return finishShadows();
  }

  if (weaponId === 'cuchillo') {
    if (skin?.id === 'skin_cuchillo_chancla') {
      const soleMat = new THREE.MeshStandardMaterial({
        color: skin.primaryColor,
        roughness: 0.72,
        metalness: 0.08,
      });
      const topPadMat = new THREE.MeshStandardMaterial({
        color: '#f8fafc',
        roughness: 0.68,
        metalness: 0.05,
      });
      const strapMat = new THREE.MeshStandardMaterial({
        color: skin.accentColor,
        roughness: 0.45,
        metalness: 0.15,
        emissive: skin.accentColor,
        emissiveIntensity: 0.12,
      });
      const trimMat = new THREE.MeshStandardMaterial({
        color: '#facc15',
        roughness: 0.35,
        metalness: 0.4,
      });

      const heelSole = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.088, 0.036, 14), soleMat);
      heelSole.rotation.x = Math.PI / 2;
      heelSole.scale.set(1, 1, 1.35);
      heelSole.position.set(0, 0.06, 0.05);

      const frontSole = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.108, 0.036, 16), soleMat);
      frontSole.rotation.x = Math.PI / 2;
      frontSole.scale.set(1, 1, 1.5);
      frontSole.position.set(0, 0.26, 0.05);

      const midBridge = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.18, 0.036), soleMat);
      midBridge.position.set(0, 0.16, 0.05);

      const heelPad = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.016, 14), topPadMat);
      heelPad.rotation.x = Math.PI / 2;
      heelPad.scale.set(1, 1, 1.32);
      heelPad.position.set(0, 0.06, 0.07);

      const frontPad = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.096, 0.016, 16), topPadMat);
      frontPad.rotation.x = Math.PI / 2;
      frontPad.scale.set(1, 1, 1.46);
      frontPad.position.set(0, 0.26, 0.07);

      const midPad = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.016), topPadMat);
      midPad.position.set(0, 0.16, 0.07);

      const heelBadge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.028, 0.008), trimMat);
      heelBadge.position.set(0, 0.06, 0.082);

      const toePost = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.055, 8), strapMat);
      toePost.rotation.x = Math.PI / 2;
      toePost.position.set(0, 0.31, 0.098);

      const leftStrap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.145, 0.018), strapMat);
      leftStrap.position.set(-0.044, 0.245, 0.115);
      leftStrap.rotation.z = -0.52;
      leftStrap.rotation.x = 0.28;

      const rightStrap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.145, 0.018), strapMat);
      rightStrap.position.set(0.044, 0.245, 0.115);
      rightStrap.rotation.z = 0.52;
      rightStrap.rotation.x = 0.28;

      group.add(
        heelSole,
        frontSole,
        midBridge,
        heelPad,
        frontPad,
        midPad,
        heelBadge,
        toePost,
        leftStrap,
        rightStrap
      );
    } else {
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.15, 10), darkSteelMat);
      handle.position.set(0, 0.0, 0.03);
      const pommel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.022, 0.025, 10), accentMat);
      pommel.position.set(0, -0.08, 0.03);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.085), accentMat);
      guard.position.set(0, 0.08, 0.04);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.24, 0.048), bodyMat);
      blade.position.set(0, 0.21, 0.046);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.075, 4), bodyMat);
      tip.rotation.y = Math.PI / 4;
      tip.scale.set(0.32, 1, 1);
      tip.position.set(0, 0.365, 0.046);
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.22, 0.012), accentMat);
      spine.position.set(0, 0.2, 0.022);
      group.add(handle, pommel, guard, blade, tip, spine);
    }
    return finishShadows();
  }

  if (weaponId === 'katana') {
    const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.023, 0.22, 10), darkSteelMat);
    tsuka.position.set(0, -0.02, 0.04);
    const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.17, 0.032), accentMat);
    wrap.position.set(0, -0.02, 0.04);
    const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.014, 16), accentMat);
    tsuba.position.set(0, 0.1, 0.04);
    const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.34, 0.036), bodyMat);
    blade1.position.set(0, 0.28, 0.044);
    const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.32, 0.032), bodyMat);
    blade2.rotation.x = -0.09;
    blade2.position.set(0, 0.59, 0.028);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.09, 4), bodyMat);
    tip.rotation.y = Math.PI / 4;
    tip.rotation.x = -0.14;
    tip.scale.set(0.32, 1, 1);
    tip.position.set(0, 0.77, 0.008);
    group.add(tsuka, wrap, tsuba, blade1, blade2, tip);
    return finishShadows();
  }

  if (weaponId === 'machete') {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.045), woodMat);
    grip.position.set(0, -0.01, 0.03);
    const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.02, 0.06), darkSteelMat);
    bolster.position.set(0, 0.08, 0.04);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.42, 0.082), bodyMat);
    blade.position.set(0, 0.3, 0.056);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.4, 0.014), darkSteelMat);
    spine.position.set(0, 0.29, 0.018);
    const clipTip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.095, 4), bodyMat);
    clipTip.rotation.y = Math.PI / 4;
    clipTip.scale.set(0.24, 1, 1);
    clipTip.position.set(0, 0.54, 0.055);
    group.add(grip, bolster, blade, spine, clipTip);
    return finishShadows();
  }

  if (weaponId === 'bat') {
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.022, 0.02, 12), accentMat);
    knob.position.set(0, -0.07, 0.04);
    const gripTape = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.017, 0.22, 12), accentMat);
    gripTape.position.set(0, 0.04, 0.04);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.021, 0.46, 14), bodyMat);
    barrel.position.set(0, 0.37, 0.04);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.041, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), bodyMat);
    cap.position.set(0, 0.6, 0.04);
    group.add(knob, gripTape, barrel, cap);
    return finishShadows();
  }

  if (weaponId === 'scythe') {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.84, 10), darkSteelMat);
    pole.position.set(0, 0.32, 0.04);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.08, 10), accentMat);
    collar.position.set(0, 0.72, 0.04);
    const arc1 = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.085, 0.28), bodyMat);
    arc1.rotation.x = 0.22;
    arc1.position.set(0, 0.74, 0.18);
    const arc2 = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.07, 0.24), accentMat);
    arc2.rotation.x = 0.78;
    arc2.position.set(0, 0.65, 0.34);
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.034, 0.16, 4), accentMat);
    spike.rotation.x = Math.PI * 0.85;
    spike.scale.set(0.35, 1, 1);
    spike.position.set(0, 0.54, 0.42);
    const backSpike = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.11, 4), accentMat);
    backSpike.rotation.x = -Math.PI / 2;
    backSpike.position.set(0, 0.73, -0.05);
    group.add(pole, collar, arc1, arc2, spike, backSpike);
    return finishShadows();
  }

  // ===== PISTOLS =====
  if (weaponId === 'deagle' || weaponId === 'usp' || weaponId === 'g18') {
    const isDeagle = weaponId === 'deagle';
    const isG18 = weaponId === 'g18';
    const slideLen = isDeagle ? 0.32 : 0.24;
    const slideW = isDeagle ? 0.055 : 0.044;
    const slideH = isDeagle ? 0.082 : 0.056;
    const slide = new THREE.Mesh(new THREE.BoxGeometry(slideW, slideH, slideLen), bodyMat);
    slide.position.set(0, 0.06, slideLen * 0.38);
    const frame = new THREE.Mesh(
      new THREE.BoxGeometry(slideW * 0.9, 0.035, slideLen * 0.88),
      skin ? accentMat : polymerMat
    );
    frame.position.set(0, 0.015, slideLen * 0.34);
    const pistolGrip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.145, 0.065), polymerMat);
    pistolGrip.rotation.x = 0.24;
    pistolGrip.position.set(0, -0.06, 0.01);
    group.add(slide, frame, pistolGrip);

    if (isDeagle) {
      const muzzleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.03, 0.05), accentMat);
      muzzleTrim.position.set(0, 0.065, 0.28);
      group.add(muzzleTrim);
    }
    if (isG18) {
      const extMag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.12, 0.045), accentMat);
      extMag.rotation.x = 0.24;
      extMag.position.set(0, -0.15, -0.015);
      const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.016, 0.02), accentMat);
      rearSight.position.set(0, 0.095, -0.01);
      group.add(extMag, rearSight);
    }
    attachResolvedOptic(isDeagle ? 0.125 : 0.112, slideLen * 0.36, 0.68);
    return finishShadows();
  }

  if (weaponId === 'm500' || weaponId === 'm1917') {
    const isM500 = weaponId === 'm500';
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.068, 0.18), bodyMat);
    frame.position.set(0, 0.045, 0.06);
    const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.078, 12), accentMat);
    cylinder.rotation.x = Math.PI / 2;
    cylinder.position.set(0, 0.055, 0.08);
    const barrelLen = isM500 ? 0.24 : 0.18;
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.048, barrelLen), bodyMat);
    barrel.position.set(0, 0.068, 0.15 + barrelLen * 0.5);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.055), isM500 ? polymerMat : woodMat);
    grip.rotation.x = 0.34;
    grip.position.set(0, -0.05, -0.01);
    group.add(frame, cylinder, barrel, grip);
    attachResolvedOptic(0.118, isM500 ? 0.13 : 0.1, 0.72);
    return finishShadows();
  }

  if (weaponId === 'm1873') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.06, 0.14), darkSteelMat);
    rec.position.set(0, 0.04, 0.06);
    [-0.018, 0.018].forEach((bx) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.28, 10), bodyMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(bx, 0.06, 0.25);
      group.add(b);
    });
    const forend = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.034, 0.15), woodMat);
    forend.position.set(0, 0.032, 0.2);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.14, 0.062), woodMat);
    grip.rotation.x = 0.42;
    grip.position.set(0, -0.045, -0.02);
    group.add(rec, forend, grip);
    attachResolvedOptic(0.102, 0.1, 0.68);
    return finishShadows();
  }

  if (weaponId === 'mini_uzi') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.088, 0.22), bodyMat);
    body.position.set(0, 0.05, 0.08);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.14, 10), darkSteelMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.25);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.13, 0.055), polymerMat);
    grip.position.set(0, -0.055, 0.05);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.18, 0.042), accentMat);
    mag.position.set(0, -0.1, 0.05);
    const wireStock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.025, 0.12), darkSteelMat);
    wireStock.position.set(0, 0.04, -0.07);
    group.add(body, barrel, grip, mag, wireStock);
    attachResolvedOptic(0.118, 0.08, 0.72);
    return finishShadows();
  }

  // ===== MP40 CHROMATIC SPECIAL EVOLUTIVE MODEL =====
  if (weaponId === 'mp40' && skin?.id === 'skin_mp40_cromatica') {
    return finishShadows(buildChromaticMp40EvoMesh(darkSteelMat, evoLevel));
  }

  // ===== AWM BLACK HOLE (AGUJERO NEGRO) SPECIAL EVOLUTIVE MODEL =====
  if (weaponId === 'awm' && skin?.id === 'skin_awm_agujero_negro') {
    return finishShadows(buildBlackHoleAwmEvoMesh(evoLevel));
  }

  // ===== AK-47 ESCARCHA NAVIDEÑA (NAVIDAD) SPECIAL EVOLUTIVE MODEL =====
  if (weaponId === 'ak47' && skin?.id === 'skin_ak47_navidad_evo') {
    return finishShadows(buildChristmasAk47EvoMesh(evoLevel));
  }

  // ===== ALL OTHER FIREARMS (ARCHETYPE-SPECIFIC SILHOUETTES) =====
  const isBullpup = weaponId === 'groza' || weaponId === 'famas' || weaponId === 'aug' || weaponId === 'p90';
  const isLmg = def.category === 'LMG';
  const isSniper = def.category === 'SR';
  const isMarksman = def.category === 'MARKSMAN';
  const isShotgun = def.category === 'SG';
  const isSmg = def.category === 'SMG';
  const hasWoodFurniture =
    weaponId === 'ak47' ||
    weaponId === 'm1887' ||
    weaponId === 'kar98k' ||
    weaponId === 'sks' ||
    weaponId === 'svd' ||
    weaponId === 'thompson' ||
    weaponId === 'm14' ||
    weaponId === 'vss';

  const lengthScale =
    weaponId === 'm82b'
      ? 1.54
      : isSniper || isMarksman
        ? 1.32
        : isLmg
          ? 1.24
          : isShotgun
            ? 1.04
            : isSmg
              ? weaponId === 'mac10' || weaponId === 'vector'
                ? 0.72
                : 0.84
              : 1.0;

  const recW = isLmg ? 0.105 : weaponId === 'm82b' ? 0.095 : isSmg ? 0.068 : 0.076;
  const recH = isLmg ? 0.135 : weaponId === 'p90' ? 0.125 : 0.11;
  const recLen = (isBullpup ? 0.42 : 0.36) * lengthScale;
  const recZ = isBullpup ? 0.08 : 0.14 * lengthScale;

  // Receiver
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(recW, recH, recLen), bodyMat);
  receiver.position.set(0, 0.045, recZ);
  group.add(receiver);

  // Decorative skin rail/stripe along receiver
  if (skin) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(recW + 0.01, 0.024, recLen * 0.78),
      accentMat
    );
    rail.position.set(0, 0.08, recZ + 0.01);
    group.add(rail);
  }

  // Handguard / Forend
  if (isSniper || isMarksman || def.category === 'AR' || isLmg) {
    const hgMat = hasWoodFurniture && !skin ? woodMat : skin ? accentMat : polymerMat;
    const hg = new THREE.Mesh(
      new THREE.BoxGeometry(recW * 0.88, recH * 0.76, 0.24 * lengthScale),
      hgMat
    );
    hg.position.set(0, 0.045, recZ + recLen * 0.5 + 0.1 * lengthScale);
    group.add(hg);
  }

  // Barrel(s) & Suppressors / Muzzle Brakes
  const barrelLen =
    weaponId === 'vss' || weaponId === 'vsk94' || weaponId === 'mac10' || weaponId === 'groza'
      ? 0.36 * lengthScale
      : 0.44 * lengthScale;
  const barrelRadius =
    weaponId === 'vss' || weaponId === 'vsk94' || weaponId === 'mac10' || weaponId === 'groza'
      ? 0.032
      : weaponId === 'm82b'
        ? 0.025
        : 0.018;
  const barrelZ = recZ + recLen * 0.5 + barrelLen * 0.46;

  if (weaponId === 'trogon') {
    // Triple barrel cluster
    [
      [0, 0.08],
      [-0.02, 0.045],
      [0.02, 0.045],
    ].forEach(([bx, by]) => {
      const tb = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.42, 8), darkSteelMat);
      tb.rotation.x = Math.PI / 2;
      tb.position.set(bx, by, 0.44);
      group.add(tb);
    });
  } else {
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius, barrelRadius * 1.08, barrelLen, 12),
      skin ? bodyMat : darkSteelMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.065, barrelZ);
    group.add(barrel);

    // Double barrel / Underbarrel tube for shotguns
    if (weaponId === 'm1887' || weaponId === 'm1014' || weaponId === 'spas12') {
      const tube = new THREE.Mesh(
        new THREE.CylinderGeometry(0.017, 0.018, barrelLen * 0.9, 10),
        weaponId === 'm1887' && !skin ? darkSteelMat : polymerMat
      );
      tube.rotation.x = Math.PI / 2;
      tube.position.set(0, 0.03, barrelZ - 0.02);
      group.add(tube);

      if (weaponId === 'm1014' || weaponId === 'spas12') {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.054, 0.18), polymerMat);
        pump.position.set(0, 0.022, 0.34);
        group.add(pump);
      }
    }
  }

  // Charge Buster glowing energy fins
  if (weaponId === 'charge_buster') {
    const finMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 0.78,
      roughness: 0.2,
    });
    const topFin = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.028, 0.34), finMat);
    topFin.position.set(0, 0.11, 0.38);
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.048, 0.18), finMat);
    core.position.set(0, 0.045, 0.22);
    group.add(topFin, core);
  }

  // M82B oversized anti-materiel muzzle brake + carry handle
  if (weaponId === 'm82b') {
    const brake = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.056, 0.11), accentMat);
    brake.position.set(0, 0.065, barrelZ + barrelLen * 0.52);
    const carry = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.035, 0.16), darkSteelMat);
    carry.position.set(0, 0.12, 0.24);
    group.add(brake, carry);
  }

  // Glowing muzzle ring for skinned guns
  if (skin) {
    const muzzleBand = new THREE.Mesh(
      new THREE.CylinderGeometry(barrelRadius + 0.006, barrelRadius + 0.006, 0.05, 10),
      accentMat
    );
    muzzleBand.rotation.x = Math.PI / 2;
    muzzleBand.position.set(0, 0.065, barrelZ + barrelLen * 0.42);
    group.add(muzzleBand);
  }

  // Stock
  if (weaponId !== 'mac10') {
    const stockMat = skin ? bodyMat : hasWoodFurniture ? woodMat : polymerMat;
    if (isBullpup) {
      const buttPad = new THREE.Mesh(new THREE.BoxGeometry(recW * 0.92, 0.13, 0.08), stockMat);
      buttPad.position.set(0, 0.03, -0.15);
      group.add(buttPad);
    } else if (weaponId === 'mp40' || weaponId === 'ump' || weaponId === 'vector' || weaponId === 'g36') {
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.025, 0.24), darkSteelMat);
      topBar.position.set(0, 0.06, -0.15);
      const butt = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.1, 0.035), polymerMat);
      butt.position.set(0, 0.02, -0.26);
      group.add(topBar, butt);
    } else if (weaponId === 'spas12') {
      // Iconic over-folding top stock hook
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.018, 0.34), darkSteelMat);
      topBar.position.set(0, 0.115, 0.05);
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.022), darkSteelMat);
      hook.position.set(0, 0.145, -0.11);
      group.add(topBar, hook);
    } else {
      const stock = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.105, 0.25), stockMat);
      stock.position.set(0, 0.02, -0.15);
      group.add(stock);
    }
  }

  // Grip (plus foregrip on Thompson / AUG / Vector)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.13, 0.058), polymerMat);
  grip.rotation.x = 0.28;
  grip.position.set(0, -0.05, isBullpup ? 0.06 : 0.02);
  group.add(grip);

  if (weaponId === 'thompson' || weaponId === 'aug' || weaponId === 'trogon') {
    const foregrip = new THREE.Mesh(
      new THREE.BoxGeometry(0.038, 0.1, 0.042),
      weaponId === 'thompson' && !skin ? woodMat : polymerMat
    );
    foregrip.rotation.x = 0.12;
    foregrip.position.set(0, -0.04, 0.28);
    group.add(foregrip);
  }

  // Magazines (authentic FF shapes)
  if (weaponId === 'thompson') {
    // Circular Drum Magazine
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.052, 16), darkSteelMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0, -0.05, 0.19);
    group.add(drum);
  } else if (weaponId === 'bizon') {
    // Cylindrical Helical Underbarrel Magazine
    const helical = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.28, 12), accentMat);
    helical.rotation.x = Math.PI / 2;
    helical.position.set(0, -0.015, 0.27);
    group.add(helical);
  } else if (weaponId === 'p90') {
    // Horizontal Top Translucent Magazine
    const topMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.27), accentMat);
    topMag.position.set(0, 0.118, 0.11);
    group.add(topMag);
  } else if (isLmg) {
    // Heavy Box / Belt Ammo Pouch
    const ammoBox = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.14, 0.13), accentMat);
    ammoBox.position.set(weaponId === 'kord' ? 0.05 : 0, -0.07, 0.21);
    group.add(ammoBox);
  } else if (weaponId !== 'm1887' && weaponId !== 'm1014' && weaponId !== 'spas12') {
    const magZ = isBullpup ? -0.06 : weaponId === 'mag7' || weaponId === 'mac10' ? 0.02 : 0.19;
    const magH =
      weaponId === 'mp40' || weaponId === 'ump' || weaponId === 'vector' || weaponId === 'mac10'
        ? 0.22
        : weaponId === 'm82b'
          ? 0.15
          : isSniper
            ? 0.11
            : 0.17;
    const magW = weaponId === 'm82b' ? 0.056 : 0.042;
    const magD = weaponId === 'm82b' ? 0.11 : 0.064;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(magW, magH, magD), accentMat);
    mag.rotation.x =
      weaponId === 'ak47' || weaponId === 'an94' || weaponId === 'mp5'
        ? -0.34
        : weaponId === 'vector' || weaponId === 'mp40'
          ? 0.12
          : -0.15;
    mag.position.set(0, -0.08, magZ);
    group.add(mag);
  }

  // Carry handles (FAMAS, G36, M249)
  if (weaponId === 'famas' || weaponId === 'g36' || weaponId === 'm249') {
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.042, 0.22), darkSteelMat);
    bridge.position.set(0, 0.125, 0.14);
    group.add(bridge);
  }

  // Bipods on LMGs & Snipers
  if (isLmg || isSniper) {
    [-0.032, 0.032].forEach((bx) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.22, 6), darkSteelMat);
      leg.rotation.x = Math.PI / 2 - 0.15;
      leg.position.set(bx, -0.005, 0.36 * lengthScale);
      group.add(leg);
    });
  }

  // Optic / Scope (uses explicitly attached scope or Free Fire built-in default optic)
  const scopeY =
    weaponId === 'famas' || weaponId === 'g36' || weaponId === 'm249'
      ? 0.168
      : def.category === 'PISTOL'
        ? 0.125
        : 0.138;
  const scopeZ = def.category === 'PISTOL' ? 0.08 : 0.14;
  attachResolvedOptic(scopeY, scopeZ, def.category === 'PISTOL' ? 0.74 : 0.94);

  return finishShadows();
}

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  weaponSocket: THREE.Group;
  emoteMp40Group: THREE.Group;
  emoteAwmGroup: THREE.Group;
  chromaticVfxGroup: THREE.Group;
  blackHoleVfxGroup: THREE.Group;
  parachuteGroup: THREE.Group;
  skyboardGroup: THREE.Group;
  vestMesh: THREE.Mesh;
  helmetMesh: THREE.Mesh;
  angelWings: THREE.Group;
  hitBodyMesh: THREE.Mesh;
  hitHeadMesh: THREE.Mesh;
}

/**
 * Composite 10+ part articulated Survivor rig grounded at y = 0 (bottom-center pivot)
 */
export function buildCharacterRig(
  charDef: CharacterDef,
  weaponId: WeaponId,
  isEnemyBot = false,
  equippedCosmetics?: EquippedCosmetics,
  equippedWeaponSkins?: EquippedWeaponSkins
): CharacterRig {
  const root = new THREE.Group();

  const findItem = (id?: string | null) =>
    id ? COSMETIC_ITEMS.find((item) => item.id === id) : undefined;

  const shirtItem = isEnemyBot ? undefined : findItem(equippedCosmetics?.shirt);
  const pantsItem = isEnemyBot ? undefined : findItem(equippedCosmetics?.pants);
  const shoesItem = isEnemyBot ? undefined : findItem(equippedCosmetics?.shoes);
  const maskItem = isEnemyBot ? undefined : findItem(equippedCosmetics?.mask);
  const backpackItem = isEnemyBot ? undefined : findItem(equippedCosmetics?.backpack);
  const parachuteItem = isEnemyBot ? undefined : findItem(equippedCosmetics?.parachute);
  const boardItem = isEnemyBot ? undefined : findItem(equippedCosmetics?.board);

  const usePhotoHeroLook = !isEnemyBot;
  const clothColor = shirtItem?.color ?? (usePhotoHeroLook ? '#111319' : charDef.primaryColor);
  const pantsColor = pantsItem?.color ?? (usePhotoHeroLook ? '#252933' : charDef.secondaryColor);
  const skinColor = usePhotoHeroLook && charDef.id === 'kelly' ? '#d99e79' : charDef.skinColor;
  const bootColor = shoesItem?.color ?? (usePhotoHeroLook ? '#3d2b22' : '#14171d');
  const accentColor = shirtItem?.accentColor ?? (usePhotoHeroLook ? '#eab308' : charDef.accentColor);

  const clothMat = new THREE.MeshStandardMaterial({
    color: clothColor,
    roughness: 0.78,
    metalness: 0.08,
  });
  const hoodTrimMat = new THREE.MeshStandardMaterial({
    color: shirtItem ? clothColor : '#171a22',
    roughness: 0.74,
    metalness: 0.1,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: pantsColor,
    roughness: 0.86,
    metalness: 0.04,
  });
  const cargoPocketMat = new THREE.MeshStandardMaterial({
    color: pantsItem?.accentColor ?? '#1b1e26',
    roughness: 0.8,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: skinColor,
    roughness: 0.62,
    metalness: 0.02,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: bootColor,
    roughness: 0.58,
    metalness: 0.1,
  });
  const bootSoleWeltMat = new THREE.MeshStandardMaterial({
    color: shoesItem?.accentColor ?? '#b7a48e',
    roughness: 0.72,
    metalness: 0.05,
  });
  const bootTreadMat = new THREE.MeshStandardMaterial({
    color: '#221a16',
    roughness: 0.85,
    metalness: 0.06,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.24,
    metalness: 0.82,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: '#eab308',
    roughness: 0.22,
    metalness: 0.86,
    emissive: '#854d0e',
    emissiveIntensity: 0.14,
  });

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.9;
  root.add(bodyPivot);

  // Pelvis & Tactical Belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.15, 0.23), pantsMat);
  pelvis.position.y = -0.045;
  const belt = new THREE.Mesh(
    new THREE.BoxGeometry(0.425, 0.052, 0.245),
    new THREE.MeshStandardMaterial({ color: '#13151b', roughness: 0.55, metalness: 0.25 })
  );
  belt.position.y = 0.02;
  const buckle = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.045, 0.025),
    new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.3, metalness: 0.8 })
  );
  buckle.position.set(0, 0.02, 0.125);
  bodyPivot.add(pelvis, belt, buckle);

  // Athletic Tapered Torso (Sleeveless Black Zip Hoodie Vest)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.44, 0.255), clothMat);
  torso.position.y = 0.31;
  const lowerTorso = new THREE.Mesh(new THREE.BoxGeometry(0.415, 0.14, 0.235), clothMat);
  lowerTorso.position.y = 0.095;
  bodyPivot.add(torso, lowerTorso);

  if (usePhotoHeroLook && !shirtItem) {
    // Open collar skin chest V-notch
    const chestSkin = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.04), skinMat);
    chestSkin.position.set(0, 0.51, 0.114);
    chestSkin.rotation.z = Math.PI / 4;
    chestSkin.scale.set(0.85, 0.85, 1);

    // Folded Hoodie Collar & Draped Back Hood
    const hoodCollar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.26), hoodTrimMat);
    hoodCollar.position.set(0, 0.54, -0.015);
    const hoodBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.12), hoodTrimMat);
    hoodBack.rotation.x = 0.28;
    hoodBack.position.set(0, 0.49, -0.14);

    // Center Vertical Gold Zipper
    const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.44, 0.015), goldTrimMat);
    zipper.position.set(0, 0.245, 0.129);

    // Gold Braided Hood Drawstrings
    const cordL = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 6), goldTrimMat);
    cordL.position.set(-0.056, 0.445, 0.135);
    cordL.rotation.z = -0.12;
    const cordR = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.16, 6), goldTrimMat);
    cordR.position.set(0.056, 0.445, 0.135);
    cordR.rotation.z = 0.12;

    // Stylized Gold "F" Chest Emblem (viewer's right / character's left chest)
    const fGroup = new THREE.Group();
    fGroup.position.set(0.105, 0.365, 0.132);
    const fSpine = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.092, 0.01), goldTrimMat);
    fSpine.rotation.z = -0.22;
    const fTopBar = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.018, 0.01), goldTrimMat);
    fTopBar.position.set(0.024, 0.036, 0);
    fTopBar.rotation.z = 0.08;
    const fMidBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.01), goldTrimMat);
    fMidBar.position.set(0.016, 0.004, 0);
    fMidBar.rotation.z = 0.08;
    fGroup.add(fSpine, fTopBar, fMidBar);

    // Angled Gold Waist Pocket Trims
    const pocketL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.105, 0.012), goldTrimMat);
    pocketL.position.set(-0.135, 0.12, 0.128);
    pocketL.rotation.z = -0.42;
    const pocketR = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.105, 0.012), goldTrimMat);
    pocketR.position.set(0.135, 0.12, 0.128);
    pocketR.rotation.z = 0.42;

    bodyPivot.add(chestSkin, hoodCollar, hoodBack, zipper, cordL, cordR, fGroup, pocketL, pocketR);
  } else if (shirtItem) {
    const emblem = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.16, 0.03),
      new THREE.MeshStandardMaterial({
        color: shirtItem.accentColor ?? '#f59e0b',
        emissive: shirtItem.accentColor ?? '#f59e0b',
        emissiveIntensity: 0.35,
        roughness: 0.3,
      })
    );
    emblem.position.set(0, 0.33, 0.135);
    bodyPivot.add(emblem);
  }

  // Tactical Vest (only shown in combat when vest armor is picked up)
  const vestMat = new THREE.MeshStandardMaterial({
    color: '#262f3d',
    roughness: 0.45,
    metalness: 0.4,
  });
  const vestMesh = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.3), vestMat);
  vestMesh.position.y = 0.31;
  vestMesh.visible = isEnemyBot;
  bodyPivot.add(vestMesh);

  // Backpack / Bolo (shown if equipped or bot)
  const packMat = new THREE.MeshStandardMaterial({
    color: backpackItem?.color ?? shoesItem?.color ?? '#14171d',
    roughness: 0.45,
    metalness: 0.25,
  });
  const packAccentMat = new THREE.MeshStandardMaterial({
    color: backpackItem?.accentColor ?? shirtItem?.accentColor ?? accentColor,
    roughness: 0.32,
    metalness: 0.65,
  });
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.14), packMat);
  pack.position.set(0, 0.29, -0.2);
  const packTrim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.15), packAccentMat);
  packTrim.position.set(0, 0.4, -0.2);
  if (!isEnemyBot && !backpackItem) {
    pack.visible = false;
    packTrim.visible = false;
  }
  bodyPivot.add(pack, packTrim);

  // Legs (Dark Charcoal Cargo Pants + Thigh Utility Pouches + Tall Brown Lace-Up Combat Boots)
  const makeLeg = (xOffset: number, isViewerRightLeg: boolean) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(xOffset, -0.06, 0);

    // Sculpted athletic thigh & tucked knee/calf
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.078, 0.39, 10), pantsMat);
    thigh.position.y = -0.19;
    const knee = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.18, 10), pantsMat);
    knee.position.y = -0.45;
    legGroup.add(thigh, knee);

    // Cargo Thigh Pockets
    if (isViewerRightLeg) {
      // Twin stacked utility pouches on outer thigh (matches photo)
      const pouchA = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.135, 0.095), cargoPocketMat);
      pouchA.position.set(0.088, -0.17, 0.015);
      const pouchAFlap = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.032, 0.098), pantsMat);
      pouchAFlap.position.set(0.088, -0.112, 0.015);
      const pouchB = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.11, 0.06), cargoPocketMat);
      pouchB.position.set(0.082, -0.18, -0.068);
      legGroup.add(pouchA, pouchAFlap, pouchB);
    } else {
      const pouchL = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.13, 0.095), cargoPocketMat);
      pouchL.position.set(-0.086, -0.17, 0.005);
      legGroup.add(pouchL);
    }

    // Tall Mid-Calf Combat Boot
    const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.068, 0.28, 10), bootMat);
    bootShaft.position.y = -0.62;
    const bootCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.078, 0.042, 10), bootMat);
    bootCollar.position.y = -0.49;

    // Front Boot Tongue & Lace Rungs
    const laceTongue = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.24, 0.02), bootTreadMat);
    laceTongue.position.set(0, -0.63, 0.066);
    legGroup.add(bootShaft, bootCollar, laceTongue);

    for (let li = 0; li < 4; li++) {
      const lace = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.012, 0.024), bootTreadMat);
      lace.position.set(0, -0.54 - li * 0.048, 0.072);
      legGroup.add(lace);
    }

    // Boot Foot, Light Welt Trim & Rugged Tread Sole (bottom flush at y = 0 in root space)
    const bootFoot = new THREE.Mesh(new THREE.BoxGeometry(0.142, 0.092, 0.235), bootMat);
    bootFoot.position.set(0, -0.755, 0.032);
    const bootToe = new THREE.Mesh(
      new THREE.SphereGeometry(0.071, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      bootMat
    );
    bootToe.rotation.x = Math.PI / 2;
    bootToe.scale.set(1, 0.85, 0.72);
    bootToe.position.set(0, -0.768, 0.135);

    const soleWelt = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.02, 0.255), bootSoleWeltMat);
    soleWelt.position.set(0, -0.804, 0.035);
    const treadSole = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.026, 0.262), bootTreadMat);
    treadSole.position.set(0, -0.827, 0.035);

    legGroup.add(bootFoot, bootToe, soleWelt, treadSole);
    return legGroup;
  };
  const leftLeg = makeLeg(-0.125, false);
  const rightLeg = makeLeg(0.125, true);
  bodyPivot.add(leftLeg, rightLeg);

  // Head Group (Neck + Sculpted Face + Beard/Mustache + Parted Long Brown Hair w/ Blue-Silver Highlights)
  const head = new THREE.Group();
  head.position.set(0, 0.62, 0);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.16, 12), skinMat);
  neck.position.y = -0.01;
  head.add(neck);

  const cranium = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.225, 0.235), skinMat);
  cranium.position.y = 0.155;
  const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.085, 0.205), skinMat);
  jaw.position.set(0, 0.065, 0.008);

  // Ears
  [-0.12, 0.12].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.065, 0.04), skinMat);
    ear.position.set(ex, 0.145, -0.005);
    head.add(ear);
  });

  // Nose
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.055, 0.035), skinMat);
  nose.position.set(0, 0.14, 0.122);
  head.add(cranium, jaw, nose);

  const hairColorVal = usePhotoHeroLook && charDef.id === 'kelly' ? '#2a1913' : charDef.hairColor;
  const hairMat = new THREE.MeshStandardMaterial({
    color: hairColorVal,
    roughness: 0.84,
    metalness: 0.06,
  });
  const streakMat = new THREE.MeshStandardMaterial({
    color: '#6b94c9',
    roughness: 0.45,
    metalness: 0.28,
  });
  const beardMat = new THREE.MeshStandardMaterial({
    color: '#22140f',
    roughness: 0.92,
    metalness: 0.02,
  });

  if (usePhotoHeroLook) {
    // Detailed Eyes & Eyebrows (replaces old robot visor)
    const scleraMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', roughness: 0.3 });
    const irisMat = new THREE.MeshStandardMaterial({ color: '#2b1d16', roughness: 0.2 });
    const browMat = new THREE.MeshStandardMaterial({ color: '#231510', roughness: 0.88 });

    [-1, 1].forEach((side) => {
      const sclera = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.02, 0.012), scleraMat);
      sclera.position.set(side * 0.052, 0.168, 0.118);
      const iris = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.019, 0.014), irisMat);
      iris.position.set(side * 0.05, 0.168, 0.12);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.015, 0.018), browMat);
      brow.position.set(side * 0.052, 0.19, 0.122);
      brow.rotation.z = side * -0.09;
      head.add(sclera, iris, brow);
    });

    // Mustache & Full Short Beard framing jaw/chin
    const mustache = new THREE.Mesh(new THREE.BoxGeometry(0.086, 0.018, 0.022), beardMat);
    mustache.position.set(0, 0.096, 0.121);
    const chinBeard = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.052, 0.036), beardMat);
    chinBeard.position.set(0, 0.052, 0.106);
    const underJawBeard = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.036, 0.165), beardMat);
    underJawBeard.position.set(0, 0.038, 0.018);
    [-1, 1].forEach((side) => {
      const cheekBeard = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.088, 0.135), beardMat);
      cheekBeard.position.set(side * 0.096, 0.082, 0.038);
      head.add(cheekBeard);
    });
    head.add(mustache, chinBeard, underJawBeard);

    // Center-Parted Shoulder-Length Hair with Wispy Side Locks & Blue-Silver Highlights
    [-1, 1].forEach((side) => {
      const crownPart = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.075, 0.255), hairMat);
      crownPart.position.set(side * 0.068, 0.275, -0.008);
      crownPart.rotation.z = side * -0.16;
      head.add(crownPart);

      const sideCurtain = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.24, 0.145), hairMat);
      sideCurtain.position.set(side * 0.13, 0.155, 0.005);
      sideCurtain.rotation.z = side * 0.09;
      head.add(sideCurtain);

      const frontLock = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.055), hairMat);
      frontLock.position.set(side * 0.112, 0.145, 0.078);
      frontLock.rotation.z = side * 0.11;
      head.add(frontLock);

      // Subtle cool silver-blue temple highlight strands (as in photo)
      const templeStreak = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.17, 0.028), streakMat);
      templeStreak.position.set(side * 0.108, 0.165, 0.098);
      templeStreak.rotation.z = side * 0.1;
      head.add(templeStreak);
    });

    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.245, 0.085), hairMat);
    backHair.position.set(0, 0.145, -0.112);
    const napeStrands = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.115, 0.065), hairMat);
    napeStrands.position.set(0, 0.01, -0.105);
    napeStrands.rotation.x = 0.14;
    head.add(backHair, napeStrands);
  } else {
    const hair = new THREE.Mesh(new THREE.BoxGeometry(0.255, 0.1, 0.255), hairMat);
    hair.position.set(0, 0.27, -0.01);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.05), accentMat);
    visor.position.set(0, 0.17, 0.118);
    head.add(hair, visor);
  }

  // Tactical Helmet (hidden by default unless equipped in match or bot)
  const helmetMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.32, metalness: 0.68 })
  );
  helmetMesh.position.set(0, 0.165, 0);
  helmetMesh.visible = isEnemyBot;
  head.add(helmetMesh);

  if (maskItem) {
    const maskMat = new THREE.MeshStandardMaterial({
      color: maskItem.color,
      roughness: 0.35,
      metalness: 0.18,
    });
    const maskAccentMat = new THREE.MeshStandardMaterial({
      color: maskItem.accentColor ?? '#ef4444',
      emissive: maskItem.accentColor ?? '#ef4444',
      emissiveIntensity: maskItem.id === 'mask_cyber' ? 0.8 : 0.2,
      roughness: 0.3,
    });
    const maskPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.045), maskMat);
    maskPlate.position.set(0, 0.135, 0.135);
    head.add(maskPlate);

    [-0.055, 0.055].forEach((mx) => {
      const mark = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.028, 0.018), maskAccentMat);
      mark.position.set(mx, 0.165, 0.158);
      head.add(mark);
    });

    if (maskItem.id === 'mask_kitsune' || maskItem.id === 'mask_oni') {
      [-0.085, 0.085].forEach((ex) => {
        const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.105, 4), maskMat);
        ear.position.set(ex, 0.33, 0.04);
        head.add(ear);
      });
    }
  }

  bodyPivot.add(head);

  // Arms (Muscular bare arms for sleeveless hoodie look, or sleeved when a store jacket is equipped)
  const makeArm = (xOffset: number) => {
    const armGroup = new THREE.Group();
    armGroup.position.set(xOffset, 0.49, 0);

    const hasSleevedShirt = isEnemyBot || Boolean(shirtItem);
    if (!hasSleevedShirt) {
      // Sleeveless black hoodie shoulder armhole trim
      const armholeCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.07, 0.055, 10),
        hoodTrimMat
      );
      armholeCuff.position.y = -0.015;
      armGroup.add(armholeCuff);
    }

    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068, 0.058, 0.29, 10),
      hasSleevedShirt ? clothMat : skinMat
    );
    upper.position.y = -0.145;

    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.056, 0.044, 0.26, 10),
      skinMat
    );
    forearm.position.y = -0.39;

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.09, 0.086), skinMat);
    hand.position.y = -0.525;

    armGroup.add(upper, forearm, hand);
    return armGroup;
  };
  const leftArm = makeArm(-0.305);
  const rightArm = makeArm(0.305);
  bodyPivot.add(leftArm, rightArm);

  // Weapon Socket on Right Hand
  const weaponSocket = new THREE.Group();
  weaponSocket.position.set(0, -0.52, 0.12);
  weaponSocket.rotation.x = Math.PI / 2;
  const activeSkinId = isEnemyBot ? undefined : equippedWeaponSkins?.[weaponId];
  const activeSkin = activeSkinId
    ? WEAPON_SKINS.find((s) => s.id === activeSkinId && s.weaponId === weaponId)
    : undefined;
  weaponSocket.add(buildWeaponMesh(weaponId, activeSkin));
  rightArm.add(weaponSocket);

  // Dedicated MP40 Cromática prop for the cromatico_mp40 emote
  const emoteMp40Group = new THREE.Group();
  emoteMp40Group.position.set(0, -0.52, 0.12);
  emoteMp40Group.rotation.x = Math.PI / 2;
  if (!isEnemyBot) {
    const cromaticSkin = WEAPON_SKINS.find((s) => s.id === 'skin_mp40_cromatica');
    emoteMp40Group.add(buildWeaponMesh('mp40', cromaticSkin));
  }
  emoteMp40Group.visible = false;
  rightArm.add(emoteMp40Group);

  // Dedicated AWM Agujero Negro prop for the abismo_cosmico_awm emote
  const emoteAwmGroup = new THREE.Group();
  emoteAwmGroup.position.set(0, -0.52, 0.12);
  emoteAwmGroup.rotation.x = Math.PI / 2;
  if (!isEnemyBot) {
    const blackHoleSkin = WEAPON_SKINS.find((s) => s.id === 'skin_awm_agujero_negro');
    emoteAwmGroup.add(buildWeaponMesh('awm', blackHoleSkin));
  }
  emoteAwmGroup.visible = false;
  rightArm.add(emoteAwmGroup);

  // Parachute Canopy & Harness (shown during parachute phase)
  const parachuteGroup = new THREE.Group();
  parachuteGroup.position.set(0, 2.35, -0.1);
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(2.1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({
      color: parachuteItem?.color ?? charDef.accentColor,
      roughness: 0.6,
      side: THREE.DoubleSide,
    })
  );
  canopy.scale.set(1.2, 0.68, 0.9);
  const canopyStripe = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 0.12, 0.45),
    new THREE.MeshStandardMaterial({
      color: parachuteItem?.accentColor ?? '#ffffff',
      roughness: 0.4,
    })
  );
  canopyStripe.position.set(0, 1.38, 0);
  const cordMat = new THREE.MeshBasicMaterial({ color: '#e2e8f0' });
  const cordOffsets = [
    [-1.4, -0.1, 0.6],
    [1.4, -0.1, 0.6],
    [-1.4, -0.1, -0.6],
    [1.4, -0.1, -0.6],
  ];
  for (const [cx, cy, cz] of cordOffsets) {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.1, 4), cordMat);
    cord.position.set(cx * 0.5, -1.0 + cy * 0.5, cz * 0.5);
    cord.lookAt(0, -1.8, 0);
    cord.rotateX(Math.PI / 2);
    parachuteGroup.add(cord);
  }
  parachuteGroup.add(canopy, canopyStripe);
  parachuteGroup.visible = false;
  bodyPivot.add(parachuteGroup);

  // Skydive Board / Tabla (always available for skydiving drop like Free Fire)
  const skyboardGroup = new THREE.Group();
  skyboardGroup.position.set(0, -0.92, 0.04);
  const boardColor = boardItem?.color ?? (isEnemyBot ? '#1e293b' : '#0f172a');
  const boardAccent = boardItem?.accentColor ?? (isEnemyBot ? charDef.accentColor : '#f59e0b');
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.055, 1.66),
    new THREE.MeshStandardMaterial({
      color: boardColor,
      roughness: 0.34,
      metalness: 0.48,
    })
  );
  const noseTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.23, 0.32, 4),
    new THREE.MeshStandardMaterial({
      color: boardColor,
      roughness: 0.32,
      metalness: 0.5,
    })
  );
  noseTip.rotation.x = Math.PI / 2;
  noseTip.rotation.y = Math.PI / 4;
  noseTip.scale.set(1, 1, 0.18);
  noseTip.position.set(0, 0, 0.94);
  const finStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.072, 1.52),
    new THREE.MeshStandardMaterial({
      color: boardAccent,
      emissive: boardAccent,
      emissiveIntensity: 0.32,
      roughness: 0.25,
    })
  );
  const thrusterGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.045, 0.08),
    new THREE.MeshBasicMaterial({ color: boardAccent })
  );
  thrusterGlow.position.set(0, 0, -0.84);
  skyboardGroup.add(deck, noseTip, finStripe, thrusterGlow);
  skyboardGroup.visible = false;
  bodyPivot.add(skyboardGroup);

  // Ascenso Angelical Wings (shown in Luck Royale & when unlocked)
  const angelWings = new THREE.Group();
  angelWings.position.set(0, 0.44, -0.24);
  const wingFeatherMat = new THREE.MeshStandardMaterial({
    color: '#e2e8f0',
    emissive: '#f59e0b',
    emissiveIntensity: 0.22,
    roughness: 0.35,
    metalness: 0.25,
  });
  const wingGoldMat = new THREE.MeshStandardMaterial({
    color: '#fbbf24',
    emissive: '#d97706',
    emissiveIntensity: 0.3,
    roughness: 0.28,
    metalness: 0.72,
  });
  [-1, 1].forEach((side) => {
    const wingSide = new THREE.Group();
    wingSide.position.set(side * 0.14, 0, 0);
    wingSide.rotation.z = side * -0.32;
    wingSide.rotation.y = side * -0.22;

    const mainSpan = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.06), wingFeatherMat);
    mainSpan.position.set(side * 0.22, 0.56, 0);
    mainSpan.rotation.z = side * -0.24;

    const midFeather = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.76, 0.05), wingFeatherMat);
    midFeather.position.set(side * 0.34, 0.32, -0.02);
    midFeather.rotation.z = side * -0.45;

    const lowFeather = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.48, 0.04), wingGoldMat);
    lowFeather.position.set(side * 0.24, 0.1, 0.01);
    lowFeather.rotation.z = side * -0.58;

    wingSide.add(mainSpan, midFeather, lowFeather);
    angelWings.add(wingSide);
  });
  angelWings.visible = false;
  bodyPivot.add(angelWings);

  // Invisible simplified raycast hitboxes for fast & accurate body vs headshot detection
  const hitBodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 1.38, 0.55),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitBodyMesh.position.set(0, -0.1, 0);
  bodyPivot.add(hitBodyMesh);

  const hitHeadMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitHeadMesh.position.set(0, 0.16, 0);
  head.add(hitHeadMesh);

  // Chromatic VFX Group for cromatico_mp40 emote (floor ring, energy ribbons & starburst rays)
  const chromaticVfxGroup = new THREE.Group();
  if (!isEnemyBot) {
    const floorRingMat = new THREE.MeshBasicMaterial({
      color: '#2dd4bf',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const floorRing = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.032, 8, 40), floorRingMat);
    floorRing.name = 'floorRing';
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.y = 0.04;

    const floorDiscMat = new THREE.MeshBasicMaterial({
      color: '#d946ef',
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const floorDisc = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.93, 36), floorDiscMat);
    floorDisc.name = 'floorDisc';
    floorDisc.rotation.x = -Math.PI / 2;
    floorDisc.position.y = 0.03;

    const arcMat = new THREE.MeshBasicMaterial({
      color: '#38bdf8',
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const sweepArc = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.025, 6, 36, Math.PI * 1.15),
      arcMat
    );
    sweepArc.name = 'sweepArc';
    sweepArc.position.y = 0.88;
    sweepArc.rotation.x = 0.45;

    const starburstGroup = new THREE.Group();
    starburstGroup.name = 'starburst';
    starburstGroup.position.set(0, 1.32, -0.18);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#e879f9',
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamAngles = [0.4, -0.45, 1.15, -1.15, 2.2, -2.2];
    for (const ang of beamAngles) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.65, 4), beamMat);
      beam.position.set(Math.sin(ang) * 0.75, Math.cos(ang) * 0.75, 0);
      beam.rotation.z = -ang;
      starburstGroup.add(beam);
    }

    const floorRune = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 2.6),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture('prism'),
        color: '#67e8f9',
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    floorRune.name = 'floorRune';
    floorRune.rotation.x = -Math.PI / 2;
    floorRune.position.y = 0.045;

    const prismPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 1.02, 3.4, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.2,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    prismPillar.name = 'prismPillar';
    prismPillar.position.y = 1.7;

    const prismShards = new THREE.Group();
    prismShards.name = 'prismShards';
    const shardGeo = new THREE.OctahedronGeometry(0.085, 0);
    const shardPalette = ['#22d3ee', '#e879f9', '#f0abfc', '#38bdf8'];
    for (let i = 0; i < 8; i++) {
      const sh = new THREE.Mesh(
        shardGeo,
        new THREE.MeshBasicMaterial({
          color: shardPalette[i % shardPalette.length],
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sh.scale.set(0.55, 1.55, 0.55);
      const a = (i / 8) * Math.PI * 2;
      sh.position.set(Math.cos(a) * 0.92, 0.4 + (i % 4) * 0.42, Math.sin(a) * 0.92);
      prismShards.add(sh);
    }

    floorRingMat.blending = THREE.AdditiveBlending;
    arcMat.blending = THREE.AdditiveBlending;
    beamMat.blending = THREE.AdditiveBlending;
    chromaticVfxGroup.add(floorRing, floorDisc, floorRune, prismPillar, prismShards, sweepArc, starburstGroup);
    chromaticVfxGroup.traverse((child) => {
      child.userData.noShadow = true;
    });
  }
  chromaticVfxGroup.visible = false;
  root.add(chromaticVfxGroup);

  // Black Hole Cosmic Rift VFX Group for abismo_cosmico_awm emote
  const blackHoleVfxGroup = new THREE.Group();
  if (!isEnemyBot) {
    const bhGroundRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.036, 8, 42),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    bhGroundRing.name = 'bhGroundRing';
    bhGroundRing.rotation.x = Math.PI / 2;
    bhGroundRing.position.y = 0.04;

    const bhGroundDisc = new THREE.Mesh(
      new THREE.RingGeometry(0.45, 1.02, 36),
      new THREE.MeshBasicMaterial({
        color: '#581c87',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    bhGroundDisc.name = 'bhGroundDisc';
    bhGroundDisc.rotation.x = -Math.PI / 2;
    bhGroundDisc.position.y = 0.03;

    const bhRiftCore = new THREE.Group();
    bhRiftCore.name = 'bhRiftCore';
    bhRiftCore.position.set(0, 1.72, -0.32);

    const singularitySphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 16, 14),
      new THREE.MeshBasicMaterial({
        color: '#000000',
        transparent: true,
        opacity: 0.96,
      })
    );
    const horizonRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.44, 0.055, 8, 32),
      new THREE.MeshBasicMaterial({
        color: '#f8fafc',
        transparent: true,
        opacity: 0.94,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    const outerVioletRift = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.085, 8, 32),
      new THREE.MeshBasicMaterial({
        color: '#a855f7',
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    bhRiftCore.add(singularitySphere, horizonRing, outerVioletRift);

    const riftRayMat = new THREE.MeshBasicMaterial({
      color: '#e9d5ff',
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rayAngles = [0, 0.78, 1.57, 2.35, 3.14, 3.92, 4.71, 5.5];
    for (const ang of rayAngles) {
      const ray = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.75, 4), riftRayMat);
      ray.position.set(Math.sin(ang) * 0.85, Math.cos(ang) * 0.85, 0);
      ray.rotation.z = -ang;
      bhRiftCore.add(ray);
    }

    const bhArcs = new THREE.Group();
    bhArcs.name = 'bhArcs';
    bhArcs.position.set(0, 1.02, 0);
    const arc1 = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.028, 6, 36, Math.PI * 1.2),
      new THREE.MeshBasicMaterial({
        color: '#c084fc',
        transparent: true,
        opacity: 0.86,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    arc1.rotation.x = 0.52;
    const arc2 = new THREE.Mesh(
      new THREE.TorusGeometry(0.82, 0.024, 6, 32, Math.PI * 1.1),
      new THREE.MeshBasicMaterial({
        color: '#f8fafc',
        transparent: true,
        opacity: 0.82,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    arc2.rotation.x = -0.62;
    arc2.rotation.y = 0.8;
    bhArcs.add(arc1, arc2);

    const bhFloorRune = new THREE.Mesh(
      new THREE.PlaneGeometry(2.85, 2.85),
      new THREE.MeshBasicMaterial({
        map: getRuneRingTexture('void'),
        color: '#c084fc',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    bhFloorRune.name = 'bhFloorRune';
    bhFloorRune.rotation.x = -Math.PI / 2;
    bhFloorRune.position.y = 0.046;

    const bhPillar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.92, 1.12, 3.8, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#7e22ce',
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    bhPillar.name = 'bhPillar';
    bhPillar.position.y = 1.9;

    const bhShards = new THREE.Group();
    bhShards.name = 'bhShards';
    const bhShardGeo = new THREE.OctahedronGeometry(0.095, 0);
    for (let i = 0; i < 8; i++) {
      const sh = new THREE.Mesh(
        bhShardGeo,
        new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? '#f8fafc' : i % 3 === 1 ? '#c084fc' : '#18181b',
          transparent: true,
          opacity: 0.92,
          blending: i % 3 === 2 ? THREE.NormalBlending : THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sh.scale.set(0.55, 1.65, 0.55);
      const a = (i / 8) * Math.PI * 2;
      sh.position.set(Math.cos(a) * 0.98, 0.45 + (i % 4) * 0.45, Math.sin(a) * 0.98);
      bhShards.add(sh);
    }

    (bhGroundRing.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending;
    (horizonRing.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending;
    (outerVioletRift.material as THREE.MeshBasicMaterial).blending = THREE.AdditiveBlending;
    riftRayMat.blending = THREE.AdditiveBlending;
    blackHoleVfxGroup.add(bhGroundRing, bhGroundDisc, bhFloorRune, bhPillar, bhShards, bhRiftCore, bhArcs);
    blackHoleVfxGroup.traverse((child) => {
      child.userData.noShadow = true;
    });
  }
  blackHoleVfxGroup.visible = false;
  root.add(blackHoleVfxGroup);

  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && obj !== hitBodyMesh && obj !== hitHeadMesh && !obj.userData?.noShadow) {
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (mat && 'transparent' in mat && mat.transparent) {
        m.castShadow = false;
      } else {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    }
  });

  return {
    root,
    bodyPivot,
    head,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    weaponSocket,
    emoteMp40Group,
    emoteAwmGroup,
    chromaticVfxGroup,
    blackHoleVfxGroup,
    parachuteGroup,
    skyboardGroup,
    vestMesh,
    helmetMesh,
    angelWings,
    hitBodyMesh,
    hitHeadMesh,
  };
}

export type CharacterPoseOverride = 'downed' | 'finisher_attacker' | 'finisher_victim';

/**
 * Procedural skeletal pose animation for character rigs
 */
export function animateCharacterRig(
  rig: CharacterRig,
  time: number,
  speedNorm: number,
  isCrouching: boolean,
  isAiming: boolean,
  isSkydiving: boolean,
  isParachuting: boolean,
  recoilKick: number,
  activeEmote?: EmoteId | null,
  emoteProgress = 0,
  reloadProgress = 0,
  isSprinting = false,
  weaponCategory?: WeaponCategory,
  weaponId?: WeaponId,
  poseOverride?: CharacterPoseOverride | null,
  poseProgress = 0
) {
  rig.parachuteGroup.visible = isParachuting;
  rig.skyboardGroup.visible = isSkydiving && rig.skyboardGroup.children.length > 0;
  rig.skyboardGroup.rotation.set(0, 0, 0);
  rig.skyboardGroup.position.set(0, -0.92, 0.04);

  if (activeEmote === 'cromatico_mp40') {
    const p = Math.max(0, Math.min(1, emoteProgress));
    const lerp = THREE.MathUtils.lerp;

    const showMp40 = p >= 0.24 && p < 0.94;
    rig.weaponSocket.visible = false;
    rig.emoteMp40Group.visible = showMp40;
    rig.chromaticVfxGroup.visible = p < 0.97;

    let by = 0.9;
    let brx = 0;
    let bry = 0;
    let brz = 0;
    let rax = -0.5;
    let ray = 0;
    let raz = 0;
    let lax = -0.2;
    let lay = 0;
    let laz = 0;
    let rlx = 0;
    let rlz = 0;
    let llx = 0;
    let llz = 0;
    let starburstScale = 0.01;
    let arcOpacity = 0.75;

    if (p < 0.14) {
      const t = p / 0.14;
      const hop = Math.sin(t * Math.PI);
      by = 0.9 + hop * 0.24;
      brx = lerp(0, -0.1, hop);
      bry = lerp(0, 0.22, t);
      brz = lerp(0, -0.12, hop);
      rax = lerp(-0.5, -2.58, Math.min(1, t * 1.4));
      ray = 0.15;
      raz = 0.42;
      lax = 0.22;
      laz = -0.45;
      rlx = -0.68 * hop;
      rlz = 0.12;
      llx = 0.2 * hop;
      llz = -0.08;
    } else if (p < 0.30) {
      const t = (p - 0.14) / 0.16;
      const s = t * t * (3 - 2 * t);
      by = lerp(0.92, 0.82, s);
      brx = lerp(-0.08, 0.2, s);
      bry = lerp(0.22, 0.35, s);
      brz = lerp(-0.08, 0.06, s);
      rax = lerp(-2.58, -0.78, s);
      ray = lerp(0.15, -0.35, s);
      raz = lerp(0.42, 0.32, s);
      lax = lerp(0.22, -0.75, s);
      lay = lerp(0, 0.38, s);
      laz = lerp(-0.45, -0.2, s);
      rlx = lerp(-0.3, 0.28, s);
      rlz = 0.15;
      llx = lerp(0.15, -0.36, s);
      llz = -0.15;
    } else if (p < 0.48) {
      const t = (p - 0.3) / 0.18;
      const s = t * t * (3 - 2 * t);
      by = lerp(0.82, 0.74, s);
      brx = lerp(0.2, 0.24, s);
      bry = lerp(0.35, -0.22, s);
      brz = lerp(0.06, 0, s);
      rax = lerp(-0.78, -1.38, s);
      ray = lerp(-0.35, -0.4, s);
      raz = lerp(0.32, 0.14, s);
      lax = lerp(-0.75, -1.34, s);
      lay = lerp(0.38, 0.48, s);
      laz = lerp(-0.2, -0.14, s);
      rlx = 0.32;
      rlz = 0.18;
      llx = -0.42;
      llz = -0.18;
      starburstScale = 0.28 * s;
    } else if (p < 0.64) {
      const t = (p - 0.48) / 0.16;
      const s = t * t * (3 - 2 * t);
      by = lerp(0.74, 0.82, s);
      brx = lerp(0.24, 0.12, s);
      bry = lerp(-0.22, -0.95, s);
      brz = lerp(0, 0.05, s);
      rax = lerp(-1.38, -1.48, s);
      ray = lerp(-0.4, -0.1, s);
      raz = lerp(0.14, 0.1, s);
      lax = lerp(-1.34, -0.95, s);
      lay = lerp(0.48, 0.58, s);
      laz = lerp(-0.14, -0.32, s);
      rlx = lerp(0.32, -0.22, s);
      rlz = 0.18;
      llx = lerp(-0.42, 0.24, s);
      llz = -0.18;
      starburstScale = lerp(0.28, 0.75, s);
    } else if (p < 0.80) {
      const t = (p - 0.64) / 0.16;
      const s = Math.min(1, t * 2.2);
      const shimmer = Math.sin(time * 28) * 0.03;
      by = lerp(0.82, 0.86, s);
      brx = lerp(0.12, 0.06, s);
      bry = lerp(-0.95, -1.22, s);
      brz = lerp(0.05, 0.06, s);
      rax = -Math.PI / 2 + shimmer;
      ray = 0;
      raz = 0.08;
      lax = -0.62;
      lay = 0.56;
      laz = -0.42;
      rlx = -0.2;
      rlz = 0.18;
      llx = 0.26;
      llz = -0.18;
      starburstScale = 1.28 + Math.sin(time * 20) * 0.12;
      arcOpacity = 0.95;
    } else if (p < 0.93) {
      const t = (p - 0.8) / 0.13;
      const s = Math.min(1, t * 1.8);
      by = lerp(0.86, 0.92, s);
      brx = lerp(0.06, -0.06, s);
      bry = lerp(-1.22, 0.06, s);
      brz = lerp(0.06, -0.04, s);
      rax = lerp(-Math.PI / 2, -2.96, s);
      ray = lerp(0, 0.08, s);
      raz = lerp(0.08, 0.22, s);
      lax = lerp(-0.62, -0.18, s);
      lay = lerp(0.56, 0, s);
      laz = lerp(-0.42, -0.3, s);
      rlx = lerp(-0.2, -0.14, s);
      rlz = 0.14;
      llx = lerp(0.26, 0.22, s);
      llz = -0.1;
      starburstScale = lerp(1.25, 1.45, s);
      arcOpacity = 0.85;
    } else {
      const t = (p - 0.93) / 0.07;
      const s = t * t * (3 - 2 * t);
      by = lerp(0.92, 0.9, s);
      brx = lerp(-0.06, 0, s);
      bry = lerp(0.06, 0, s);
      brz = lerp(-0.04, 0, s);
      rax = lerp(-2.96, -0.55, s);
      ray = lerp(0.08, 0.08, s);
      raz = lerp(0.22, 0, s);
      lax = lerp(-0.18, -0.15, s);
      laz = lerp(-0.3, 0, s);
      rlx = lerp(-0.14, 0, s);
      rlz = lerp(0.14, 0, s);
      llx = lerp(0.22, 0, s);
      llz = lerp(-0.1, 0, s);
      starburstScale = lerp(1.3, 0.01, s);
      arcOpacity = lerp(0.8, 0, s);
    }

    rig.bodyPivot.position.y = by;
    rig.bodyPivot.rotation.set(brx, bry, brz);
    rig.head.rotation.set(brx * -0.4, bry * -0.25, 0);
    rig.rightArm.rotation.set(rax, ray, raz);
    rig.leftArm.rotation.set(lax, lay, laz);
    rig.rightLeg.rotation.set(rlx, 0, rlz);
    rig.leftLeg.rotation.set(llx, 0, llz);

    const floorRing = rig.chromaticVfxGroup.getObjectByName('floorRing') as THREE.Mesh | undefined;
    const floorDisc = rig.chromaticVfxGroup.getObjectByName('floorDisc') as THREE.Mesh | undefined;
    const sweepArc = rig.chromaticVfxGroup.getObjectByName('sweepArc') as THREE.Mesh | undefined;
    const starburst = rig.chromaticVfxGroup.getObjectByName('starburst') as THREE.Group | undefined;
    const fade = p > 0.9 ? Math.max(0, (1 - p) / 0.1) : 1;

    if (floorRing) {
      const pulse = 0.85 + Math.sin(time * 9) * 0.12 + (p >= 0.64 && p < 0.92 ? 0.25 : 0);
      floorRing.scale.set(pulse, pulse, 1);
      const mat = floorRing.material as THREE.MeshBasicMaterial;
      mat.color.set(p >= 0.64 ? '#e879f9' : '#2dd4bf');
      mat.opacity = 0.85 * fade;
    }
    if (floorDisc) {
      const mat = floorDisc.material as THREE.MeshBasicMaterial;
      mat.opacity = (0.28 + starburstScale * 0.22) * fade;
    }
    if (sweepArc) {
      sweepArc.rotation.z = time * 6.5;
      sweepArc.rotation.y = Math.sin(time * 3.4) * 0.6;
      const mat = sweepArc.material as THREE.MeshBasicMaterial;
      mat.color.set(p > 0.5 ? '#c084fc' : '#2dd4bf');
      mat.opacity = arcOpacity * fade;
    }
    if (starburst) {
      starburst.scale.setScalar(Math.max(0.01, starburstScale));
      starburst.rotation.z = time * 1.4;
      starburst.visible = starburstScale > 0.05;
    }
    const floorRune = rig.chromaticVfxGroup.getObjectByName('floorRune') as THREE.Mesh | undefined;
    const prismPillar = rig.chromaticVfxGroup.getObjectByName('prismPillar') as THREE.Mesh | undefined;
    const prismShards = rig.chromaticVfxGroup.getObjectByName('prismShards') as THREE.Group | undefined;
    if (floorRune) {
      floorRune.rotation.z = time * 1.45;
      const pulse = 0.86 + starburstScale * 0.14;
      floorRune.scale.set(pulse, pulse, 1);
      (floorRune.material as THREE.MeshBasicMaterial).opacity = 0.82 * fade;
    }
    if (prismPillar) {
      const mat = prismPillar.material as THREE.MeshBasicMaterial;
      mat.opacity = (0.14 + (p >= 0.64 && p < 0.82 ? 0.16 : 0)) * fade;
      mat.color.set(p >= 0.64 ? '#e879f9' : '#22d3ee');
    }
    if (prismShards) {
      prismShards.rotation.y = time * 2.8;
      prismShards.position.y = Math.sin(time * 3.5) * 0.14;
      prismShards.children.forEach((child, idx) => {
        child.rotation.x = time * (2.5 + idx * 0.3);
        ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.9 * fade;
      });
    }
    if (showMp40) {
      const summonT = Math.min(1, Math.max(0, (p - 0.24) / 0.08));
      rig.emoteMp40Group.scale.setScalar(0.35 + summonT * 0.65);
      const isBurst = p >= 0.64 && p < 0.8;
      animateEvoWeaponMesh(rig.emoteMp40Group, time, {
        isFiring: isBurst,
        recoilKick: isBurst ? 0.45 + Math.abs(Math.sin(time * 38)) * 0.4 : 0.08,
        isLobby: true,
      });
    }
    rig.emoteAwmGroup.visible = false;
    rig.blackHoleVfxGroup.visible = false;
    return;
  }

  if (activeEmote === 'abismo_cosmico_awm') {
    const p = Math.max(0, Math.min(1, emoteProgress));
    const lerp = THREE.MathUtils.lerp;

    const showAwm = p < 0.94;
    rig.weaponSocket.visible = false;
    rig.emoteMp40Group.visible = false;
    rig.chromaticVfxGroup.visible = false;
    rig.emoteAwmGroup.visible = showAwm;
    rig.blackHoleVfxGroup.visible = p < 0.97;

    let by = 0.9;
    let brx = 0;
    let bry = 0;
    let brz = 0;
    let rax = -1.2;
    let ray = 0.4;
    let raz = 0;
    let lax = -1.1;
    let lay = -0.4;
    let laz = 0;
    let rlx = 0;
    let rlz = 0;
    let llx = 0;
    let llz = 0;
    let riftScale = 0.15;
    let arcOpacity = 0.7;

    if (p < 0.14) {
      // 00:00: Battle crouch stance holding AWM Agujero Negro horizontally across chest
      const t = p / 0.14;
      const s = t * t * (3 - 2 * t);
      by = lerp(0.9, 0.82, s);
      brx = lerp(0, 0.16, s);
      bry = lerp(0, -0.32, s);
      rax = lerp(-0.6, -1.26, s);
      ray = lerp(0, 0.62, s);
      raz = lerp(0, 0.18, s);
      lax = lerp(-0.2, -1.18, s);
      lay = lerp(0, -0.58, s);
      laz = lerp(0, -0.22, s);
      rlx = lerp(0, 0.28, s);
      rlz = 0.14;
      llx = lerp(0, -0.34, s);
      llz = -0.14;
      riftScale = lerp(0.1, 0.35, s);
    } else if (p < 0.34) {
      // 00:01: Swing AWM overhead with both hands and tear open giant cosmic portal rift
      const t = (p - 0.14) / 0.2;
      const s = t * t * (3 - 2 * t);
      by = lerp(0.82, 1.24, s);
      brx = lerp(0.16, -0.18, s);
      bry = lerp(-0.32, 0.08, s);
      rax = lerp(-1.26, -2.92, s);
      ray = lerp(0.62, -0.1, s);
      raz = lerp(0.18, 0.08, s);
      lax = lerp(-1.18, -2.78, s);
      lay = lerp(-0.58, 0.16, s);
      laz = lerp(-0.22, -0.12, s);
      rlx = lerp(0.28, 0.22, s);
      rlz = 0.1;
      llx = lerp(-0.34, -0.82, s);
      llz = -0.12;
      riftScale = lerp(0.35, 1.95, s);
      arcOpacity = 0.95;
    } else if (p < 0.56) {
      // 00:02: Levitate mid-air with left knee tucked while black hole blazes overhead
      const t = (p - 0.34) / 0.22;
      const hover = Math.sin(time * 7.5) * 0.045;
      by = 1.24 + hover;
      brx = lerp(-0.18, 0.04, t);
      bry = lerp(0.08, 0.42, t);
      brz = Math.sin(t * Math.PI) * 0.08;
      rax = lerp(-2.92, -1.95, t);
      ray = lerp(-0.1, 0.28, t);
      raz = lerp(0.08, 0.28, t);
      lax = lerp(-2.78, -0.95, t);
      lay = lerp(0.16, 0.45, t);
      laz = lerp(-0.12, -0.52, t);
      rlx = 0.24;
      rlz = 0.12;
      llx = -0.88;
      llz = -0.14;
      riftScale = 1.85 - t * 0.45 + Math.sin(time * 16) * 0.08;
      arcOpacity = 0.98;
    } else if (p < 0.84) {
      // 00:03 - 00:05: Descend & thrust AWM Agujero Negro forward with swirling violet lightning
      const t = (p - 0.56) / 0.28;
      const descend = Math.min(1, t * 1.45);
      const sd = descend * descend * (3 - 2 * descend);
      by = lerp(1.24, 0.9, sd);
      brx = lerp(0.04, 0.08, sd);
      bry = lerp(0.42, -0.35, t);
      brz = 0;
      rax = lerp(-1.95, -1.42, sd);
      ray = lerp(0.28, -0.22, sd);
      raz = lerp(0.28, 0.12, sd);
      lax = lerp(-0.95, 0.32, sd);
      lay = lerp(0.45, 0.18, sd);
      laz = lerp(-0.52, -0.68, sd);
      rlx = lerp(0.24, -0.14, sd);
      rlz = 0.16;
      llx = lerp(-0.88, 0.22, sd);
      llz = -0.16;
      riftScale = lerp(1.35, 0.65, t);
      arcOpacity = 0.88;
    } else {
      // 00:05 - 00:06: Sheathe rifle & settle back into ready pose
      const t = (p - 0.84) / 0.16;
      const s = t * t * (3 - 2 * t);
      by = 0.9;
      brx = lerp(0.08, 0, s);
      bry = lerp(-0.35, 0, s);
      rax = lerp(-1.42, -0.52, s);
      ray = lerp(-0.22, 0, s);
      raz = lerp(0.12, 0, s);
      lax = lerp(0.32, -0.15, s);
      lay = lerp(0.18, 0, s);
      laz = lerp(-0.68, 0, s);
      rlx = lerp(-0.14, 0, s);
      rlz = lerp(0.16, 0, s);
      llx = lerp(0.22, 0, s);
      llz = lerp(-0.16, 0, s);
      riftScale = lerp(0.65, 0.01, s);
      arcOpacity = lerp(0.88, 0, s);
    }

    rig.bodyPivot.position.y = by;
    rig.bodyPivot.rotation.set(brx, bry, brz);
    rig.head.rotation.set(brx * -0.4, bry * -0.25, 0);
    rig.rightArm.rotation.set(rax, ray, raz);
    rig.leftArm.rotation.set(lax, lay, laz);
    rig.rightLeg.rotation.set(rlx, 0, rlz);
    rig.leftLeg.rotation.set(llx, 0, llz);

    const bhGroundRing = rig.blackHoleVfxGroup.getObjectByName('bhGroundRing') as THREE.Mesh | undefined;
    const bhGroundDisc = rig.blackHoleVfxGroup.getObjectByName('bhGroundDisc') as THREE.Mesh | undefined;
    const bhRiftCore = rig.blackHoleVfxGroup.getObjectByName('bhRiftCore') as THREE.Group | undefined;
    const bhArcs = rig.blackHoleVfxGroup.getObjectByName('bhArcs') as THREE.Group | undefined;
    const fade = p > 0.88 ? Math.max(0, (1 - p) / 0.12) : 1;

    if (bhGroundRing) {
      const pulse = 0.9 + Math.sin(time * 9) * 0.12 + (p >= 0.2 && p < 0.6 ? 0.28 : 0);
      bhGroundRing.scale.set(pulse, pulse, 1);
      const mat = bhGroundRing.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.88 * fade;
    }
    if (bhGroundDisc) {
      const mat = bhGroundDisc.material as THREE.MeshBasicMaterial;
      mat.opacity = (0.3 + riftScale * 0.14) * fade;
    }
    if (bhRiftCore) {
      bhRiftCore.scale.setScalar(Math.max(0.01, riftScale));
      bhRiftCore.rotation.z = time * 1.9;
      bhRiftCore.visible = riftScale > 0.04;
    }
    if (bhArcs) {
      bhArcs.position.y = by + 0.12;
      bhArcs.rotation.y = time * 5.6;
      bhArcs.rotation.z = Math.sin(time * 3.8) * 0.45;
      bhArcs.children.forEach((child) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = arcOpacity * fade;
      });
    }
    const bhFloorRune = rig.blackHoleVfxGroup.getObjectByName('bhFloorRune') as THREE.Mesh | undefined;
    const bhPillar = rig.blackHoleVfxGroup.getObjectByName('bhPillar') as THREE.Mesh | undefined;
    const bhShards = rig.blackHoleVfxGroup.getObjectByName('bhShards') as THREE.Group | undefined;
    if (bhFloorRune) {
      bhFloorRune.rotation.z = -time * 1.25;
      const pulse = 0.9 + Math.min(0.32, riftScale * 0.16);
      bhFloorRune.scale.set(pulse, pulse, 1);
      (bhFloorRune.material as THREE.MeshBasicMaterial).opacity = 0.88 * fade;
    }
    if (bhPillar) {
      const mat = bhPillar.material as THREE.MeshBasicMaterial;
      mat.opacity = (0.14 + Math.min(0.24, riftScale * 0.12)) * fade;
    }
    if (bhShards) {
      bhShards.rotation.y = -time * 2.4;
      bhShards.position.y = (by - 0.9) * 0.8 + Math.sin(time * 3.1) * 0.12;
      bhShards.children.forEach((child, idx) => {
        child.rotation.z = time * (2.2 + idx * 0.25);
        ((child as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.92 * fade;
      });
    }
    if (showAwm) {
      const tearKick =
        p >= 0.18 && p < 0.36 ? Math.sin(((p - 0.18) / 0.18) * Math.PI) * 0.95 : 0.12;
      animateEvoWeaponMesh(rig.emoteAwmGroup, time, {
        recoilKick: tearKick,
        isLobby: true,
      });
    }
    return;
  }

  rig.emoteMp40Group.visible = false;
  rig.emoteMp40Group.scale.setScalar(1);
  rig.emoteAwmGroup.visible = false;
  rig.chromaticVfxGroup.visible = false;
  rig.blackHoleVfxGroup.visible = false;
  rig.weaponSocket.visible = true;
  rig.angelWings.rotation.x = 0;

  if (poseOverride === 'downed') {
    const lerp = THREE.MathUtils.lerp;
    rig.weaponSocket.visible = false;
    const isCrawling = speedNorm > 0.05;
    const crawl = isCrawling ? Math.sin(time * 5.6) * Math.min(1, speedNorm) : 0;
    const sway = isCrawling ? Math.cos(time * 5.6) * 0.09 : Math.sin(time * 2.4) * 0.04;
    rig.bodyPivot.position.y = lerp(rig.bodyPivot.position.y, 0.34 + Math.abs(crawl) * 0.03, 0.22);
    rig.bodyPivot.rotation.set(
      lerp(rig.bodyPivot.rotation.x, 1.08, 0.22),
      lerp(rig.bodyPivot.rotation.y, 0, 0.22),
      lerp(rig.bodyPivot.rotation.z, sway, 0.22)
    );
    rig.head.rotation.set(
      lerp(rig.head.rotation.x, -0.8 + Math.sin(time * 2.1) * 0.05, 0.24),
      lerp(rig.head.rotation.y, Math.sin(time * 1.9) * 0.14, 0.24),
      0
    );
    rig.leftArm.rotation.set(
      lerp(rig.leftArm.rotation.x, -1.08 + crawl * 0.28, 0.24),
      0,
      lerp(rig.leftArm.rotation.z, -0.14, 0.24)
    );
    rig.rightArm.rotation.set(
      lerp(rig.rightArm.rotation.x, -1.08 - crawl * 0.28, 0.24),
      0,
      lerp(rig.rightArm.rotation.z, 0.14, 0.24)
    );
    rig.leftLeg.rotation.set(
      lerp(rig.leftLeg.rotation.x, 0.28 - crawl * 0.24, 0.24),
      0,
      lerp(rig.leftLeg.rotation.z, -0.14, 0.24)
    );
    rig.rightLeg.rotation.set(
      lerp(rig.rightLeg.rotation.x, 0.28 + crawl * 0.24, 0.24),
      0,
      lerp(rig.rightLeg.rotation.z, 0.14, 0.24)
    );
    return;
  }

  if (poseOverride === 'finisher_victim') {
    const lerp = THREE.MathUtils.lerp;
    rig.weaponSocket.visible = false;
    const p = Math.max(0, Math.min(1, poseProgress));
    if (p < 0.48) {
      const t = p / 0.48;
      rig.bodyPivot.position.y = lerp(rig.bodyPivot.position.y, lerp(0.34, 0.4, t), 0.3);
      rig.bodyPivot.rotation.set(
        lerp(rig.bodyPivot.rotation.x, lerp(1.04, 0.84, t), 0.3),
        lerp(rig.bodyPivot.rotation.y, Math.sin(t * Math.PI) * 0.18, 0.3),
        lerp(rig.bodyPivot.rotation.z, -0.06 * t, 0.3)
      );
      rig.head.rotation.set(-0.92, Math.sin(time * 8) * 0.08, 0);
      rig.rightArm.rotation.set(lerp(-1.1, -1.82, t), 0.28, 0.22);
      rig.leftArm.rotation.set(lerp(-1.08, -0.96, t), 0, -0.2);
      rig.leftLeg.rotation.set(0.32, 0, -0.16);
      rig.rightLeg.rotation.set(0.28, 0, 0.16);
    } else {
      const it = Math.min(1, (p - 0.48) / 0.18);
      const ease = 1 - (1 - it) * (1 - it);
      rig.bodyPivot.position.y = lerp(0.4, 0.18, ease);
      rig.bodyPivot.rotation.set(
        lerp(0.84, 1.48, ease),
        lerp(0.08, -0.22, ease),
        lerp(-0.06, 0.46, ease)
      );
      rig.head.rotation.set(lerp(-0.92, 0.24, ease), 0.2, 0.25 * ease);
      rig.rightArm.rotation.set(lerp(-1.82, -0.35, ease), 0, lerp(0.22, 1.02, ease));
      rig.leftArm.rotation.set(lerp(-0.96, -0.42, ease), 0, lerp(-0.2, -0.92, ease));
      rig.leftLeg.rotation.set(lerp(0.32, 0.08, ease), 0, -0.22);
      rig.rightLeg.rotation.set(lerp(0.28, 0.04, ease), 0, 0.24);
    }
    return;
  }

  if (poseOverride === 'finisher_attacker') {
    const lerp = THREE.MathUtils.lerp;
    const p = Math.max(0, Math.min(1, poseProgress));
    const isMelee = weaponCategory === 'MELEE';
    let by = 0.9;
    let brx = 0;
    let bry = 0;
    let brz = 0;
    let hx = 0;
    let hy = 0;
    let rax = -0.72;
    let ray = 0;
    let raz = 0;
    let lax = -0.55;
    let lay = 0;
    let laz = 0;
    let llx = 0;
    let rlx = 0;

    if (!isMelee) {
      if (p < 0.24) {
        const t = p / 0.24;
        const e = 1 - (1 - t) * (1 - t);
        by = lerp(0.9, 0.72, e);
        brx = lerp(0, 0.26, e);
        bry = lerp(0, 0.16, e);
        hx = lerp(0, 0.36, e);
        hy = lerp(0, -0.14, e);
        rax = lerp(-0.78, -0.88, e);
        ray = lerp(0.2, -0.08, e);
        lax = lerp(-0.62, -0.94, e);
        lay = lerp(0.3, 0.46, e);
        llx = lerp(0, -0.34, e);
        rlx = lerp(0, 0.38, e);
      } else if (p < 0.48) {
        by = 0.72;
        brx = 0.26;
        bry = 0.18;
        hx = 0.36;
        hy = -0.16;
        rax = -0.88;
        ray = -0.08;
        lax = -0.94;
        lay = 0.46;
        llx = -0.34;
        rlx = 0.38;
      } else if (p < 0.66) {
        const t = (p - 0.48) / 0.18;
        const kick =
          Math.sin(t * Math.PI) * 0.42 +
          (t > 0.42 && t < 0.86 ? Math.sin(((t - 0.42) / 0.44) * Math.PI) * 0.26 : 0);
        by = 0.72 + kick * 0.04;
        brx = 0.26 - kick * 0.22;
        bry = 0.18;
        hx = 0.36 - kick * 0.18;
        hy = -0.16;
        rax = -0.88 - kick;
        ray = -0.08;
        lax = -0.94 - kick * 0.65;
        lay = 0.46;
        llx = -0.34;
        rlx = 0.38;
      } else {
        const t = (p - 0.66) / 0.34;
        const e = 1 - (1 - t) * (1 - t);
        by = lerp(0.72, 0.9, e);
        brx = lerp(0.26, 0, e);
        bry = lerp(0.18, 0, e);
        hx = lerp(0.36, 0, e);
        hy = lerp(-0.16, 0, e);
        rax = lerp(-0.88, -0.72, e);
        ray = lerp(-0.08, 0.26, e);
        lax = lerp(-0.94, -0.55, e);
        lay = lerp(0.46, 0.34, e);
        llx = lerp(-0.34, 0, e);
        rlx = lerp(0.38, 0, e);
      }
    } else {
      if (p < 0.34) {
        const t = p / 0.34;
        const e = 1 - (1 - t) * (1 - t);
        by = lerp(0.9, 0.86, e);
        brx = lerp(0, -0.2, e);
        bry = lerp(0, -0.58, e);
        brz = lerp(0, 0.08, e);
        hx = lerp(0, 0.26, e);
        hy = lerp(0, 0.48, e);
        rax = lerp(-0.42, -2.72, e);
        ray = lerp(0, -0.32, e);
        raz = lerp(0.12, 0.38, e);
        lax = lerp(-0.18, -0.68, e);
        laz = lerp(-0.08, -0.46, e);
        llx = lerp(0, -0.2, e);
        rlx = lerp(0, 0.24, e);
      } else if (p < 0.5) {
        const t = (p - 0.34) / 0.16;
        const e = t * t;
        by = lerp(0.86, 0.58, e);
        brx = lerp(-0.2, 0.52, e);
        bry = lerp(-0.58, 0.62, e);
        brz = lerp(0.08, -0.1, e);
        hx = lerp(0.26, 0.42, e);
        hy = lerp(0.48, -0.46, e);
        rax = lerp(-2.72, -0.34, e);
        ray = lerp(-0.32, 0.56, e);
        raz = lerp(0.38, -0.24, e);
        lax = lerp(-0.68, 0.44, e);
        laz = lerp(-0.46, -0.26, e);
        llx = lerp(-0.2, -0.52, e);
        rlx = lerp(0.24, 0.56, e);
      } else if (p < 0.64) {
        by = 0.58;
        brx = 0.52;
        bry = 0.62;
        brz = -0.1;
        hx = 0.42;
        hy = -0.46;
        rax = -0.34;
        ray = 0.56;
        raz = -0.24;
        lax = 0.44;
        laz = -0.26;
        llx = -0.52;
        rlx = 0.56;
      } else {
        const t = (p - 0.64) / 0.36;
        const e = 1 - (1 - t) * (1 - t);
        by = lerp(0.58, 0.9, e);
        brx = lerp(0.52, 0, e);
        bry = lerp(0.62, 0, e);
        brz = lerp(-0.1, 0, e);
        hx = lerp(0.42, 0, e);
        hy = lerp(-0.46, 0, e);
        rax = lerp(-0.34, -0.42, e);
        ray = lerp(0.56, 0.08, e);
        raz = lerp(-0.24, 0.12, e);
        lax = lerp(0.44, -0.18, e);
        laz = lerp(-0.26, -0.08, e);
        llx = lerp(-0.52, 0, e);
        rlx = lerp(0.56, 0, e);
      }
    }

    rig.bodyPivot.position.y = lerp(rig.bodyPivot.position.y, by, 0.45);
    rig.bodyPivot.rotation.set(
      lerp(rig.bodyPivot.rotation.x, brx, 0.45),
      lerp(rig.bodyPivot.rotation.y, bry, 0.45),
      lerp(rig.bodyPivot.rotation.z, brz, 0.45)
    );
    rig.head.rotation.set(hx, hy, 0);
    rig.rightArm.rotation.set(rax, ray, raz);
    rig.leftArm.rotation.set(lax, lay, laz);
    rig.leftLeg.rotation.set(llx, 0, -0.08);
    rig.rightLeg.rotation.set(rlx, 0, 0.08);
    return;
  }

  if (activeEmote === 'ascenso_angelical') {
    rig.weaponSocket.visible = false;
    rig.bodyPivot.position.y = 1.15 + Math.sin(time * 4.5) * 0.08;
    rig.bodyPivot.rotation.set(-0.14, 0, 0);
    rig.head.rotation.set(-0.18, 0, 0);
    rig.leftArm.rotation.set(-0.35, 0, -1.18);
    rig.rightArm.rotation.set(-0.35, 0, 1.18);
    rig.leftLeg.rotation.set(0.22, 0, -0.12);
    rig.rightLeg.rotation.set(-0.18, 0, 0.12);
    rig.angelWings.rotation.x = Math.sin(time * 5.2) * 0.14;
    return;
  }

  if (activeEmote === 'booyah') {
    rig.weaponSocket.visible = false;
    const bounce = Math.abs(Math.sin(time * 9));
    rig.bodyPivot.position.y = 0.9 + bounce * 0.18;
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.head.rotation.set(-0.1, 0, 0);
    rig.leftArm.rotation.set(-2.7 + Math.sin(time * 12) * 0.3, 0, -0.25);
    rig.rightArm.rotation.set(-2.7 + Math.sin(time * 12) * 0.3, 0, 0.25);
    rig.leftLeg.rotation.set(bounce * 0.2, 0, 0);
    rig.rightLeg.rotation.set(-bounce * 0.15, 0, 0);
    return;
  }

  if (activeEmote === 'saludo') {
    rig.weaponSocket.visible = false;
    rig.bodyPivot.position.y = 0.9;
    rig.bodyPivot.rotation.set(0, 0, 0);
    rig.head.rotation.set(0, 0, 0);
    rig.leftArm.rotation.set(-0.15, 0, 0);
    rig.rightArm.rotation.set(-2.5, 0, 0.45 + Math.sin(time * 12) * 0.42);
    rig.leftLeg.rotation.set(0, 0, 0);
    rig.rightLeg.rotation.set(0, 0, 0);
    return;
  }

  if (isSkydiving) {
    // Authentic Free Fire surfing-on-tabla skydive pose
    rig.weaponSocket.visible = false;
    const bank = Math.sin(time * 2.8) * 0.09;
    const surfBob = Math.sin(time * 5.2) * 0.04;
    rig.bodyPivot.position.y = 0.96 + surfBob;
    rig.bodyPivot.rotation.set(0.18, 0.62, bank);
    rig.skyboardGroup.position.set(0, -0.9, 0.04);
    rig.skyboardGroup.rotation.set(-0.08, -0.62, -bank * 0.45);
    rig.head.rotation.set(-0.2, -0.52, 0);
    rig.leftArm.rotation.set(-0.28, 0.15, -1.08 + bank * 0.8);
    rig.rightArm.rotation.set(-0.28, -0.15, 1.08 + bank * 0.8);
    rig.leftLeg.rotation.set(-0.34, 0, -0.22);
    rig.rightLeg.rotation.set(0.34, 0, 0.22);
    return;
  }

  if (isParachuting) {
    rig.weaponSocket.visible = false;
    const sway = Math.sin(time * 2.2) * 0.05;
    rig.bodyPivot.position.y = 0.9;
    rig.bodyPivot.rotation.set(0.12, 0, sway);
    rig.head.rotation.set(0.05, 0, 0);
    rig.leftArm.rotation.set(-2.5, 0, -0.2);
    rig.rightArm.rotation.set(-2.5, 0, 0.2);
    rig.leftLeg.rotation.set(0.25, 0, -0.08);
    rig.rightLeg.rotation.set(0.1, 0, 0.08);
    return;
  }

  const lerp = THREE.MathUtils.lerp;
  const isMelee = weaponCategory === 'MELEE';
  const isReloading = reloadProgress > 0.001 && !isMelee;
  const sprinting = isSprinting && speedNorm > 0.35 && !isAiming && !isCrouching;
  const freq = sprinting ? 12.6 : speedNorm > 0.72 ? 10.6 : 8.2;
  const strideBob = speedNorm > 0.05 && !isCrouching ? Math.abs(Math.sin(time * freq)) * (sprinting ? 0.055 : 0.03) : 0;

  const targetY = (isCrouching ? 0.62 : 0.9) + strideBob;
  const targetLeanX = isCrouching ? 0.22 : sprinting ? 0.19 : speedNorm > 0.1 ? 0.07 : 0;

  rig.bodyPivot.position.y = lerp(rig.bodyPivot.position.y, targetY, 0.28);
  rig.bodyPivot.rotation.x = lerp(rig.bodyPivot.rotation.x, targetLeanX - recoilKick * 0.14, 0.28);

  // Legs stride
  rig.leftLeg.rotation.y = 0;
  rig.rightLeg.rotation.y = 0;
  rig.leftLeg.rotation.z = lerp(rig.leftLeg.rotation.z, 0, 0.28);
  rig.rightLeg.rotation.z = lerp(rig.rightLeg.rotation.z, 0, 0.28);
  if (speedNorm > 0.05) {
    const amp = sprinting ? 0.92 : Math.min(0.8, speedNorm * 0.72);
    const swing = Math.sin(time * freq) * amp;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
  } else {
    rig.leftLeg.rotation.x = lerp(rig.leftLeg.rotation.x, 0, 0.22);
    rig.rightLeg.rotation.x = lerp(rig.rightLeg.rotation.x, 0, 0.22);
  }

  // Torso twist & arms choreography: Reload > Melee Swing > Shooting/Aiming > Tactical Sprint > Walk/Idle
  if (isReloading) {
    const rp = Math.max(0, Math.min(1, reloadProgress));
    let rax = -1.08;
    let ray = 0.42;
    let raz = -0.26;
    let lax = -1.15;
    let lay = 0.42;
    let laz = -0.1;
    let brz = 0.07;

    if (rp < 0.28) {
      // Phase 1: Drop empty magazine toward pouch
      const t = rp / 0.28;
      rax = lerp(-1.25, -1.02, t);
      ray = lerp(0.15, 0.48, t);
      raz = lerp(-0.08, -0.32, t);
      lax = lerp(-1.1, 0.2, t);
      lay = lerp(0.35, 0.05, t);
      laz = lerp(0, -0.22, t);
    } else if (rp < 0.72) {
      // Phase 2: Bring fresh magazine upward and snap into receiver
      const t = (rp - 0.28) / 0.44;
      const snap = t > 0.8 ? Math.sin(((t - 0.8) / 0.2) * Math.PI) * 0.12 : 0;
      rax = -1.02 - snap;
      ray = 0.48;
      raz = -0.32;
      lax = lerp(0.2, -1.32, Math.min(1, t * 1.25));
      lay = lerp(0.05, 0.5, t);
      laz = lerp(-0.22, -0.08, t);
    } else {
      // Phase 3: Rack bolt / pump forend and return to firing grip
      const t = (rp - 0.72) / 0.28;
      const rack = Math.sin(t * Math.PI);
      rax = lerp(-1.02, -1.32, t) - rack * 0.14;
      ray = lerp(0.48, -0.08, t);
      raz = lerp(-0.32, 0, t);
      lax = lerp(-1.32, -1.38, t) + rack * 0.26;
      lay = lerp(0.5, 0.42, t);
      laz = 0;
      brz = lerp(0.07, 0, t);
    }

    rig.bodyPivot.rotation.y = lerp(rig.bodyPivot.rotation.y, 0.12, 0.22);
    rig.bodyPivot.rotation.z = lerp(rig.bodyPivot.rotation.z, brz, 0.22);
    rig.head.rotation.set(0.14, -0.08, 0);
    rig.rightArm.rotation.set(rax, ray, raz);
    rig.leftArm.rotation.set(lax, lay, laz);
  } else if (isMelee && recoilKick > 0.04) {
    const isFists = weaponId === 'fists';
    if (isFists) {
      // Snappy Free Fire boxing punch combo
      const punchProg = Math.max(0, Math.min(1, 1 - recoilKick / 0.45));
      const snap = Math.sin(punchProg * Math.PI);
      const useLeft = Math.floor(time * 4) % 2 === 1;
      rig.bodyPivot.rotation.y = lerp(0, useLeft ? -0.42 : 0.42, snap);
      rig.bodyPivot.rotation.z = lerp(0, useLeft ? 0.06 : -0.06, snap);
      rig.head.rotation.set(0, -rig.bodyPivot.rotation.y * 0.65, 0);
      if (useLeft) {
        rig.leftArm.rotation.set(-1.58 * snap - 0.55 * (1 - snap), -0.18 * snap, -0.08);
        rig.rightArm.rotation.set(-0.82, 0.26, 0.14);
      } else {
        rig.rightArm.rotation.set(-1.58 * snap - 0.55 * (1 - snap), 0.18 * snap, 0.08);
        rig.leftArm.rotation.set(-0.82, -0.26, -0.14);
      }
    } else {
      // Sweeping Melee Slash animation
      const slashProgress = Math.max(0, Math.min(1, 1 - recoilKick / 0.45));
      const swingSweep = Math.sin(slashProgress * Math.PI);
      rig.bodyPivot.rotation.y = lerp(0.42, -0.58, slashProgress);
      rig.bodyPivot.rotation.z = lerp(rig.bodyPivot.rotation.z, 0.08 * swingSweep, 0.35);
      rig.head.rotation.set(0, -rig.bodyPivot.rotation.y * 0.5, 0);
      rig.rightArm.rotation.set(
        lerp(-2.05, -0.45, slashProgress),
        lerp(-0.6, 0.85, slashProgress),
        0.38
      );
      rig.leftArm.rotation.set(0.32, -0.15, -0.25);
    }
  } else if (isAiming) {
    // Two-handed Aim / Firing stance with recoil climb
    rig.bodyPivot.rotation.y = lerp(rig.bodyPivot.rotation.y, 0, 0.25);
    rig.bodyPivot.rotation.z = lerp(rig.bodyPivot.rotation.z, 0, 0.25);
    rig.head.rotation.set(0, 0, 0);
    const armClimb = recoilKick * 1.15;
    rig.rightArm.rotation.set(-Math.PI / 2 + 0.12 - armClimb, -0.12, 0);
    if (isMelee) {
      rig.leftArm.rotation.set(-0.35, 0.1, -0.15);
    } else {
      rig.leftArm.rotation.set(-Math.PI / 2 + 0.18 - armClimb * 0.65, 0.42, 0);
    }
  } else if (sprinting) {
    // Iconic Free Fire Tactical Sprint pose
    const swing = Math.sin(time * freq) * 0.88;
    const torsoTwist = Math.cos(time * freq) * 0.09;
    rig.bodyPivot.rotation.y = lerp(rig.bodyPivot.rotation.y, torsoTwist, 0.25);
    rig.bodyPivot.rotation.z = lerp(rig.bodyPivot.rotation.z, 0, 0.25);
    rig.head.rotation.set(-0.08, -torsoTwist * 0.6, 0);

    if (weaponId === 'fists') {
      // Bare-handed Free Fire athletic sprint
      rig.rightArm.rotation.set(-0.25 + swing * 0.92, -0.08, 0.16);
      rig.leftArm.rotation.set(-0.25 - swing * 0.92, 0.08, -0.16);
    } else if (isMelee) {
      // Swept-back melee sprint (Free Fire knife/katana/pan run)
      rig.rightArm.rotation.set(0.58 + swing * 0.12, -0.12, 0.22);
      rig.leftArm.rotation.set(-0.4 - swing * 0.72, 0.08, -0.14);
    } else {
      // Two-handed / chest-carry tactical gun sprint
      rig.rightArm.rotation.set(-0.82 + swing * 0.08, 0.56, -0.18);
      rig.leftArm.rotation.set(-0.76 - swing * 0.14, 0.44, 0.08);
    }
  } else {
    // Standard combat walk or relaxed idle
    const swing = speedNorm > 0.05 ? Math.sin(time * freq) * Math.min(0.7, speedNorm * 0.68) : 0;
    rig.bodyPivot.rotation.y = lerp(rig.bodyPivot.rotation.y, 0, 0.25);
    rig.bodyPivot.rotation.z = lerp(rig.bodyPivot.rotation.z, 0, 0.25);
    rig.head.rotation.set(0, 0, 0);

    if (weaponId === 'fists') {
      rig.rightArm.rotation.set(speedNorm > 0.05 ? swing * 0.72 : -0.18, 0, 0.1);
      rig.leftArm.rotation.set(speedNorm > 0.05 ? -swing * 0.72 : -0.18, 0, -0.1);
    } else if (isMelee) {
      rig.rightArm.rotation.set(-0.42 - recoilKick, 0.08, 0.12);
      rig.leftArm.rotation.set(speedNorm > 0.05 ? -swing * 0.72 : -0.15, 0, -0.06);
    } else {
      rig.rightArm.rotation.set(-0.72 - recoilKick, 0.26, -0.06);
      rig.leftArm.rotation.set(speedNorm > 0.05 ? -0.58 - swing * 0.35 : -0.55, 0.34, 0.05);
    }
  }
}

/**
 * Curved multi-part 3D armored Gloo Wall (Pared Gloo) shield
 */
export function buildGlooWallMesh(): THREE.Group {
  const group = new THREE.Group();
  const segments = 5;
  const radius = 2.7;
  const totalAngle = Math.PI * 0.62;

  const coreMat = new THREE.MeshPhysicalMaterial({
    color: '#0ea5e9',
    emissive: '#0369a1',
    emissiveIntensity: 0.38,
    roughness: 0.16,
    metalness: 0.12,
    transparent: true,
    opacity: 0.88,
  });
  const crystalMat = new THREE.MeshStandardMaterial({
    color: '#7dd3fc',
    emissive: '#0284c7',
    emissiveIntensity: 0.25,
    roughness: 0.22,
    metalness: 0.55,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    roughness: 0.25,
    metalness: 0.82,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.45,
    metalness: 0.72,
  });

  for (let i = 0; i < segments; i++) {
    const a = -totalAngle / 2 + ((i + 0.5) / segments) * totalAngle;
    const panelW = (radius * totalAngle) / segments + 0.06;
    const px = Math.sin(a) * radius;
    const pz = Math.cos(a) * radius - radius;

    // Main translucent gloo barrier panel
    const panel = new THREE.Mesh(new THREE.BoxGeometry(panelW, 2.4, 0.28), coreMat);
    panel.position.set(px, 1.25, pz);
    panel.rotation.y = a;
    panel.castShadow = true;
    panel.receiveShadow = true;
    group.add(panel);

    // Armored base emitter block
    const basePod = new THREE.Mesh(new THREE.BoxGeometry(panelW + 0.04, 0.24, 0.38), baseMat);
    basePod.position.set(px, 0.12, pz);
    basePod.rotation.y = a;
    group.add(basePod);

    // Top beveled metallic crest
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(panelW + 0.04, 0.14, 0.34), frameMat);
    topBar.position.set(px, 2.48, pz);
    topBar.rotation.y = a;
    group.add(topBar);

    // Vertical crystal rib accent
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.1, 0.34), crystalMat);
    rib.position.set(px, 1.28, pz);
    rib.rotation.y = a;
    group.add(rib);
  }

  return group;
}

export interface LobbyArenaBuildResult {
  group: THREE.Group;
  portalVortex: THREE.Mesh;
  skyVortex: THREE.Mesh;
  portalCoreMat: THREE.MeshBasicMaterial;
  petGroup: THREE.Group;
}

/**
 * Multi-part 3D Futuristic Stadium Lobby Stage with Glowing Triangular Portal & Pug Pet
 */
export function buildLobbyArena(
  portalTex: THREE.CanvasTexture,
  skyTex: THREE.CanvasTexture
): LobbyArenaBuildResult {
  const group = new THREE.Group();

  // 1. Twilight Sunset Stadium Sky Cylinder enclosing the lobby view
  const skyDomeMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(new THREE.CylinderGeometry(36, 36, 34, 40, 1, true), skyDomeMat);
  skyDome.position.y = 9.5;
  group.add(skyDome);

  // 2. Curved Stadium Bleachers & Glowing Light Strips in background
  const standMat = new THREE.MeshStandardMaterial({
    color: '#1e1633',
    roughness: 0.65,
    metalness: 0.35,
  });
  const neonStripPink = new THREE.MeshBasicMaterial({ color: '#c084fc' });
  const neonStripWarm = new THREE.MeshBasicMaterial({ color: '#fb923c' });
  const pillarLightMat = new THREE.MeshBasicMaterial({
    color: '#e879f9',
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const stadiumRadius = 21.5;
  const arcSegments = 14;
  for (let i = 0; i < arcSegments; i++) {
    const a = -Math.PI * 0.72 + (i / (arcSegments - 1)) * (Math.PI * 1.44) + Math.PI;
    const sx = Math.sin(a) * stadiumRadius;
    const sz = Math.cos(a) * stadiumRadius;

    const stand = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.2, 2.6), standMat);
    stand.position.set(sx, 2.2, sz);
    stand.rotation.y = a;
    group.add(stand);

    const upperStand = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.4, 3.2), standMat);
    upperStand.position.set(sx * 1.06, 5.6, sz * 1.06);
    upperStand.rotation.y = a;
    group.add(upperStand);

    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(5.4, 0.18, 0.2),
      i % 2 === 0 ? neonStripPink : neonStripWarm
    );
    strip.position.set(Math.sin(a) * (stadiumRadius - 1.35), 3.6, Math.cos(a) * (stadiumRadius - 1.35));
    strip.rotation.y = a;
    group.add(strip);

    if (i % 3 === 1) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 13), pillarLightMat);
      beam.position.set(Math.sin(a) * (stadiumRadius - 2.2), 6.5, Math.cos(a) * (stadiumRadius - 2.2));
      beam.rotation.y = a;
      group.add(beam);
    }
  }

  // 3. Sleek Dark Reflective-Style Arena Stage Floor + Side Wing Blades
  const stageBaseMat = new THREE.MeshStandardMaterial({
    color: '#17152b',
    roughness: 0.28,
    metalness: 0.72,
  });
  const stageDeckMat = new THREE.MeshStandardMaterial({
    color: '#231942',
    roughness: 0.24,
    metalness: 0.65,
  });
  const purpleGlowMat = new THREE.MeshStandardMaterial({
    color: '#a855f7',
    emissive: '#9333ea',
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 1.25,
    roughness: 0.2,
  });

  const mainStage = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.6, 0.36, 12), stageBaseMat);
  mainStage.position.y = 0.06;
  mainStage.receiveShadow = true;
  group.add(mainStage);

  const centerDeck = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.2, 0.4, 8), stageDeckMat);
  centerDeck.position.y = 0.07;
  centerDeck.receiveShadow = true;
  group.add(centerDeck);

  // Glowing front stage strip
  const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.08, 0.14), cyanGlowMat);
  frontTrim.position.set(0, 0.27, 3.15);
  group.add(frontTrim);

  const stageRing = new THREE.Mesh(new THREE.TorusGeometry(4.95, 0.045, 8, 32), purpleGlowMat);
  stageRing.rotation.x = Math.PI / 2;
  stageRing.position.y = 0.27;
  group.add(stageRing);

  // Angled metallic side wings (left & right silhouette from photo)
  [-1, 1].forEach((side) => {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.75, 0.25), stageBaseMat);
    wing.position.set(side * 3.85, 0.82, -1.35);
    wing.rotation.z = side * 0.34;
    wing.rotation.y = side * -0.28;
    group.add(wing);

    const wingEdge = new THREE.Mesh(new THREE.BoxGeometry(3.45, 0.08, 0.3), purpleGlowMat);
    wingEdge.position.set(side * 3.85, 1.2, -1.35);
    wingEdge.rotation.z = side * 0.34;
    wingEdge.rotation.y = side * -0.28;
    group.add(wingEdge);
  });

  // 4. Glowing Purple-Violet Triangular Energy Portal Behind Character
  const portalGroup = new THREE.Group();
  portalGroup.position.set(0.62, 0.24, -3.15);
  portalGroup.rotation.y = -0.14;
  group.add(portalGroup);

  // Inner filled triangle vortex
  const triShape = new THREE.Shape();
  triShape.moveTo(-2.35, 0);
  triShape.lineTo(2.35, 0);
  triShape.lineTo(0, 4.65);
  triShape.closePath();

  const triGeo = new THREE.ShapeGeometry(triShape);
  const portalCoreMat = new THREE.MeshBasicMaterial({
    map: portalTex,
    color: '#c4b5fd',
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const portalTriangle = new THREE.Mesh(triGeo, portalCoreMat);
  portalGroup.add(portalTriangle);

  // Rotating circular swirling vortex disc layered inside + sky swirl behind apex
  const portalVortex = new THREE.Mesh(
    new THREE.CircleGeometry(1.75, 32),
    new THREE.MeshBasicMaterial({
      map: portalTex,
      color: '#e9d5ff',
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  portalVortex.position.set(0, 1.85, 0.05);
  portalGroup.add(portalVortex);

  const skyVortex = new THREE.Mesh(
    new THREE.CircleGeometry(3.4, 32),
    new THREE.MeshBasicMaterial({
      map: portalTex,
      color: '#a78bfa',
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  skyVortex.position.set(0, 4.75, -0.35);
  portalGroup.add(skyVortex);

  // 3 Sharp glowing triangle frame beams
  const beamMat = new THREE.MeshBasicMaterial({ color: '#e0e7ff' });
  const leftBeamLen = Math.hypot(2.35, 4.65);
  const leftBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, leftBeamLen, 8), beamMat);
  leftBeam.position.set(-1.175, 2.325, 0.04);
  leftBeam.rotation.z = -Math.atan2(2.35, 4.65);

  const rightBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, leftBeamLen, 8), beamMat);
  rightBeam.position.set(1.175, 2.325, 0.04);
  rightBeam.rotation.z = Math.atan2(2.35, 4.65);

  const baseBeam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 4.7, 8), cyanGlowMat);
  baseBeam.rotation.z = Math.PI / 2;
  baseBeam.position.set(0, 0.04, 0.05);
  portalGroup.add(leftBeam, rightBeam, baseBeam);

  // 5. 3D Pug Companion Pet in Orange-Gold Tuxedo Suit
  const petGroup = new THREE.Group();
  petGroup.position.set(0.86, 0.27, 0.42);
  petGroup.rotation.y = -0.22;
  group.add(petGroup);

  const suitMat = new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.45, metalness: 0.15 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
  const tieMat = new THREE.MeshStandardMaterial({ color: '#991b1b', roughness: 0.4 });
  const pugFurMat = new THREE.MeshStandardMaterial({ color: '#b08d6a', roughness: 0.8 });
  const pugMaskMat = new THREE.MeshStandardMaterial({ color: '#262124', roughness: 0.72 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.1, metalness: 0.35 });
  const eyeShineMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  // Little legs & boots
  [-0.1, 0.1].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.06, 0.22, 10), suitMat);
    leg.position.set(lx, 0.14, 0);
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.16), pugMaskMat);
    boot.position.set(lx, 0.035, 0.02);
    petGroup.add(leg, boot);
  });

  // Torso jacket + white vest + bowtie
  const petTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.34, 12), suitMat);
  petTorso.position.y = 0.4;
  petTorso.castShadow = true;
  petGroup.add(petTorso);

  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.06), shirtMat);
  shirtFront.position.set(0, 0.42, 0.155);
  const bowtie = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.04), tieMat);
  bowtie.position.set(0, 0.52, 0.18);
  petGroup.add(shirtFront, bowtie);

  // Arms
  [-0.22, 0.22].forEach((ax, idx) => {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.24, 8), suitMat);
    arm.position.set(ax, 0.4, 0.03);
    arm.rotation.z = idx === 0 ? 0.25 : -0.45;
    arm.rotation.x = idx === 0 ? -0.15 : -0.55;
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), pugMaskMat);
    paw.position.set(ax * 1.05, idx === 0 ? 0.29 : 0.48, idx === 0 ? 0.08 : 0.15);
    petGroup.add(arm, paw);
  });

  // Pug Head + Snout + Floppy Ears + Glossy Eyes
  const pugHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), pugFurMat);
  pugHead.scale.set(1.06, 0.95, 1.02);
  pugHead.position.set(0, 0.72, 0.02);
  pugHead.castShadow = true;
  petGroup.add(pugHead);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 10), pugMaskMat);
  muzzle.scale.set(1.15, 0.78, 0.9);
  muzzle.position.set(0, 0.67, 0.19);
  petGroup.add(muzzle);

  [-0.1, 0.1].forEach((ex) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), eyeMat);
    eye.position.set(ex, 0.76, 0.19);
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), eyeShineMat);
    glint.position.set(ex + 0.016, 0.78, 0.23);
    petGroup.add(eye, glint);
  });

  [-0.19, 0.19].forEach((earX, idx) => {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.07), pugMaskMat);
    ear.position.set(earX, 0.81, 0.03);
    ear.rotation.z = idx === 0 ? 0.36 : -0.36;
    petGroup.add(ear);
  });

  return { group, portalVortex, skyVortex, portalCoreMat, petGroup };
}


export interface DropPlaneAnimOptions {
  rampOpen?: number;
  engineRev?: number;
  jumpReady?: boolean;
  bankRad?: number;
  pitchRad?: number;
}

interface DropPlaneRig {
  airframe: THREE.Group;
  propHubs: THREE.Group[];
  propBlurMats: THREE.MeshBasicMaterial[];
  rampPivot: THREE.Group;
  upperDoorPivot: THREE.Group;
  jumpLightMat: THREE.MeshStandardMaterial;
  bayGlowMat: THREE.MeshBasicMaterial;
  exhaustMats: THREE.MeshBasicMaterial[];
  contrailMats: THREE.MeshBasicMaterial[];
  portStrobeMat: THREE.MeshBasicMaterial;
  starboardStrobeMat: THREE.MeshBasicMaterial;
  beaconStrobeMat: THREE.MeshBasicMaterial;
  portHalo: THREE.Mesh;
  starboardHalo: THREE.Mesh;
  beaconHalo: THREE.Mesh;
}

function createPlaneLiveryTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Base tactical white-silver upper body + deep slate lower band
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#cbd5e1');
  bg.addColorStop(0.56, '#94a3b8');
  bg.addColorStop(0.6, '#1e293b');
  bg.addColorStop(1, '#0f172a');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 256);

  // Subtle metallic panel seams
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 2;
  for (let x = 64; x < 1024; x += 96) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, 74);
  ctx.lineTo(1024, 74);
  ctx.moveTo(0, 154);
  ctx.lineTo(1024, 154);
  ctx.stroke();

  // Signature Free Fire amber-gold & blazing-orange racing stripe
  ctx.fillStyle = '#0b1120';
  ctx.fillRect(0, 102, 1024, 58);

  const stripe = ctx.createLinearGradient(0, 102, 1024, 102);
  stripe.addColorStop(0, '#ea580c');
  stripe.addColorStop(0.5, '#f59e0b');
  stripe.addColorStop(1, '#fbbf24');
  ctx.fillStyle = stripe;
  ctx.fillRect(0, 148, 1024, 14);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 97, 1024, 7);

  // Diagonal tactical chevrons (forward & aft)
  const drawChevrons = (startX: number, count: number, color: string) => {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i++) {
      const cx = startX + i * 38;
      ctx.beginPath();
      ctx.moveTo(cx, 156);
      ctx.lineTo(cx + 22, 156);
      ctx.lineTo(cx + 46, 98);
      ctx.lineTo(cx + 24, 98);
      ctx.closePath();
      ctx.fill();
    }
  };
  drawChevrons(34, 3, '#f97316');
  drawChevrons(848, 3, '#fbbf24');

  // Crisp porthole windows along upper cabin
  for (let i = 0; i < 6; i++) {
    const wx = 228 + i * 96;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(wx - 14, 38, 28, 22, 7);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.roundRect(wx - 10, 42, 20, 12, 4);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(wx - 14, 38, 28, 22, 7);
    ctx.stroke();
  }

  // Bold BATTLE ROYALE side lettering
  ctx.font = '900 38px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('BATTLE ROYALE', 506, 128);

  // Small tactical stencil unit tag
  ctx.font = '800 18px "Chakra Petch", sans-serif';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('FF · 01', 214, 198);
  ctx.fillText('BERMUDA DROP', 776, 198);

  // Hazard notch lines near rear door
  ctx.fillStyle = '#f59e0b';
  for (let i = 0; i < 5; i++) {
    ctx.fillRect(58 + i * 18, 194, 10, 18);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPlaneTailTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, 256, 256);

  // Bold twin amber/orange upward Free Fire-inspired chevrons
  const drawChevron = (cy: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(42, cy + 44);
    ctx.lineTo(128, cy - 38);
    ctx.lineTo(214, cy + 44);
    ctx.lineTo(214, cy + 78);
    ctx.lineTo(128, cy - 4);
    ctx.lineTo(42, cy + 78);
    ctx.closePath();
    ctx.fill();
  };
  drawChevron(84, '#fbbf24');
  drawChevron(140, '#ea580c');

  // Crisp BR stencil beneath
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 42px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BR', 128, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPropBlurTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = 128;
  const cy = 128;
  ctx.clearRect(0, 0, 256, 256);

  const radial = ctx.createRadialGradient(cx, cy, 18, cx, cy, 122);
  radial.addColorStop(0, 'rgba(226, 232, 240, 0.0)');
  radial.addColorStop(0.24, 'rgba(15, 23, 42, 0.34)');
  radial.addColorStop(0.76, 'rgba(30, 41, 59, 0.22)');
  radial.addColorStop(0.91, 'rgba(251, 191, 36, 0.52)');
  radial.addColorStop(1, 'rgba(251, 191, 36, 0.0)');
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(cx, cy, 122, 0, Math.PI * 2);
  ctx.fill();

  // Four blurred blade wedges
  for (let i = 0; i < 4; i++) {
    const a0 = (i * Math.PI) / 2;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, 118, a0, a0 + 0.42);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftGlowTexture(innerHex: string, outerRgba: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.45, outerRgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Iconic Free Fire-style Battle Royale C-130 tactical drop plane.
 * Local +Z = nose, -Z = rear cargo jump ramp & tail fin, +Y = up.
 */
export function buildDropPlane(): THREE.Group {
  const group = new THREE.Group();
  const airframe = new THREE.Group();
  group.add(airframe);

  // Materials
  const upperHullMat = new THREE.MeshStandardMaterial({
    color: '#cbd5e1',
    roughness: 0.38,
    metalness: 0.42,
  });
  const gunmetalMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.46,
    metalness: 0.58,
  });
  const obsidianMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.5,
    metalness: 0.52,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    roughness: 0.32,
    metalness: 0.38,
  });
  const blazeMat = new THREE.MeshStandardMaterial({
    color: '#ea580c',
    roughness: 0.34,
    metalness: 0.36,
  });
  const bayInteriorMat = new THREE.MeshStandardMaterial({
    color: '#172033',
    roughness: 0.72,
    metalness: 0.35,
  });
  const cockpitGlassMat = new THREE.MeshStandardMaterial({
    color: '#0c192c',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.28,
    roughness: 0.12,
    metalness: 0.88,
  });
  const jumpLightMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.1,
  });

  // 1. Main C-130 squircle cargo fuselage (z = -5.4 -> +6.6)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-1.85, -1.75);
  hullShape.lineTo(1.85, -1.75);
  hullShape.quadraticCurveTo(2.42, -1.65, 2.42, -0.95);
  hullShape.lineTo(2.42, 0.85);
  hullShape.quadraticCurveTo(2.38, 1.98, 1.25, 2.28);
  hullShape.lineTo(-1.25, 2.28);
  hullShape.quadraticCurveTo(-2.38, 1.98, -2.42, 0.85);
  hullShape.lineTo(-2.42, -0.95);
  hullShape.quadraticCurveTo(-2.42, -1.65, -1.85, -1.75);

  const mainFuselageGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 12.0,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 10,
  });
  const mainFuselage = new THREE.Mesh(mainFuselageGeo, upperHullMat);
  mainFuselage.position.z = -5.4;
  airframe.add(mainFuselage);

  // Dark charcoal lower belly armor pan
  const bellyPan = new THREE.Mesh(new THREE.BoxGeometry(4.35, 0.92, 12.4), obsidianMat);
  bellyPan.position.set(0, -1.42, 0.6);
  airframe.add(bellyPan);

  // Amber belly keel accent strip
  const bellyStripe = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 11.6), amberMat);
  bellyStripe.position.set(0, -1.88, 0.6);
  airframe.add(bellyStripe);

  // Flank livery decals (port +X and starboard -X, crisp right-reading)
  const liveryTex = createPlaneLiveryTexture();
  if (liveryTex) {
    const liveryMat = new THREE.MeshStandardMaterial({
      map: liveryTex,
      roughness: 0.36,
      metalness: 0.32,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const portDecal = new THREE.Mesh(new THREE.PlaneGeometry(11.1, 2.55), liveryMat);
    portDecal.rotation.y = Math.PI / 2;
    portDecal.position.set(2.49, -0.02, 0.55);
    portDecal.castShadow = false;
    const starDecal = new THREE.Mesh(new THREE.PlaneGeometry(11.1, 2.55), liveryMat);
    starDecal.rotation.y = -Math.PI / 2;
    starDecal.position.set(-2.49, -0.02, 0.55);
    starDecal.castShadow = false;
    airframe.add(portDecal, starDecal);
  }

  // Dorsal spine wingbox hump + SATCOM dome + blade antennas
  const dorsalSpine = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.68, 9.6), gunmetalMat);
  dorsalSpine.position.set(0, 2.48, 0.4);
  const spineTrim = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.12, 9.2), amberMat);
  spineTrim.position.set(0, 2.84, 0.4);
  const satcom = new THREE.Mesh(new THREE.SphereGeometry(0.82, 14, 10), obsidianMat);
  satcom.scale.set(0.95, 0.48, 1.85);
  satcom.position.set(0, 2.88, -1.6);
  const ant1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.55), obsidianMat);
  ant1.position.set(0, 3.08, 3.6);
  ant1.rotation.x = -0.35;
  const ant2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.45), obsidianMat);
  ant2.position.set(0, 2.96, -4.2);
  ant2.rotation.x = -0.32;
  airframe.add(dorsalSpine, spineTrim, satcom, ant1, ant2);

  // 2. Sculpted stepped forward fuselage, cockpit visor & radome nose (z = +6.5 -> +12.7)
  const noseBody = new THREE.Mesh(new THREE.CylinderGeometry(1.48, 2.46, 3.6, 16), upperHullMat);
  noseBody.rotation.x = Math.PI / 2;
  noseBody.scale.set(0.96, 1, 0.82);
  noseBody.position.set(0, -0.1, 8.35);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(1.48, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), obsidianMat);
  noseTip.rotation.x = Math.PI / 2;
  noseTip.scale.set(0.96, 1.68, 0.82);
  noseTip.position.set(0, -0.22, 10.12);

  const noseCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.58, 0.36, 16), blazeMat);
  noseCollar.rotation.x = Math.PI / 2;
  noseCollar.scale.set(0.96, 1, 0.82);
  noseCollar.position.set(0, -0.19, 10.02);

  const noseBelly = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.72, 3.2), obsidianMat);
  noseBelly.position.set(0, -1.4, 8.1);
  noseBelly.rotation.x = -0.16;

  // Raised flight deck brow
  const flightDeck = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.92, 2.55), gunmetalMat);
  flightDeck.position.set(0, 1.48, 7.65);
  flightDeck.rotation.x = 0.22;

  // Wrap-around dark tinted 3-pane cockpit windshield
  const visorCenter = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.62, 0.14), cockpitGlassMat);
  visorCenter.position.set(0, 1.32, 8.95);
  visorCenter.rotation.x = -0.52;
  const visorPort = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.14), cockpitGlassMat);
  visorPort.position.set(1.36, 1.24, 8.52);
  visorPort.rotation.set(-0.32, 0.72, 0.14);
  const visorStar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.56, 0.14), cockpitGlassMat);
  visorStar.position.set(-1.36, 1.24, 8.52);
  visorStar.rotation.set(-0.32, -0.72, -0.14);

  // Twin cockpit eyebrow accent trim
  const browTrim = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.3), amberMat);
  browTrim.position.set(0, 1.72, 8.72);

  airframe.add(noseBody, noseTip, noseCollar, noseBelly, flightDeck, visorCenter, visorPort, visorStar, browTrim);

  // 3. Signature C-130 landing-gear belly sponsons
  [-1, 1].forEach((side) => {
    const sponson = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.62, 5.2, 10), gunmetalMat);
    sponson.rotation.x = Math.PI / 2;
    sponson.scale.set(0.82, 1, 1.15);
    sponson.position.set(side * 2.55, -1.25, -0.4);
    const sCapF = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), obsidianMat);
    sCapF.scale.set(0.82, 1.15, 1.35);
    sCapF.position.set(side * 2.55, -1.25, 2.2);
    const sCapB = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8), obsidianMat);
    sCapB.scale.set(0.82, 1.15, 1.45);
    sCapB.position.set(side * 2.55, -1.25, -3.0);
    const sStripe = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 4.4), amberMat);
    sStripe.position.set(side * 3.06, -1.18, -0.4);
    airframe.add(sponson, sCapF, sCapB, sStripe);
  });

  // 4. Upswept rear tail cone & hollow cargo jump bay (z = -5.4 -> -11.9)
  const bayLeft = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.05, 5.8), upperHullMat);
  bayLeft.position.set(1.98, 0.42, -8.2);
  bayLeft.rotation.y = -0.09;
  const bayRight = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.05, 5.8), upperHullMat);
  bayRight.position.set(-1.98, 0.42, -8.2);
  bayRight.rotation.y = 0.09;
  const bayRoof = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.46, 6.4), upperHullMat);
  bayRoof.position.set(0, 1.98, -8.5);
  const bayRoofTrim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 6.0), gunmetalMat);
  bayRoofTrim.position.set(0, 2.22, -8.5);
  const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(3.7, 0.28, 1.8), bayInteriorMat);
  bayFloor.position.set(0, -1.55, -5.9);
  const bayBackWall = new THREE.Mesh(new THREE.BoxGeometry(3.7, 3.1, 0.24), bayInteriorMat);
  bayBackWall.position.set(0, 0.25, -5.35);

  // Rear dark tail bumper cap behind ramp opening
  const tailCap = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.42, 2.3, 10), gunmetalMat);
  tailCap.rotation.x = Math.PI / 2;
  tailCap.scale.set(1.1, 1, 0.78);
  tailCap.position.set(0, 1.42, -12.1);

  // Side accent stripes wrapping onto rear bay walls
  [-1, 1].forEach((side) => {
    const rearBand = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 5.5), obsidianMat);
    rearBand.position.set(side * 2.18, 0.24, -8.2);
    rearBand.rotation.y = side * -0.09;
    const rearAmber = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.22, 5.4), amberMat);
    rearAmber.position.set(side * 2.19, -0.18, -8.2);
    rearAmber.rotation.y = side * -0.09;
    airframe.add(rearBand, rearAmber);

    // Interior cargo jump benches
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 3.6), gunmetalMat);
    bench.position.set(side * 1.46, -0.62, -7.2);
    airframe.add(bench);
  });

  // Interior overhead jump-status bar & glowing bay flood strip
  const jumpLightBar = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 0.28), jumpLightMat);
  jumpLightBar.position.set(0, 1.56, -9.85);
  const jumpBulbL = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), jumpLightMat);
  jumpBulbL.position.set(1.55, 1.28, -10.55);
  const jumpBulbR = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), jumpLightMat);
  jumpBulbR.position.set(-1.55, 1.28, -10.55);

  const glowTex = createSoftGlowTexture('#ffffff', 'rgba(255,255,255,0.45)');
  const bayGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex ?? undefined,
    color: '#ef4444',
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const bayGlow = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.2), bayGlowMat);
  bayGlow.position.set(0, 0.25, -10.6);
  bayGlow.castShadow = false;

  airframe.add(
    bayLeft,
    bayRight,
    bayRoof,
    bayRoofTrim,
    bayFloor,
    bayBackWall,
    tailCap,
    jumpLightBar,
    jumpBulbL,
    jumpBulbR,
    bayGlow
  );

  // Hinged rear cargo jump ramp (rotates around X at z = -5.9)
  const rampPivot = new THREE.Group();
  rampPivot.position.set(0, -1.52, -5.9);
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.24, 5.15), gunmetalMat);
  rampDeck.position.set(0, 0, -2.56);
  const rampLip = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.14, 0.55), amberMat);
  rampLip.position.set(0, 0.06, -4.92);
  rampPivot.add(rampDeck, rampLip);
  for (let i = 0; i < 6; i++) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.08, 0.16), obsidianMat);
    rib.position.set(0, 0.14, -0.6 - i * 0.72);
    rampPivot.add(rib);
  }
  airframe.add(rampPivot);

  // Upper hinged cargo pressure door
  const upperDoorPivot = new THREE.Group();
  upperDoorPivot.position.set(0, 1.56, -10.8);
  const upperDoor = new THREE.Mesh(new THREE.BoxGeometry(3.18, 1.38, 0.22), obsidianMat);
  upperDoor.position.set(0, -0.68, 0);
  const upperDoorStripe = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.24, 0.25), blazeMat);
  upperDoorStripe.position.set(0, -1.16, 0);
  upperDoorPivot.add(upperDoor, upperDoorStripe);
  airframe.add(upperDoorPivot);

  // 5. High-mounted tapered swept wings + winglets + 4 turboprops
  const propHubs: THREE.Group[] = [];
  const propBlurMats: THREE.MeshBasicMaterial[] = [];
  const exhaustMats: THREE.MeshBasicMaterial[] = [];
  const contrailMats: THREE.MeshBasicMaterial[] = [];
  const propBlurTex = createPropBlurTexture();

  [-1, 1].forEach((side) => {
    // Wing planform in XY (X = span, Y = -Z after rotation.x = -PI/2)
    const wShape = new THREE.Shape();
    wShape.moveTo(0, -2.55);
    wShape.lineTo(15.2, -1.05);
    wShape.lineTo(15.2, 0.85);
    wShape.lineTo(0, 2.75);
    wShape.closePath();

    const wGeo = new THREE.ExtrudeGeometry(wShape, {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    const wing = new THREE.Mesh(wGeo, upperHullMat);
    wing.rotation.x = -Math.PI / 2;
    wing.scale.x = side;
    wing.position.set(side * 0.9, 1.88, 1.35);
    wing.rotation.z = side * -0.028;
    airframe.add(wing);

    // Dark leading edge armor bar
    const leadEdge = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.36, 0.42), obsidianMat);
    leadEdge.position.set(side * 8.4, 1.84, 3.16);
    leadEdge.rotation.set(0, side * -0.125, side * -0.028);
    airframe.add(leadEdge);

    // Signature amber-gold & orange wing tactical bands
    const wingBandOuter = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.48, 2.25), amberMat);
    wingBandOuter.position.set(side * 12.8, 1.72, 1.52);
    wingBandOuter.rotation.set(0, side * -0.06, side * -0.028);
    const wingBandInner = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 2.95), blazeMat);
    wingBandInner.position.set(side * 7.6, 1.86, 1.48);
    wingBandInner.rotation.set(0, side * -0.06, side * -0.028);
    airframe.add(wingBandOuter, wingBandInner);

    // Upturned aerodynamic winglet
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.95, 1.72), gunmetalMat);
    winglet.position.set(side * 16.08, 2.52, 1.16);
    winglet.rotation.z = side * -0.18;
    const wingletTip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 1.76), amberMat);
    wingletTip.position.set(side * 16.22, 3.22, 1.16);
    wingletTip.rotation.z = side * -0.18;
    airframe.add(winglet, wingletTip);

    // Under-wing aerodynamic contrail ribbon (additive, depthWrite: false)
    const contrailMat = new THREE.MeshBasicMaterial({
      color: '#e0f2fe',
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const trailH = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 22), contrailMat);
    trailH.rotation.x = Math.PI / 2;
    trailH.position.set(side * 16.2, 3.25, -10.4);
    trailH.castShadow = false;
    const trailV = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 22), contrailMat);
    trailV.rotation.set(Math.PI / 2, Math.PI / 2, 0);
    trailV.position.set(side * 16.2, 3.25, -10.4);
    trailV.castShadow = false;
    airframe.add(trailH, trailV);
    contrailMats.push(contrailMat);

    // 2 Turboprop engine nacelles per wing (inner & outer)
    [
      { x: 5.2, z: 3.15, y: 1.78, scale: 1.04 },
      { x: 10.1, z: 2.55, y: 1.66, scale: 0.94 },
    ].forEach((eng) => {
      const nacelle = new THREE.Group();
      nacelle.position.set(side * eng.x, eng.y, eng.z);
      nacelle.scale.setScalar(eng.scale);

      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.56, 3.6, 12), gunmetalMat);
      pod.rotation.x = Math.PI / 2;
      const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.71, 0.72, 0.52, 12), amberMat);
      cowl.rotation.x = Math.PI / 2;
      cowl.position.z = 1.62;
      const intake = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.44, 1.35), obsidianMat);
      intake.position.set(0, -0.58, 1.12);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 0.75, 10), obsidianMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.z = -2.02;

      const exhaustMat = new THREE.MeshBasicMaterial({
        color: '#fb923c',
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const exhaustGlow = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.55, 8), exhaustMat);
      exhaustGlow.rotation.x = -Math.PI / 2;
      exhaustGlow.position.z = -2.95;
      exhaustGlow.castShadow = false;
      exhaustMats.push(exhaustMat);

      // Spinning 4-blade propeller hub
      const hub = new THREE.Group();
      hub.position.z = 2.08;
      const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.82, 10), obsidianMat);
      spinner.rotation.x = Math.PI / 2;
      spinner.position.z = 0.25;
      hub.add(spinner);

      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.95, 0.06), obsidianMat);
        const angle = (b * Math.PI) / 2;
        blade.position.set(Math.cos(angle) * 0.98, Math.sin(angle) * 0.98, 0.02);
        blade.rotation.z = angle + Math.PI / 2;
        blade.rotation.y = 0.24;
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.26, 0.07), amberMat);
        tip.position.y = 0.86;
        blade.add(tip);
        hub.add(blade);
      }

      const blurMat = new THREE.MeshBasicMaterial({
        map: propBlurTex ?? undefined,
        color: '#f8fafc',
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const blurDisc = new THREE.Mesh(new THREE.CircleGeometry(2.02, 24), blurMat);
      blurDisc.position.z = 0.04;
      blurDisc.castShadow = false;
      hub.add(blurDisc);
      propHubs.push(hub);
      propBlurMats.push(blurMat);

      nacelle.add(pod, cowl, intake, exhaust, exhaustGlow, hub);
      airframe.add(nacelle);
    });
  });

  // 6. Towering swept vertical tail fin & Free Fire chevron decals
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(5.6, 0);
  finShape.lineTo(3.2, 1.05);
  finShape.lineTo(1.75, 5.95);
  finShape.lineTo(-0.35, 5.95);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.36,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.07,
    bevelSegments: 2,
  });
  const tailFin = new THREE.Mesh(finGeo, gunmetalMat);
  tailFin.rotation.y = -Math.PI / 2;
  tailFin.position.set(0.18, 2.02, -11.95);
  airframe.add(tailFin);

  // Amber top cap stripe on tail fin
  const finCap = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 2.25), amberMat);
  finCap.position.set(0, 7.82, -11.2);
  airframe.add(finCap);

  const tailTex = createPlaneTailTexture();
  if (tailTex) {
    const tailDecalMat = new THREE.MeshStandardMaterial({
      map: tailTex,
      transparent: true,
      roughness: 0.34,
      metalness: 0.3,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    [-1, 1].forEach((side) => {
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(2.15, 2.55), tailDecalMat);
      decal.rotation.y = side * (Math.PI / 2);
      decal.position.set(side * 0.27, 5.45, -10.85);
      decal.castShadow = false;
      airframe.add(decal);
    });
  }

  // Twin swept horizontal stabilizers
  [-1, 1].forEach((side) => {
    const hShape = new THREE.Shape();
    hShape.moveTo(0, -1.25);
    hShape.lineTo(5.6, -0.58);
    hShape.lineTo(5.6, 0.42);
    hShape.lineTo(0, 1.42);
    hShape.closePath();
    const hGeo = new THREE.ExtrudeGeometry(hShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.05,
      bevelSegments: 2,
    });
    const hStab = new THREE.Mesh(hGeo, upperHullMat);
    hStab.rotation.x = -Math.PI / 2;
    hStab.scale.x = side;
    hStab.position.set(side * 0.2, 2.22, -10.75);
    const hTip = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.36, 1.1), amberMat);
    hTip.position.set(side * 5.2, 2.34, -10.82);
    airframe.add(hStab, hTip);
  });

  // 7. Navigation strobes (port +X red, starboard -X green, dorsal/tail white-red beacon)
  const makeStrobe = (color: string, x: number, y: number, z: number, haloSize: number) => {
    const mat = new THREE.MeshBasicMaterial({ color });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), mat);
    bulb.position.set(x, y, z);
    bulb.castShadow = false;
    const haloMat = new THREE.MeshBasicMaterial({
      map: glowTex ?? undefined,
      color,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(haloSize, haloSize), haloMat);
    halo.position.set(x, y, z);
    halo.castShadow = false;
    airframe.add(bulb, halo);
    return { mat, halo };
  };

  const portStrobe = makeStrobe('#ef4444', 16.36, 3.48, 1.18, 2.6);
  const starboardStrobe = makeStrobe('#22c55e', -16.36, 3.48, 1.18, 2.6);
  const beaconStrobe = makeStrobe('#fef08a', 0, 8.15, -11.35, 3.2);

  const rig: DropPlaneRig = {
    airframe,
    propHubs,
    propBlurMats,
    rampPivot,
    upperDoorPivot,
    jumpLightMat,
    bayGlowMat,
    exhaustMats,
    contrailMats,
    portStrobeMat: portStrobe.mat,
    starboardStrobeMat: starboardStrobe.mat,
    beaconStrobeMat: beaconStrobe.mat,
    portHalo: portStrobe.halo,
    starboardHalo: starboardStrobe.halo,
    beaconHalo: beaconStrobe.halo,
  };
  group.userData.planeRig = rig;
  animateDropPlane(group, 0, 0, { rampOpen: 0, engineRev: 1, jumpReady: false, bankRad: 0, pitchRad: 0 });
  return group;
}

/**
 * Animates spinning propellers, rear jump ramp, bay light, contrails, and nav strobes.
 * Zero per-frame allocations.
 */
export function animateDropPlane(
  group: THREE.Group,
  timeSec: number,
  dt: number,
  opts?: DropPlaneAnimOptions
): void {
  const rig = group.userData.planeRig as DropPlaneRig | undefined;
  if (!rig) return;

  const rampOpen = Math.max(0, Math.min(1, opts?.rampOpen ?? 0));
  const engineRev = Math.max(0.4, Math.min(1.8, opts?.engineRev ?? 1));
  const jumpReady = Boolean(opts?.jumpReady);
  const bankRad = opts?.bankRad ?? 0;
  const pitchRad = opts?.pitchRad ?? 0;

  // Gentle banking + slight high-altitude airframe bob
  rig.airframe.rotation.z = bankRad + Math.sin(timeSec * 0.85) * 0.014;
  rig.airframe.rotation.x = pitchRad + Math.cos(timeSec * 1.15) * 0.008;

  // Rapidly spin 4 propellers (alternating directions for symmetry)
  const spinDelta = dt * (34 * engineRev);
  for (let i = 0; i < rig.propHubs.length; i++) {
    const dir = i % 2 === 0 ? 1 : -1;
    rig.propHubs[i].rotation.z += spinDelta * dir;
  }
  const blurOpacity = 0.5 + 0.14 * engineRev;
  for (let i = 0; i < rig.propBlurMats.length; i++) {
    rig.propBlurMats[i].opacity = blurOpacity;
  }

  // Open/close rear cargo jump ramp & upper pressure door (door tucks inward)
  rig.rampPivot.rotation.x = 0.34 - rampOpen * 0.78;
  rig.upperDoorPivot.rotation.x = -rampOpen * 1.42;

  // Jump-ready cargo bay light (red pulsing during wait -> bright emerald green on drop)
  if (jumpReady) {
    rig.jumpLightMat.color.setHex(0x22c55e);
    rig.jumpLightMat.emissive.setHex(0x22c55e);
    rig.jumpLightMat.emissiveIntensity = 2.4 + Math.sin(timeSec * 7.5) * 0.45;
    rig.bayGlowMat.color.setHex(0x4ade80);
    rig.bayGlowMat.opacity = 0.16 + rampOpen * 0.28;
  } else {
    rig.jumpLightMat.color.setHex(0xef4444);
    rig.jumpLightMat.emissive.setHex(0xef4444);
    rig.jumpLightMat.emissiveIntensity = 1.6 + Math.sin(timeSec * 3.2) * 0.55;
    rig.bayGlowMat.color.setHex(0xef4444);
    rig.bayGlowMat.opacity = 0.06;
  }

  // Engine exhaust glow shimmer
  const exOp = (0.3 + 0.12 * Math.sin(timeSec * 19)) * engineRev;
  for (let i = 0; i < rig.exhaustMats.length; i++) {
    rig.exhaustMats[i].opacity = exOp;
  }

  // Wingtip contrail intensity
  const trailOp = 0.18 + 0.08 * engineRev + Math.sin(timeSec * 2.4) * 0.025;
  for (let i = 0; i < rig.contrailMats.length; i++) {
    rig.contrailMats[i].opacity = trailOp;
  }

  // Crisp alternating aviation strobe flashes
  const flash = Math.sin(timeSec * 6.2) > 0.72;
  const beaconOn = Math.sin(timeSec * 4.4) > 0.58;
  rig.portStrobeMat.color.setHex(flash ? 0xfca5a5 : 0xdc2626);
  rig.starboardStrobeMat.color.setHex(flash ? 0x86efac : 0x16a34a);
  rig.beaconStrobeMat.color.setHex(beaconOn ? 0xffffff : 0xf59e0b);
  const wingHaloScale = flash ? 1.35 : 0.72;
  rig.portHalo.scale.set(wingHaloScale, wingHaloScale, 1);
  rig.starboardHalo.scale.set(wingHaloScale, wingHaloScale, 1);
  const bScale = beaconOn ? 1.45 : 0.65;
  rig.beaconHalo.scale.set(bScale, bScale, 1);
}

/**
 * Multi-part Military Jeep prop for cover
 */
export function buildJeepProp(): THREE.Group {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#3f4f38', roughness: 0.55, metalness: 0.3 });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#171717', roughness: 0.85, metalness: 0.05 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.15, metalness: 0.85 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 4.2), bodyMat);
  chassis.position.y = 0.85;
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 2.0), bodyMat);
  cab.position.set(0, 1.65, -0.35);
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.55, 0.08), glassMat);
  windshield.position.set(0, 1.65, 0.66);
  windshield.rotation.x = -0.2;

  group.add(chassis, cab, windshield);

  const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.35, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [
    [-1.05, 0.45, 1.35],
    [1.05, 0.45, 1.35],
    [-1.05, 0.45, -1.35],
    [1.05, 0.45, -1.35],
  ].forEach(([wx, wy, wz]) => {
    const wheel = new THREE.Mesh(wheelGeo, tireMat);
    wheel.position.set(wx, wy, wz);
    group.add(wheel);
  });

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return group;
}

export interface IslandBuildResult {
  colliders: ColliderBox[];
  wallMeshes: THREE.Object3D[];
  spawnPoints: THREE.Vector3[];
}

/**
 * Builds the entire Bermuda-inspired island: terrain, ocean, roads, Clock Tower, Factory, Pochinok, Peak, Observatory, trees, rocks, and jeeps.
 */
export function buildBermudaIsland(
  scene: THREE.Scene,
  textures: {
    grass: THREE.CanvasTexture;
    road: THREE.CanvasTexture;
    wallWarm: THREE.CanvasTexture;
    wallCool: THREE.CanvasTexture;
    containerRed: THREE.CanvasTexture;
    containerBlue: THREE.CanvasTexture;
    crate: THREE.CanvasTexture;
  }
): IslandBuildResult {
  const colliders: ColliderBox[] = [];
  const wallMeshes: THREE.Object3D[] = [];
  const spawnPoints: THREE.Vector3[] = [];

  // 1. Procedural Displaced Terrain
  const terrainSize = 860;
  const segs = 130;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, segs, segs);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  const cGrass = new THREE.Color('#ffffff');
  const cSand = new THREE.Color('#e2c68d');
  const cRock = new THREE.Color('#9ca3af');

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeight(x, z);
    posAttr.setY(i, y);

    const dist = Math.hypot(x, z);
    let col = cGrass;
    if (dist > MAP_HALF_SIZE - 32) {
      col = cSand;
    } else if (y > 5.2) {
      col = cRock;
    }
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = new THREE.MeshStandardMaterial({
    map: textures.grass,
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.02,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  scene.add(terrainMesh);
  wallMeshes.push(terrainMesh);

  // 2. Surrounding Tropical Ocean
  const oceanGeo = new THREE.PlaneGeometry(2400, 2400);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMat = new THREE.MeshStandardMaterial({
    color: '#0e7490',
    roughness: 0.22,
    metalness: 0.45,
  });
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.y = -2.2;
  scene.add(ocean);

  // 3. Cross-Island Roads (slightly offset to avoid z-fighting)
  const roadMat = new THREE.MeshStandardMaterial({
    map: textures.road,
    roughness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(10, 580), roadMat);
  roadNS.rotation.x = -Math.PI / 2;
  roadNS.position.set(0, 0.14, 0);
  roadNS.receiveShadow = true;
  const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(10, 580), roadMat);
  roadEW.rotation.x = -Math.PI / 2;
  roadEW.rotation.z = Math.PI / 2;
  roadEW.position.set(0, 0.15, 0);
  roadEW.receiveShadow = true;
  scene.add(roadNS, roadEW);

  // Helper to add solid box obstacle + collider
  const addSolidBox = (
    x: number,
    yCenter: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    registerCollider = true
  ) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, yCenter, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    wallMeshes.push(mesh);
    if (registerCollider) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        maxY: yCenter + h / 2,
      });
    }
    return mesh;
  };

  const wallWarmMat = new THREE.MeshStandardMaterial({ map: textures.wallWarm, roughness: 0.85 });
  const wallCoolMat = new THREE.MeshStandardMaterial({ map: textures.wallCool, roughness: 0.82 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#9a3412', roughness: 0.78 });
  const darkMetalMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.45, metalness: 0.6 });
  const redContainerMat = new THREE.MeshStandardMaterial({ map: textures.containerRed, roughness: 0.55, metalness: 0.35 });
  const blueContainerMat = new THREE.MeshStandardMaterial({ map: textures.containerBlue, roughness: 0.55, metalness: 0.35 });
  const crateMat = new THREE.MeshStandardMaterial({ map: textures.crate, roughness: 0.82 });

  // 4. CLOCK TOWER (Center 0, 0) - Iconic multi-part landmark with open lower archway
  {
    const baseY = getTerrainHeight(0, 0);
    // 4 Corner Pillars forming walkable archway
    const offsets = [
      [-4.2, -4.2],
      [4.2, -4.2],
      [-4.2, 4.2],
      [4.2, 4.2],
    ];
    for (const [ox, oz] of offsets) {
      addSolidBox(ox, baseY + 3, oz, 2.2, 6, 2.2, wallWarmMat);
    }
    // Upper tower body
    addSolidBox(0, baseY + 9.2, 0, 9.6, 6.4, 9.6, wallWarmMat, false);
    // Belfry clock faces
    const clockFaceMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', emissive: '#fde68a', emissiveIntensity: 0.15 });
    const faceN = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.25, 16), clockFaceMat);
    faceN.rotation.x = Math.PI / 2;
    faceN.position.set(0, baseY + 9.8, 4.85);
    const faceS = faceN.clone();
    faceS.position.z = -4.85;
    scene.add(faceN, faceS);

    // Peaked roof
    const spire = new THREE.Mesh(new THREE.ConeGeometry(7.2, 5.2, 4), roofMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.set(0, baseY + 15.0, 0);
    spire.castShadow = true;
    scene.add(spire);
  }

  // Helper: Open-doorway Tactical House (walk-through or cover walls)
  const buildTacticalHouse = (cx: number, cz: number, rotY: number, mat: THREE.Material) => {
    const gy = getTerrainHeight(cx, cz);
    const w = 10;
    const d = 8.5;
    const h = 4.2;

    const addWallRot = (lx: number, lz: number, lw: number, ld: number) => {
      const cos = Math.cos(rotY);
      const sin = Math.sin(rotY);
      const wx = cx + lx * cos - lz * sin;
      const wz = cz + lx * sin + lz * cos;
      const finalW = Math.abs(rotY) > 0.7 && Math.abs(rotY) < 2.4 ? ld : lw;
      const finalD = Math.abs(rotY) > 0.7 && Math.abs(rotY) < 2.4 ? lw : ld;
      addSolidBox(wx, gy + h / 2, wz, finalW, h, finalD, mat);
    };

    // Back wall, Left wall, Right wall, Front wall with doorway gap
    addWallRot(0, -d / 2, w, 0.6);
    addWallRot(-w / 2, 0, 0.6, d);
    addWallRot(w / 2, 0, 0.6, d);
    addWallRot(-3.1, d / 2, 3.8, 0.6);
    addWallRot(3.1, d / 2, 3.8, 0.6);

    // Roof overhang
    const roof = new THREE.Mesh(new THREE.ConeGeometry(7.4, 2.6, 4), roofMat);
    roof.rotation.y = Math.PI / 4 + rotY;
    roof.position.set(cx, gy + h + 1.3, cz);
    roof.castShadow = true;
    roof.receiveShadow = true;
    scene.add(roof);
    wallMeshes.push(roof);

    spawnPoints.push(new THREE.Vector3(cx, gy + 0.5, cz));
  };

  // Houses around Clock Tower, Pochinok, Peak, Observatory, Bimasakti, Mill, Shipyard, Mars Electric, Cape Town
  const houseConfigs: [number, number, number, boolean][] = [
    [-22, -16, 0, true],
    [22, 18, Math.PI, false],
    [24, -26, Math.PI / 2, false],
    [-28, 22, -Math.PI / 2, true],
    [-146, 128, 0, true],
    [-166, 114, Math.PI / 2, false],
    [-126, 144, Math.PI, true],
    [-118, -142, 0, false],
    [-140, -130, Math.PI / 2, true],
    [145, 142, Math.PI, false],
    [164, 126, 0, true],
    [-18, 178, 0, true],
    [14, 188, Math.PI, false],
    [195, 18, 0, true],
    [212, 34, Math.PI / 2, false],
    [-198, -24, Math.PI, false],
    [-214, -8, 0, true],
    [12, -196, 0, false],
    [-12, -208, Math.PI, true],
    [-168, 215, 0, true],
    [-148, 222, Math.PI / 2, false],
  ];
  for (const [hx, hz, hrot, warm] of houseConfigs) {
    buildTacticalHouse(hx, hz, hrot, warm ? wallWarmMat : wallCoolMat);
  }

  // 5. FACTORY (148, -118) - Hangar + Shipping Containers
  {
    const fx = 148;
    const fz = -118;
    const fy = getTerrainHeight(fx, fz);
    // Hangar side walls + tall roof
    addSolidBox(fx - 12, fy + 4, fz, 0.9, 8, 24, darkMetalMat);
    addSolidBox(fx + 12, fy + 4, fz, 0.9, 8, 24, darkMetalMat);
    const hangarRoof = new THREE.Mesh(new THREE.BoxGeometry(25.5, 0.7, 25), darkMetalMat);
    hangarRoof.position.set(fx, fy + 8.3, fz);
    hangarRoof.castShadow = true;
    scene.add(hangarRoof);
    wallMeshes.push(hangarRoof);
    spawnPoints.push(new THREE.Vector3(fx, fy + 0.5, fz));

    // Shipping containers around Factory, Shipyard & Mars Electric
    const containers: [number, number, number, number, boolean][] = [
      [fx - 4, fz - 4, 3.2, 7.2, true],
      [fx + 5, fz + 5, 7.2, 3.2, false],
      [fx - 18, fz + 14, 3.2, 7.2, false],
      [fx + 19, fz - 14, 7.2, 3.2, true],
      [18, -14, 7.2, 3.2, true],
      [-16, 16, 3.2, 7.2, false],
      [-186, -34, 7.2, 3.2, true],
      [-192, -10, 3.2, 7.2, false],
      [24, -188, 7.2, 3.2, false],
      [186, 8, 3.2, 7.2, true],
    ];
    for (const [cx, cz, cw, cd, isRed] of containers) {
      const cy = getTerrainHeight(cx, cz);
      addSolidBox(cx, cy + 1.6, cz, cw, 3.2, cd, isRed ? redContainerMat : blueContainerMat);
    }
  }

  // 6. Wooden Cover Crates & Sandbags scattered at POIs
  const cratePositions: [number, number, number][] = [
    [10, 12, 1.8],
    [-11, -10, 1.8],
    [14, -12, 2.2],
    [-14, 14, 1.6],
    [138, -108, 2.0],
    [-136, 118, 2.0],
    [-108, -132, 1.9],
    [136, 134, 2.0],
    [-8, 168, 1.8],
    [186, 26, 2.0],
    [-188, -16, 2.0],
    [16, -184, 2.0],
    [-156, 206, 1.9],
    [55, 4, 2.0],
    [-58, -4, 2.0],
    [5, -64, 2.0],
    [-5, 64, 2.0],
  ];
  for (const [kx, kz, ks] of cratePositions) {
    const ky = getTerrainHeight(kx, kz);
    addSolidBox(kx, ky + ks / 2, kz, ks, ks, ks, crateMat);
  }

  // 7. Military Jeeps as tactical cover along roads & POIs
  const jeepSpots: [number, number, number][] = [
    [7, 46, 0.4],
    [-8, -55, -0.5],
    [118, -98, 1.2],
    [-122, 102, -1.1],
    [168, 28, 0.7],
    [-175, -18, -0.8],
    [10, -158, 0.2],
    [-136, 192, 1.4],
  ];
  for (const [jx, jz, jrot] of jeepSpots) {
    const jeep = buildJeepProp();
    const jy = getTerrainHeight(jx, jz);
    jeep.position.set(jx, jy, jz);
    jeep.rotation.y = jrot;
    scene.add(jeep);
    wallMeshes.push(jeep);
    colliders.push({
      minX: jx - 1.4,
      maxX: jx + 1.4,
      minZ: jz - 1.9,
      maxZ: jz + 1.9,
      maxY: jy + 2.2,
    });
  }

  // 8. Instanced Pine/Tropical Trees & Rocks across open terrain
  const treeCount = 220;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 4.4, 7);
  trunkGeo.translate(0, 2.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c4033', roughness: 0.9 });
  const canopyGeo = new THREE.ConeGeometry(2.6, 5.4, 8);
  canopyGeo.translate(0, 6.2, 0);
  const canopyMat = new THREE.MeshStandardMaterial({ color: '#2e6f40', roughness: 0.82 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopyInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  trunkInst.castShadow = true;
  canopyInst.castShadow = true;
  canopyInst.receiveShadow = true;

  const dummy = new THREE.Object3D();
  const cTint = new THREE.Color();
  let placedTrees = 0;
  let attempts = 0;

  while (placedTrees < treeCount && attempts < 1400) {
    attempts++;
    const angle = (attempts * 2.39996) % (Math.PI * 2);
    const radius = 26 + ((attempts * 23.7) % (MAP_HALF_SIZE - 46));
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius;

    // Keep off roads & inside building footprints
    if (Math.abs(tx) < 11 || Math.abs(tz) < 11) continue;
    const nearBuilding = colliders.some(
      (c) => tx > c.minX - 3 && tx < c.maxX + 3 && tz > c.minZ - 3 && tz < c.maxZ + 3
    );
    if (nearBuilding) continue;

    const ty = getTerrainHeight(tx, tz);
    if (ty < -0.2) continue;

    const scale = 0.85 + (attempts % 7) * 0.08;
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, (attempts * 1.1) % Math.PI, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();

    trunkInst.setMatrixAt(placedTrees, dummy.matrix);
    canopyInst.setMatrixAt(placedTrees, dummy.matrix);

    cTint.setHSL(0.31 + ((attempts % 5) - 2) * 0.015, 0.45, 0.32 + (attempts % 3) * 0.05);
    canopyInst.setColorAt(placedTrees, cTint);

    colliders.push({
      minX: tx - 0.55 * scale,
      maxX: tx + 0.55 * scale,
      minZ: tz - 0.55 * scale,
      maxZ: tz + 0.55 * scale,
      maxY: ty + 4.5 * scale,
    });
    placedTrees++;
  }
  trunkInst.count = placedTrees;
  canopyInst.count = placedTrees;
  trunkInst.instanceMatrix.needsUpdate = true;
  canopyInst.instanceMatrix.needsUpdate = true;
  if (canopyInst.instanceColor) canopyInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  canopyInst.computeBoundingSphere();
  scene.add(trunkInst, canopyInst);
  wallMeshes.push(trunkInst);

  // Instanced Boulders
  const rockCount = 110;
  const rockGeo = new THREE.DodecahedronGeometry(1.5, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.88, metalness: 0.08 });
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  rockInst.castShadow = true;
  rockInst.receiveShadow = true;
  let placedRocks = 0;

  for (let i = 0; i < 340 && placedRocks < rockCount; i++) {
    const a = (i * 1.71) % (Math.PI * 2);
    const r = 24 + ((i * 37.3) % (MAP_HALF_SIZE - 38));
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    if (Math.abs(rx) < 10 || Math.abs(rz) < 10) continue;
    const nearCol = colliders.some(
      (c) => rx > c.minX - 2 && rx < c.maxX + 2 && rz > c.minZ - 2 && rz < c.maxZ + 2
    );
    if (nearCol) continue;

    const ry = getTerrainHeight(rx, rz);
    const rs = 0.75 + (i % 5) * 0.22;
    dummy.position.set(rx, ry + rs * 0.5, rz);
    dummy.rotation.set(i * 0.5, i * 0.9, 0);
    dummy.scale.set(rs * 1.2, rs * 0.85, rs);
    dummy.updateMatrix();
    rockInst.setMatrixAt(placedRocks, dummy.matrix);

    colliders.push({
      minX: rx - rs * 1.1,
      maxX: rx + rs * 1.1,
      minZ: rz - rs * 1.0,
      maxZ: rz + rs * 1.0,
      maxY: ry + rs * 1.6,
    });
    placedRocks++;
  }
  rockInst.count = placedRocks;
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  scene.add(rockInst);
  wallMeshes.push(rockInst);

  return { colliders, wallMeshes, spawnPoints };
}

export interface ChromaticKillEffectHandle {
  group: THREE.Group;
  hologram: THREE.Group;
  outerPillar: THREE.Mesh;
  innerPillar: THREE.Mesh;
  slashGroup: THREE.Group;
  starburstGroup: THREE.Group;
  groundRing: THREE.Mesh;
  shards: Array<{
    mesh: THREE.Mesh;
    vx: number;
    vy: number;
    vz: number;
    rx: number;
    ry: number;
  }>;
}

/**
 * MP40 Cromática elimination animation (icy hologram -> twin magenta/cyan pillars + laser slashes -> cross starburst + crystal shards)
 */
export function buildChromaticKillEffect(): ChromaticKillEffectHandle {
  const group = new THREE.Group();

  // 1. Icy-cyan enemy hologram silhouette (frame 00:00)
  const hologram = new THREE.Group();
  const holoMat = new THREE.MeshBasicMaterial({
    color: '#67e8f9',
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const holoTorso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.24), holoMat);
  holoTorso.position.y = 1.15;
  const holoHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.27, 0.26), holoMat);
  holoHead.position.y = 1.62;
  const holoLegL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 0.17), holoMat);
  holoLegL.position.set(-0.12, 0.45, 0);
  const holoLegR = holoLegL.clone();
  holoLegR.position.x = 0.12;
  hologram.add(holoTorso, holoHead, holoLegL, holoLegR);
  group.add(hologram);

  // 2. Twin vertical light pillars (frames 00:00 - 00:01)
  const outerPillarMat = new THREE.MeshBasicMaterial({
    color: '#e879f9',
    transparent: true,
    opacity: 0.52,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 9.5, 20, 1, true),
    outerPillarMat
  );
  outerPillar.position.y = 4.75;

  const innerPillarMat = new THREE.MeshBasicMaterial({
    color: '#a5f3fc',
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.46, 10.5, 16, 1, true),
    innerPillarMat
  );
  innerPillar.position.y = 5.25;
  group.add(outerPillar, innerPillar);

  // 3. Diagonal neon laser slashes (frames 00:00 - 00:01)
  const slashGroup = new THREE.Group();
  slashGroup.position.y = 1.45;
  const slashPinkMat = new THREE.MeshBasicMaterial({
    color: '#f472b6',
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const slashCyanMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const slash1 = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 0.08), slashPinkMat);
  slash1.rotation.z = 0.52;
  const slash2 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.075, 0.075), slashCyanMat);
  slash2.rotation.z = -0.46;
  slash2.rotation.y = 0.5;
  slashGroup.add(slash1, slash2);
  group.add(slashGroup);

  // 4. Blinding cross-shaped starburst flash (frame 00:02)
  const starburstGroup = new THREE.Group();
  starburstGroup.position.y = 1.5;
  const starMat = new THREE.MeshBasicMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starV1 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 5.2, 4), starMat);
  starV1.position.y = 1.5;
  const starV2 = new THREE.Mesh(new THREE.ConeGeometry(0.45, 5.2, 4), starMat);
  starV2.rotation.z = Math.PI;
  starV2.position.y = -1.5;
  const starH1 = new THREE.Mesh(new THREE.ConeGeometry(0.4, 4.4, 4), starMat);
  starH1.rotation.z = -Math.PI / 2;
  starH1.position.x = 1.25;
  const starH2 = new THREE.Mesh(new THREE.ConeGeometry(0.4, 4.4, 4), starMat);
  starH2.rotation.z = Math.PI / 2;
  starH2.position.x = -1.25;
  // Also add perpendicular cross for 360 visibility
  const starH3 = starH1.clone();
  starH3.rotation.y = Math.PI / 2;
  starH3.position.set(0, 0, 1.25);
  const starH4 = starH2.clone();
  starH4.rotation.y = Math.PI / 2;
  starH4.position.set(0, 0, -1.25);
  starburstGroup.add(starV1, starV2, starH1, starH2, starH3, starH4);
  group.add(starburstGroup);

  // 5. Ground expanding ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#c084fc',
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.15, 28), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.06;
  const prismRune = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('prism'),
      color: '#67e8f9',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  prismRune.position.z = 0.01;
  groundRing.add(prismRune);
  group.add(groundRing);

  // 6. Floating prismatic crystal triangles exploding outward
  const shardColors = ['#2dd4bf', '#f472b6', '#c084fc', '#e2e8f0'];
  const shards: ChromaticKillEffectHandle['shards'] = [];
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: shardColors[i % shardColors.length],
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 3), mat);
    mesh.scale.set(1, 1, 0.32);
    const angle = (i / 14) * Math.PI * 2 + (i % 3) * 0.25;
    const radius = 0.45 + (i % 3) * 0.32;
    mesh.position.set(Math.cos(angle) * radius, 0.65 + (i % 4) * 0.45, Math.sin(angle) * radius);
    group.add(mesh);
    shards.push({
      mesh,
      vx: Math.cos(angle) * (1.4 + (i % 3) * 0.55),
      vy: 1.2 + (i % 4) * 0.45,
      vz: Math.sin(angle) * (1.4 + (i % 3) * 0.55),
      rx: 3.5 + (i % 3) * 1.4,
      ry: 4.2 + (i % 2) * 1.6,
    });
  }

  return {
    group,
    hologram,
    outerPillar,
    innerPillar,
    slashGroup,
    starburstGroup,
    groundRing,
    shards,
  };
}

/**
 * AWM Agujero Negro elimination animation (violet hologram collapse -> dark singularity sphere & white/violet accretion vortex -> obsidian shards)
 */
export function buildBlackHoleKillEffect(): ChromaticKillEffectHandle {
  const group = new THREE.Group();

  // 1. Violet cosmic hologram silhouette collapsing into singularity
  const hologram = new THREE.Group();
  const holoMat = new THREE.MeshBasicMaterial({
    color: '#c084fc',
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const holoTorso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.24), holoMat);
  holoTorso.position.y = 1.15;
  const holoHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.27, 0.26), holoMat);
  holoHead.position.y = 1.62;
  const holoLegL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 0.17), holoMat);
  holoLegL.position.set(-0.12, 0.45, 0);
  const holoLegR = holoLegL.clone();
  holoLegR.position.x = 0.12;
  hologram.add(holoTorso, holoHead, holoLegL, holoLegR);
  group.add(hologram);

  // 2. Dark Void & Silver/Violet Energy Pillars
  const outerPillarMat = new THREE.MeshBasicMaterial({
    color: '#9333ea',
    transparent: true,
    opacity: 0.55,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 10, 20, 1, true),
    outerPillarMat
  );
  outerPillar.position.y = 5.0;

  const innerPillarMat = new THREE.MeshBasicMaterial({
    color: '#f8fafc',
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.42, 10.8, 16, 1, true),
    innerPillarMat
  );
  innerPillar.position.y = 5.4;
  group.add(outerPillar, innerPillar);

  // 3. Swirling Singularity Accretion Rings & Void Slashes
  const slashGroup = new THREE.Group();
  slashGroup.position.y = 1.45;
  const eventHorizonSphere = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 16, 14),
    new THREE.MeshBasicMaterial({
      color: '#000000',
      transparent: true,
      opacity: 0.96,
    })
  );
  const whiteAccretionMat = new THREE.MeshBasicMaterial({
    color: '#f8fafc',
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const violetAccretionMat = new THREE.MeshBasicMaterial({
    color: '#c084fc',
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 28), whiteAccretionMat);
  ring1.rotation.x = 0.65;
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.08, 8, 28), violetAccretionMat);
  ring2.rotation.x = -0.55;
  ring2.rotation.y = 0.5;
  slashGroup.add(eventHorizonSphere, ring1, ring2);
  group.add(slashGroup);

  // 4. Cosmic White/Violet Starburst Supernova Flare
  const starburstGroup = new THREE.Group();
  starburstGroup.position.y = 1.5;
  const starMat = new THREE.MeshBasicMaterial({
    color: '#f3e8ff',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starV1 = new THREE.Mesh(new THREE.ConeGeometry(0.48, 5.4, 4), starMat);
  starV1.position.y = 1.5;
  const starV2 = new THREE.Mesh(new THREE.ConeGeometry(0.48, 5.4, 4), starMat);
  starV2.rotation.z = Math.PI;
  starV2.position.y = -1.5;
  const starH1 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 4.6, 4), starMat);
  starH1.rotation.z = -Math.PI / 2;
  starH1.position.x = 1.25;
  const starH2 = new THREE.Mesh(new THREE.ConeGeometry(0.42, 4.6, 4), starMat);
  starH2.rotation.z = Math.PI / 2;
  starH2.position.x = -1.25;
  const starH3 = starH1.clone();
  starH3.rotation.y = Math.PI / 2;
  starH3.position.set(0, 0, 1.25);
  const starH4 = starH2.clone();
  starH4.rotation.y = Math.PI / 2;
  starH4.position.set(0, 0, -1.25);
  starburstGroup.add(starV1, starV2, starH1, starH2, starH3, starH4);
  group.add(starburstGroup);

  // 5. Ground Event-Horizon Shockwave Ring
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#a855f7',
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.55, 1.22, 28), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.06;
  const voidRune = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 2.8),
    new THREE.MeshBasicMaterial({
      map: getRuneRingTexture('void'),
      color: '#c084fc',
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  voidRune.position.z = 0.01;
  groundRing.add(voidRune);
  group.add(groundRing);

  // 6. Obsidian & Cosmic Violet Crystal Shards
  const shardColors = ['#09090b', '#a855f7', '#f8fafc', '#c084fc'];
  const shards: ChromaticKillEffectHandle['shards'] = [];
  for (let i = 0; i < 14; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: shardColors[i % shardColors.length],
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 3), mat);
    mesh.scale.set(1, 1, 0.3);
    const angle = (i / 14) * Math.PI * 2 + (i % 3) * 0.25;
    const radius = 0.45 + (i % 3) * 0.32;
    mesh.position.set(Math.cos(angle) * radius, 0.65 + (i % 4) * 0.45, Math.sin(angle) * radius);
    group.add(mesh);
    shards.push({
      mesh,
      vx: Math.cos(angle) * (1.45 + (i % 3) * 0.55),
      vy: 1.25 + (i % 4) * 0.45,
      vz: Math.sin(angle) * (1.45 + (i % 3) * 0.55),
      rx: 3.6 + (i % 3) * 1.4,
      ry: 4.3 + (i % 2) * 1.6,
    });
  }

  return {
    group,
    hologram,
    outerPillar,
    innerPillar,
    slashGroup,
    starburstGroup,
    groundRing,
    shards,
  };
}

/**
 * Compact crimson-gold elimination VFX for close-range Remate finishers
 */
export function buildFinisherKillEffect(): ChromaticKillEffectHandle {
  const group = new THREE.Group();

  // 1. Subtle low crimson-amber silhouette silhouette flash
  const hologram = new THREE.Group();
  const holoMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const holoTorso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.56), holoMat);
  holoTorso.position.set(0, 0.36, 0);
  const holoHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.24), holoMat);
  holoHead.position.set(0, 0.52, 0.34);
  hologram.add(holoTorso, holoHead);
  group.add(hologram);

  // 2. Short compact crimson & gold vertical impact pillars
  const outerPillarMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const outerPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.85, 3.2, 18, 1, true),
    outerPillarMat
  );
  outerPillar.position.y = 1.6;

  const innerPillarMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.68,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const innerPillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.34, 3.6, 14, 1, true),
    innerPillarMat
  );
  innerPillar.position.y = 1.8;
  group.add(outerPillar, innerPillar);

  // 3. Cross-slashes directly over the downed victim
  const slashGroup = new THREE.Group();
  slashGroup.position.y = 0.68;
  const slashRedMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0.94,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const slashGoldMat = new THREE.MeshBasicMaterial({
    color: '#fde68a',
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const slash1 = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.085, 0.085), slashRedMat);
  slash1.rotation.z = 0.62;
  const slash2 = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.07, 0.07), slashGoldMat);
  slash2.rotation.z = -0.62;
  slash2.rotation.y = 0.45;
  slashGroup.add(slash1, slash2);
  group.add(slashGroup);

  // 4. Compact white-gold starburst flare
  const starburstGroup = new THREE.Group();
  starburstGroup.position.y = 0.68;
  const starMat = new THREE.MeshBasicMaterial({
    color: '#fef3c7',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const starV1 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 2.8, 4), starMat);
  starV1.position.y = 0.8;
  const starV2 = new THREE.Mesh(new THREE.ConeGeometry(0.26, 2.8, 4), starMat);
  starV2.rotation.z = Math.PI;
  starV2.position.y = -0.8;
  const starH1 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.4, 4), starMat);
  starH1.rotation.z = -Math.PI / 2;
  starH1.position.x = 0.72;
  const starH2 = new THREE.Mesh(new THREE.ConeGeometry(0.24, 2.4, 4), starMat);
  starH2.rotation.z = Math.PI / 2;
  starH2.position.x = -0.72;
  const starH3 = starH1.clone();
  starH3.rotation.y = Math.PI / 2;
  starH3.position.set(0, 0, 0.72);
  const starH4 = starH2.clone();
  starH4.rotation.y = Math.PI / 2;
  starH4.position.set(0, 0, -0.72);
  starburstGroup.add(starV1, starV2, starH1, starH2, starH3, starH4);
  group.add(starburstGroup);

  // 5. Expanding crimson shockwave ring on ground
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#ef4444',
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.98, 28), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.06;
  group.add(groundRing);

  // 6. Twelve crimson/gold ember shards
  const shardColors = ['#ef4444', '#f59e0b', '#fef3c7', '#dc2626'];
  const shards: ChromaticKillEffectHandle['shards'] = [];
  for (let i = 0; i < 12; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: shardColors[i % shardColors.length],
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 3), mat);
    mesh.scale.set(1, 1, 0.3);
    const angle = (i / 12) * Math.PI * 2 + (i % 3) * 0.22;
    const radius = 0.28 + (i % 3) * 0.22;
    mesh.position.set(Math.cos(angle) * radius, 0.28 + (i % 4) * 0.16, Math.sin(angle) * radius);
    group.add(mesh);
    shards.push({
      mesh,
      vx: Math.cos(angle) * (1.8 + (i % 3) * 0.65),
      vy: 1.6 + (i % 4) * 0.55,
      vz: Math.sin(angle) * (1.8 + (i % 3) * 0.65),
      rx: 4.2 + (i % 3) * 1.4,
      ry: 5.0 + (i % 2) * 1.8,
    });
  }

  return {
    group,
    hologram,
    outerPillar,
    innerPillar,
    slashGroup,
    starburstGroup,
    groundRing,
    shards,
  };
}

let cachedVendingHeaderTex: THREE.CanvasTexture | null = null;
let cachedVendingScreenTex: THREE.CanvasTexture | null = null;

function getVendingHeaderTexture(): THREE.CanvasTexture | null {
  if (cachedVendingHeaderTex) return cachedVendingHeaderTex;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 64);

  const grad = ctx.createLinearGradient(0, 0, 256, 0);
  grad.addColorStop(0, '#d97706');
  grad.addColorStop(0.5, '#f59e0b');
  grad.addColorStop(1, '#d97706');
  ctx.fillStyle = grad;
  ctx.fillRect(6, 6, 244, 52);

  ctx.fillStyle = '#090d16';
  ctx.fillRect(10, 10, 236, 44);

  // Crisp shopping-bag glyph on the left
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(24, 24, 22, 20);
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(35, 24, 6, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#fef3c7';
  ctx.font = '800 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('TIENDA FF', 58, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedVendingHeaderTex = tex;
  return tex;
}

function getVendingScreenTexture(): THREE.CanvasTexture | null {
  if (cachedVendingScreenTex) return cachedVendingScreenTex;
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const bg = ctx.createLinearGradient(0, 0, 0, 320);
  bg.addColorStop(0, '#072236');
  bg.addColorStop(1, '#04121f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 320);

  // Subtle horizontal shelf lines and item cards (2x3 supply grid)
  const items: Array<{ label: string; color: string; tag: string }> = [
    { label: 'REVIVIR', color: '#38bdf8', tag: '$400' },
    { label: 'ARMAS', color: '#f59e0b', tag: '$200' },
    { label: 'BOTIQUÍN', color: '#22c55e', tag: '$100' },
    { label: 'GLOO x2', color: '#06b6d4', tag: '$100' },
    { label: 'CHALECO', color: '#a78bfa', tag: '$200' },
    { label: 'UAV', color: '#fb7185', tag: '$300' },
  ];

  items.forEach((it, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 16 + col * 116;
    const y = 20 + row * 94;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(x, y, 108, 80);
    ctx.strokeStyle = it.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, 106, 78);

    ctx.fillStyle = it.color;
    ctx.fillRect(x + 12, y + 14, 84, 10);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(it.label, x + 54, y + 46);

    ctx.fillStyle = '#fde68a';
    ctx.font = '700 14px monospace';
    ctx.fillText(it.tag, x + 54, y + 66);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cachedVendingScreenTex = tex;
  return tex;
}

/**
 * Free Fire-style Battle Royale vending machine kiosk.
 * Pivoted at bottom-center (y = 0) so it rests flush on terrain.
 * Front display faces +Z.
 */
export function buildVendingMachineMesh(): THREE.Group {
  const group = new THREE.Group();

  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#111827',
    roughness: 0.82,
    metalness: 0.22,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#1e293b',
    roughness: 0.42,
    metalness: 0.58,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: '#0f172a',
    roughness: 0.74,
    metalness: 0.34,
  });
  const trimSteelMat = new THREE.MeshStandardMaterial({
    color: '#64748b',
    roughness: 0.28,
    metalness: 0.82,
  });
  const amberGlowMat = new THREE.MeshStandardMaterial({
    color: '#f59e0b',
    emissive: '#f59e0b',
    emissiveIntensity: 0.88,
    roughness: 0.3,
    metalness: 0.2,
  });
  const cyanGlowMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    emissive: '#0ea5e9',
    emissiveIntensity: 0.75,
    roughness: 0.25,
    metalness: 0.2,
  });

  // 1. Heavy armored ground plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.22, 1.18), plinthMat);
  plinth.position.y = 0.11;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  // 2. Main tactical cabinet chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.46, 2.08, 0.98), bodyMat);
  body.position.y = 1.26;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  // 3. Overhanging roof canopy
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.28, 1.18), canopyMat);
  canopy.position.set(0, 2.42, 0.04);
  canopy.castShadow = true;
  canopy.receiveShadow = true;
  group.add(canopy);

  // 4. Front & back glowing header sign panels ("TIENDA FF")
  const headerTex = getVendingHeaderTexture();
  const headerMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: headerTex ?? undefined,
    emissive: '#f59e0b',
    emissiveMap: headerTex ?? undefined,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    metalness: 0.1,
  });
  headerMat.userData.sharedTexture = true;
  const headerGeo = new THREE.PlaneGeometry(1.36, 0.22);
  const frontHeader = new THREE.Mesh(headerGeo, headerMat);
  frontHeader.position.set(0, 2.42, 0.64);
  group.add(frontHeader);

  const backHeader = new THREE.Mesh(headerGeo, headerMat);
  backHeader.position.set(0, 2.42, -0.56);
  backHeader.rotation.y = Math.PI;
  group.add(backHeader);

  // 5. Recessed front supply display screen (no transmission)
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.18, 0.06), trimSteelMat);
  bezel.position.set(-0.14, 1.48, 0.49);
  group.add(bezel);

  const screenTex = getVendingScreenTexture();
  const screenMat = new THREE.MeshStandardMaterial({
    color: screenTex ? '#e0f2fe' : '#082f49',
    map: screenTex ?? undefined,
    emissive: '#38bdf8',
    emissiveMap: screenTex ?? undefined,
    emissiveIntensity: 0.42,
    roughness: 0.16,
    metalness: 0.12,
  });
  screenMat.userData.sharedTexture = true;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 1.08), screenMat);
  screen.position.set(-0.14, 1.48, 0.53);
  group.add(screen);

  // 6. Right-side keypad & FF coin-slot panel
  const keypad = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.72, 0.06), canopyMat);
  keypad.position.set(0.51, 1.48, 0.49);
  group.add(keypad);

  const coinSlot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.1, 0.03), amberGlowMat);
  coinSlot.position.set(0.51, 1.72, 0.53);
  group.add(coinSlot);

  const touchPad = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.32, 0.03), cyanGlowMat);
  touchPad.position.set(0.51, 1.38, 0.53);
  group.add(touchPad);

  // 7. Lower pickup dispense tray
  const trayFrame = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.38, 0.08), trimSteelMat);
  trayFrame.position.set(-0.04, 0.52, 0.49);
  group.add(trayFrame);

  const trayPocket = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.26, 0.05), plinthMat);
  trayPocket.position.set(-0.04, 0.52, 0.52);
  group.add(trayPocket);

  // 8. Twin side-corner glowing amber trim strips + rear amber accent bar
  const sideStripGeo = new THREE.BoxGeometry(0.06, 1.98, 0.08);
  for (const sx of [-0.74, 0.74]) {
    const frontStrip = new THREE.Mesh(sideStripGeo, amberGlowMat);
    frontStrip.position.set(sx, 1.26, 0.46);
    group.add(frontStrip);
  }
  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.05), amberGlowMat);
  rearBar.position.set(0, 1.92, -0.5);
  group.add(rearBar);

  // 9. Roof emitter collar & amber beacon cap
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.14, 12), trimSteelMat);
  collar.position.y = 2.63;
  group.add(collar);

  const emitterCap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.12, 12), amberGlowMat);
  emitterCap.position.y = 2.75;
  group.add(emitterCap);

  // 10. Ground beacon ring (polygonOffset prevents z-fighting on terrain)
  const ringMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.02, 1.22, 28), ringMat);
  groundRing.rotation.x = -Math.PI / 2;
  groundRing.position.y = 0.04;
  groundRing.name = 'vendingGroundRing';
  group.add(groundRing);

  // 11. Subtle translucent vertical light pillar so players spot shops from afar
  const pillarMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.11,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const skyBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 13.5, 10, 1, true), pillarMat);
  skyBeacon.position.y = 2.78 + 6.75;
  skyBeacon.name = 'vendingSkyBeacon';
  group.add(skyBeacon);

  return group;
}

