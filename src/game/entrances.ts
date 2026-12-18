import * as THREE from 'three';
import { CharacterRig } from './models';

export const ENTRANCE_DURATION_SEC = 5.95;

// Module-scope reusable math temporaries (zero GC in tick loop)
const _pos = new THREE.Vector3();
const _nextPos = new THREE.Vector3();
const _vel = new THREE.Vector3();
const _camPos = new THREE.Vector3();
const _camLook = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0 || 1));
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeOutBack(t: number): number {
  const c1 = 1.65;
  const c3 = c1 + 1;
  const x = clamp01(t) - 1;
  return 1 + c3 * x * x * x + c1 * x * x;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createCosmicNebulaTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Deep obsidian void matching reference video frames 00:00–00:03
  const bg = ctx.createLinearGradient(0, 0, 0, 256);
  bg.addColorStop(0, '#04040a');
  bg.addColorStop(0.5, '#07060f');
  bg.addColorStop(1, '#09060e');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle muted plum/burgundy & deep indigo nebula clouds
  const clouds = [
    { x: 115, y: 158, r: 135, c0: 'rgba(92, 26, 56, 0.28)', c1: 'rgba(92, 26, 56, 0)' },
    { x: 255, y: 120, r: 150, c0: 'rgba(26, 38, 92, 0.22)', c1: 'rgba(26, 38, 92, 0)' },
    { x: 398, y: 152, r: 125, c0: 'rgba(78, 24, 62, 0.24)', c1: 'rgba(78, 24, 62, 0)' },
    { x: 210, y: 182, r: 95, c0: 'rgba(110, 42, 66, 0.18)', c1: 'rgba(110, 42, 66, 0)' },
    { x: 330, y: 88, r: 110, c0: 'rgba(18, 62, 112, 0.16)', c1: 'rgba(18, 62, 112, 0)' },
  ];
  for (const cl of clouds) {
    const grad = ctx.createRadialGradient(cl.x, cl.y, 4, cl.x, cl.y, cl.r);
    grad.addColorStop(0, cl.c0);
    grad.addColorStop(1, cl.c1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
  }

  // Crisp subtle distant starfield
  const rand = seededRand(20261216);
  for (let i = 0; i < 160; i++) {
    const x = rand() * 512;
    const y = rand() * 256;
    const size = rand() < 0.14 ? 1.4 : rand() < 0.45 ? 0.9 : 0.6;
    const alpha = 0.2 + rand() * 0.55;
    ctx.fillStyle =
      rand() < 0.25
        ? `rgba(186, 230, 253, ${alpha})`
        : rand() < 0.4
          ? `rgba(254, 240, 199, ${alpha * 0.85})`
          : `rgba(255, 255, 255, ${alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createSnowflakeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);
  ctx.translate(64, 64);

  // Soft icy glow halo
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 58);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  halo.addColorStop(0.28, 'rgba(186, 230, 253, 0.55)');
  halo.addColorStop(0.65, 'rgba(56, 189, 248, 0.14)');
  halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 58, 0, Math.PI * 2);
  ctx.fill();

  // Crisp 6-pointed crystalline snowflake arms
  ctx.strokeStyle = 'rgba(248, 252, 255, 0.98)';
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 3);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -48);
    ctx.stroke();

    // Inner & outer crystal chevrons
    ctx.lineWidth = 2.2;
    for (const [y, len] of [
      [-18, 10],
      [-31, 13],
      [-41, 7],
    ]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(-len, y - len * 0.72);
      ctx.moveTo(0, y);
      ctx.lineTo(len, y - len * 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Hex core diamond
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.95)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const px = Math.cos(a) * 10;
    const py = Math.sin(a) * 10;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarGlintTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 64, 64);
  ctx.translate(32, 32);

  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, 28);
  glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glow.addColorStop(0.25, 'rgba(255, 255, 255, 0.7)');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 28, 0, Math.PI * 2);
  ctx.fill();

  // Sharp 4-point star flare
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.beginPath();
    ctx.moveTo(-3.2, 0);
    ctx.lineTo(0, -29);
    ctx.lineTo(3.2, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFrostBurstTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  ctx.translate(256, 256);

  // Blazing radiant white-to-cyan-to-sapphire impact ice sheet (frame 00:04)
  const core = ctx.createRadialGradient(0, 0, 8, 0, 0, 248);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.26, 'rgba(240, 249, 255, 0.96)');
  core.addColorStop(0.5, 'rgba(125, 211, 252, 0.82)');
  core.addColorStop(0.74, 'rgba(37, 99, 235, 0.36)');
  core.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, 248, 0, Math.PI * 2);
  ctx.fill();

  // Radial crystalline fracture & frost speed streaks
  const rand = seededRand(88421);
  for (let i = 0; i < 64; i++) {
    const angle = (i / 64) * Math.PI * 2 + (rand() - 0.5) * 0.08;
    const r0 = 28 + rand() * 55;
    const r1 = 135 + rand() * 110;
    ctx.save();
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(r0, 0, r1, 0);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
    grad.addColorStop(0.55, 'rgba(186, 230, 253, 0.55)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 1.5 + rand() * 4.5;
    ctx.beginPath();
    ctx.moveTo(r0, 0);
    ctx.lineTo((r0 + r1) * 0.5, (rand() - 0.5) * 14);
    ctx.lineTo(r1, (rand() - 0.5) * 8);
    ctx.stroke();
    ctx.restore();
  }

  // Soft swirling frosted rings
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0.2, Math.PI * 1.45);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 164, 2.0, Math.PI * 3.15);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTriangleShardGeometry(size: number): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const h = size * 0.92;
  const w = size * 0.62;
  const verts = new Float32Array([
    0, h, 0,
    -w, -h * 0.55, 0,
    w, -h * 0.42, 0.04,
  ]);
  geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
  geo.computeVertexNormals();
  return geo;
}

function createLightningRibbonGeometry(points: THREE.Vector3[], halfWidth: number): THREE.BufferGeometry {
  const count = points.length;
  const positions = new Float32Array(count * 2 * 3);
  const indices: number[] = [];
  for (let i = 0; i < count; i++) {
    const p = points[i];
    const taper = 1 - Math.abs((i / Math.max(1, count - 1)) * 2 - 1) * 0.72;
    const hw = halfWidth * taper;
    positions[i * 6 + 0] = p.x - hw;
    positions[i * 6 + 1] = p.y;
    positions[i * 6 + 2] = p.z;
    positions[i * 6 + 3] = p.x + hw;
    positions[i * 6 + 4] = p.y;
    positions[i * 6 + 5] = p.z;
    if (i < count - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  return geo;
}

interface PrismShardData {
  group: THREE.Group;
  homeX: number;
  homeY: number;
  homeZ: number;
  velX: number;
  velY: number;
  velZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  delay: number;
}

interface CrystalSpikeData {
  group: THREE.Group;
  targetScaleY: number;
  targetScaleXZ: number;
  delay: number;
}

interface FloatingParticleData {
  phase: number;
  angle: number;
  radius: number;
  baseY: number;
  riseSpeed: number;
  spinSpeed: number;
  size: number;
  curveU: number;
  burstSpeed: number;
  burstY: number;
  offsetX: number;
  offsetZ: number;
}

export interface GlacialEntranceUpdateResult {
  /** 0 during full cosmic void, smoothly ramps 0 -> 1 as lobby arena & lighting return */
  lobbyBlend: number;
  /** True while the cosmic sky dome is fully opaque and lobby arena can stay hidden */
  hideLobbyArena: boolean;
  /** Recommended camera FOV for current shot */
  fov: number;
  /** Subtle camera shake offset (in world units) on impact landing */
  shakeX: number;
  shakeY: number;
  /** Whether the entrance has finished */
  finished: boolean;
}

export interface GlacialEntranceHandle {
  root: THREE.Group;
  skyDome: THREE.Mesh;
  skyMat: THREE.MeshBasicMaterial;
  skateCurve: THREE.CatmullRomCurve3;
  ribbonInnerGeo: THREE.TubeGeometry;
  ribbonOuterGeo: THREE.TubeGeometry;
  ribbonInnerMat: THREE.MeshBasicMaterial;
  ribbonOuterMat: THREE.MeshBasicMaterial;
  ribbonSegments: number;
  ribbonIndicesPerSeg: number;
  skateDisc: THREE.Mesh;
  skateDiscMat: THREE.MeshBasicMaterial;
  rinkArcGroup: THREE.Group;
  rinkArcMat: THREE.MeshBasicMaterial;
  prismGroup: THREE.Group;
  prismFillMat: THREE.MeshBasicMaterial;
  prismEdgeMat: THREE.LineBasicMaterial;
  prismShards: PrismShardData[];
  spiralGroup: THREE.Group;
  spiralMat: THREE.MeshBasicMaterial;
  lightningGoldMat: THREE.MeshBasicMaterial;
  lightningCyanMat: THREE.MeshBasicMaterial;
  lightningBolts: THREE.Mesh[];
  frostFloor: THREE.Mesh;
  frostFloorMat: THREE.MeshBasicMaterial;
  handBurst: THREE.Mesh;
  handBurstMat: THREE.MeshBasicMaterial;
  shockRingA: THREE.Mesh;
  shockRingAMat: THREE.MeshBasicMaterial;
  shockRingB: THREE.Mesh;
  shockRingBMat: THREE.MeshBasicMaterial;
  swirlGroup: THREE.Group;
  swirlMats: THREE.MeshBasicMaterial[];
  swirlArcs: THREE.Mesh[];
  spikeGroup: THREE.Group;
  spikeOuterMat: THREE.Material & { opacity: number };
  spikeCoreMat: THREE.MeshBasicMaterial;
  spikeEdgeMat: THREE.LineBasicMaterial;
  spikes: CrystalSpikeData[];
  snowflakes: THREE.InstancedMesh;
  snowflakeMat: THREE.MeshBasicMaterial;
  snowflakeData: FloatingParticleData[];
  glints: THREE.InstancedMesh;
  glintMat: THREE.MeshBasicMaterial;
  glintData: FloatingParticleData[];
  iceLight: THREE.PointLight;
  rimLight: THREE.PointLight;
  textures: THREE.Texture[];
  dispose: () => void;
}

export function createGlacialEntranceRig(lowSpec = false): GlacialEntranceHandle {
  const root = new THREE.Group();
  root.visible = false;

  const nebulaTex = createCosmicNebulaTexture();
  const snowflakeTex = createSnowflakeTexture();
  const glintTex = createStarGlintTexture();
  const frostBurstTex = createFrostBurstTexture();
  const textures: THREE.Texture[] = [nebulaTex, snowflakeTex, glintTex, frostBurstTex];

  // 1. Cosmic Obsidian Nebula Sky Dome
  const skyGeo = new THREE.SphereGeometry(28, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: nebulaTex,
    side: THREE.BackSide,
    transparent: true,
    opacity: 1,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.renderOrder = -10;
  skyDome.position.set(0, 2.5, 0);
  root.add(skyDome);

  // 2. Sweeping 3D Frost-Skate & Soaring Vertical Leap Curve (0.0s -> 2.95s)
  const skateCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-5.8, 2.35, -3.5),
      new THREE.Vector3(-2.6, 1.05, -2.1),
      new THREE.Vector3(1.6, 0.34, -0.9),
      new THREE.Vector3(2.85, 0.16, 0.65),
      new THREE.Vector3(0.45, 0.1, 1.45),
      new THREE.Vector3(-2.45, 0.22, 0.25),
      new THREE.Vector3(-1.35, 0.42, -1.65),
      new THREE.Vector3(1.35, 0.95, -2.0),
      new THREE.Vector3(2.6, 2.75, -1.75),
      new THREE.Vector3(1.15, 5.05, -1.05),
      new THREE.Vector3(0.0, 6.15, -0.35),
    ],
    false,
    'catmullrom',
    0.5
  );

  const ribbonSegments = lowSpec ? 72 : 108;
  const radialSegs = 6;
  const ribbonIndicesPerSeg = radialSegs * 6;

  const ribbonInnerGeo = new THREE.TubeGeometry(skateCurve, ribbonSegments, 0.085, radialSegs, false);
  const ribbonInnerMat = new THREE.MeshBasicMaterial({
    color: '#f8fcff',
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const ribbonInner = new THREE.Mesh(ribbonInnerGeo, ribbonInnerMat);
  ribbonInner.renderOrder = 3;
  root.add(ribbonInner);

  const ribbonOuterGeo = new THREE.TubeGeometry(skateCurve, ribbonSegments, 0.34, radialSegs, false);
  const ribbonOuterMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0.58,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const ribbonOuter = new THREE.Mesh(ribbonOuterGeo, ribbonOuterMat);
  ribbonOuter.renderOrder = 2;
  root.add(ribbonOuter);

  // 3. Under-Boot Skate Glow Disc & Curved Rink Spray Arc
  const skateDiscGeo = new THREE.CircleGeometry(1.15, 28);
  const skateDiscMat = new THREE.MeshBasicMaterial({
    map: frostBurstTex,
    color: '#bae6fd',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const skateDisc = new THREE.Mesh(skateDiscGeo, skateDiscMat);
  skateDisc.rotation.x = -Math.PI / 2;
  skateDisc.renderOrder = 3;
  root.add(skateDisc);

  const rinkArcGroup = new THREE.Group();
  const rinkArcMat = new THREE.MeshBasicMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const rinkRing1 = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.25, 42, 1, 0.3, Math.PI * 1.4), rinkArcMat);
  rinkRing1.rotation.x = -Math.PI / 2;
  rinkRing1.position.set(0.1, 0.14, 0.0);
  const rinkRing2 = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.68, 42, 1, 1.2, Math.PI * 1.05), rinkArcMat);
  rinkRing2.rotation.x = -Math.PI / 2;
  rinkRing2.position.set(0.1, 0.16, 0.0);
  rinkArcGroup.add(rinkRing1, rinkRing2);
  rinkArcGroup.renderOrder = 2;
  root.add(rinkArcGroup);

  // 4. Shattering Triangular Prism Facets + Double Spiral Rings + Gold/Cyan Lightning (frame 00:03)
  const prismGroup = new THREE.Group();
  const prismFillMat = new THREE.MeshBasicMaterial({
    color: '#1e2948',
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const prismEdgeMat = new THREE.LineBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  const prismShards: PrismShardData[] = [];
  const rand = seededRand(44091);
  const shardCount = lowSpec ? 14 : 22;
  for (let i = 0; i < shardCount; i++) {
    const col = (i % 6) - 2.5;
    const row = Math.floor(i / 6) - 1.35;
    const size = 0.72 + rand() * 0.58;
    const triGeo = createTriangleShardGeometry(size);
    const triMesh = new THREE.Mesh(triGeo, prismFillMat);
    const edgeGeo = new THREE.EdgesGeometry(triGeo, 1);
    const edgeLine = new THREE.LineSegments(edgeGeo, prismEdgeMat);
    const g = new THREE.Group();
    g.add(triMesh, edgeLine);
    const homeX = col * 0.92 + (rand() - 0.5) * 0.35;
    const homeY = 3.15 + row * 1.15 + (rand() - 0.5) * 0.35;
    const homeZ = 0.55 + (rand() - 0.5) * 0.6;
    const rotX = (rand() - 0.5) * 0.35;
    const rotY = (rand() - 0.5) * 0.45;
    const rotZ = (i % 2 === 0 ? 0 : Math.PI) + (rand() - 0.5) * 0.28;
    g.position.set(homeX, homeY, homeZ);
    g.rotation.set(rotX, rotY, rotZ);
    g.renderOrder = 4;
    prismGroup.add(g);

    const outX = homeX === 0 ? (rand() < 0.5 ? -1 : 1) : Math.sign(homeX);
    prismShards.push({
      group: g,
      homeX,
      homeY,
      homeZ,
      velX: homeX * 2.1 + outX * (1.2 + rand() * 1.8),
      velY: (row + 0.2) * 1.8 + (rand() - 0.5) * 1.6,
      velZ: 2.2 + rand() * 2.8,
      rotX,
      rotY,
      rotZ,
      spinX: (rand() - 0.5) * 8,
      spinY: (rand() - 0.5) * 9,
      spinZ: (rand() - 0.5) * 8,
      delay: rand() * 0.08,
    });
  }
  root.add(prismGroup);

  const spiralGroup = new THREE.Group();
  const spiralMat = new THREE.MeshBasicMaterial({
    color: '#7dd3fc',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  for (let s = 0; s < 2; s++) {
    const pts: THREE.Vector3[] = [];
    for (let k = 0; k <= 36; k++) {
      const u = k / 36;
      const a = u * Math.PI * 3.1 + s * Math.PI;
      const r = lerp(2.1, 0.55, u);
      pts.push(new THREE.Vector3(Math.cos(a) * r, lerp(5.4, 0.7, u), Math.sin(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.035, 5, false), spiralMat);
    tube.renderOrder = 4;
    spiralGroup.add(tube);
  }
  root.add(spiralGroup);

  // Jagged golden-yellow & electric-cyan lightning bolts during dive (frame 00:03)
  const lightningGoldMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const lightningCyanMat = new THREE.MeshBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const lightningBolts: THREE.Mesh[] = [];
  const boltCount = lowSpec ? 8 : 12;
  for (let i = 0; i < boltCount; i++) {
    const isGold = i % 3 !== 2;
    const pts: THREE.Vector3[] = [];
    let bx = 0;
    let by = 0;
    const steps = 6;
    const totalH = 1.05 + rand() * 0.95;
    for (let k = 0; k <= steps; k++) {
      pts.push(new THREE.Vector3(bx, by, 0));
      bx += (k % 2 === 0 ? 1 : -1) * (0.14 + rand() * 0.14);
      by -= totalH / steps;
    }
    const mesh = new THREE.Mesh(
      createLightningRibbonGeometry(pts, isGold ? 0.048 : 0.036),
      isGold ? lightningGoldMat : lightningCyanMat
    );
    const angle = (i / boltCount) * Math.PI * 2 + rand() * 0.4;
    const radius = 0.65 + rand() * 1.45;
    mesh.position.set(Math.cos(angle) * radius, 2.2 + rand() * 3.5, Math.sin(angle) * radius * 0.65 + 0.35);
    mesh.rotation.z = (rand() - 0.5) * 0.65;
    mesh.renderOrder = 5;
    lightningBolts.push(mesh);
    root.add(mesh);
  }

  // 5. Radiant Frosted Impact Floor Burst, Hand Slam & Swirling Ribbons (frame 00:04)
  const frostFloorMat = new THREE.MeshBasicMaterial({
    map: frostBurstTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const frostFloor = new THREE.Mesh(new THREE.CircleGeometry(6.4, 48), frostFloorMat);
  frostFloor.rotation.x = -Math.PI / 2;
  frostFloor.position.set(0, 0.03, 0);
  frostFloor.renderOrder = 1;
  root.add(frostFloor);

  const handBurstMat = new THREE.MeshBasicMaterial({
    map: glintTex,
    color: '#e0f2fe',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const handBurst = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), handBurstMat);
  handBurst.rotation.x = -Math.PI / 2;
  handBurst.position.set(0.36, 0.05, 0.38);
  handBurst.renderOrder = 4;
  root.add(handBurst);

  const shockRingAMat = new THREE.MeshBasicMaterial({
    color: '#f0f9ff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const shockRingA = new THREE.Mesh(new THREE.RingGeometry(0.84, 1.0, 48), shockRingAMat);
  shockRingA.rotation.x = -Math.PI / 2;
  shockRingA.position.set(0, 0.05, 0);
  shockRingA.renderOrder = 3;
  root.add(shockRingA);

  const shockRingBMat = new THREE.MeshBasicMaterial({
    color: '#38bdf8',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  });
  const shockRingB = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.0, 48), shockRingBMat);
  shockRingB.rotation.x = -Math.PI / 2;
  shockRingB.position.set(0, 0.06, 0);
  shockRingB.renderOrder = 3;
  root.add(shockRingB);

  const swirlGroup = new THREE.Group();
  const swirlMats: THREE.MeshBasicMaterial[] = [];
  const swirlArcs: THREE.Mesh[] = [];
  const swirlSpecs = [
    { r: 1.55, tube: 0.042, arc: Math.PI * 1.35, color: '#e0f2fe', y: 0.55, rx: 0.42, rz: -0.25 },
    { r: 1.95, tube: 0.032, arc: Math.PI * 1.15, color: '#38bdf8', y: 0.92, rx: -0.34, rz: 0.32 },
    { r: 1.25, tube: 0.026, arc: Math.PI * 0.95, color: '#ffffff', y: 1.28, rx: 0.28, rz: 0.48 },
  ];
  for (const sp of swirlSpecs) {
    const mat = new THREE.MeshBasicMaterial({
      color: sp.color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    });
    const mesh = new THREE.Mesh(new THREE.TorusGeometry(sp.r, sp.tube, 6, 40, sp.arc), mat);
    mesh.position.y = sp.y;
    mesh.rotation.set(Math.PI / 2 + sp.rx, 0, sp.rz);
    mesh.renderOrder = 4;
    swirlMats.push(mat);
    swirlArcs.push(mesh);
    swirlGroup.add(mesh);
  }
  root.add(swirlGroup);

  // 6. Radial Faceted Sapphire Crystal Spike Eruption (frame 00:05)
  const spikeGroup = new THREE.Group();
  const spikeOuterMat: THREE.Material & { opacity: number } = lowSpec
    ? new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        emissive: '#0284c7',
        emissiveIntensity: 0.72,
        roughness: 0.16,
        metalness: 0.25,
        flatShading: true,
        transparent: true,
        opacity: 0,
      })
    : new THREE.MeshPhysicalMaterial({
        color: '#38bdf8',
        emissive: '#0369a1',
        emissiveIntensity: 0.68,
        roughness: 0.14,
        metalness: 0.18,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        flatShading: true,
        transparent: true,
        opacity: 0,
      });

  const spikeCoreMat = new THREE.MeshBasicMaterial({
    color: '#e0f2fe',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  const spikeEdgeMat = new THREE.LineBasicMaterial({
    color: '#bae6fd',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });

  // Base-anchored elongated hexagonal spire + faceted inner core
  const spireGeo = new THREE.CylinderGeometry(0, 0.26, 1.0, 6, 1);
  spireGeo.translate(0, 0.5, 0);
  const spireCoreGeo = new THREE.CylinderGeometry(0, 0.11, 0.88, 6, 1);
  spireCoreGeo.translate(0, 0.44, 0);
  const spireEdgeGeo = new THREE.EdgesGeometry(spireGeo, 18);

  const spikes: CrystalSpikeData[] = [];
  const spikeLayout = [
    // Dramatic left & right sweeping fan behind the rising character
    { x: -0.78, y: 0.48, z: -0.95, rz: 1.12, rx: -0.18, ry: 0.25, sy: 3.15, sxz: 1.12, delay: 0.0 },
    { x: 0.82, y: 0.45, z: -0.98, rz: -1.08, rx: -0.2, ry: -0.22, sy: 3.05, sxz: 1.08, delay: 0.02 },
    { x: -0.58, y: 0.72, z: -1.18, rz: 0.72, rx: -0.14, ry: 0.35, sy: 2.85, sxz: 0.96, delay: 0.05 },
    { x: 0.62, y: 0.78, z: -1.2, rz: -0.76, rx: -0.16, ry: -0.32, sy: 2.95, sxz: 0.98, delay: 0.06 },
    { x: -0.98, y: 0.25, z: -1.28, rz: 1.38, rx: 0.08, ry: 0.15, sy: 2.55, sxz: 1.15, delay: 0.08 },
    { x: 1.02, y: 0.22, z: -1.26, rz: -1.36, rx: 0.06, ry: -0.18, sy: 2.65, sxz: 1.12, delay: 0.09 },
    { x: -0.38, y: 1.08, z: -1.42, rz: 0.34, rx: -0.24, ry: 0.1, sy: 2.4, sxz: 0.84, delay: 0.11 },
    { x: 0.4, y: 1.05, z: -1.4, rz: -0.38, rx: -0.22, ry: -0.12, sy: 2.48, sxz: 0.86, delay: 0.12 },
    { x: -1.45, y: 0.08, z: -0.82, rz: 0.88, rx: 0.14, ry: 0.4, sy: 1.85, sxz: 0.92, delay: 0.14 },
    { x: 1.48, y: 0.1, z: -0.86, rz: -0.92, rx: 0.12, ry: -0.38, sy: 1.9, sxz: 0.92, delay: 0.15 },
    { x: -1.18, y: 0.95, z: -1.55, rz: 0.98, rx: -0.28, ry: 0.22, sy: 2.25, sxz: 0.74, delay: 0.17 },
    { x: 1.22, y: 0.92, z: -1.58, rz: -1.02, rx: -0.26, ry: -0.2, sy: 2.2, sxz: 0.72, delay: 0.18 },
    { x: -0.16, y: 0.18, z: -1.65, rz: 0.12, rx: -0.32, ry: 0.0, sy: 2.75, sxz: 0.78, delay: 0.13 },
    { x: 0.18, y: 0.15, z: -1.62, rz: -0.14, rx: -0.34, ry: 0.05, sy: 2.65, sxz: 0.76, delay: 0.16 },
    { x: -0.82, y: -0.02, z: -0.45, rz: 0.56, rx: 0.22, ry: 0.5, sy: 1.35, sxz: 0.75, delay: 0.2 },
    { x: 0.85, y: -0.02, z: -0.42, rz: -0.58, rx: 0.2, ry: -0.52, sy: 1.32, sxz: 0.74, delay: 0.21 },
  ];
  const activeSpikeCount = lowSpec ? 10 : spikeLayout.length;
  for (let i = 0; i < activeSpikeCount; i++) {
    const cfg = spikeLayout[i];
    const g = new THREE.Group();
    const outer = new THREE.Mesh(spireGeo, spikeOuterMat);
    const core = new THREE.Mesh(spireCoreGeo, spikeCoreMat);
    const edges = new THREE.LineSegments(spireEdgeGeo, spikeEdgeMat);
    g.add(outer, core, edges);
    g.position.set(cfg.x, cfg.y, cfg.z);
    g.rotation.set(cfg.rx, cfg.ry, cfg.rz);
    g.scale.set(0.001, 0.001, 0.001);
    g.renderOrder = 2;
    spikeGroup.add(g);
    spikes.push({
      group: g,
      targetScaleY: cfg.sy,
      targetScaleXZ: cfg.sxz,
      delay: cfg.delay,
    });
  }
  root.add(spikeGroup);

  // 7. Instanced 6-Pointed Crystalline Snowflakes
  const snowCount = lowSpec ? 34 : 56;
  const snowGeo = new THREE.PlaneGeometry(1, 1);
  const snowflakeMat = new THREE.MeshBasicMaterial({
    map: snowflakeTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const snowflakes = new THREE.InstancedMesh(snowGeo, snowflakeMat, snowCount);
  snowflakes.frustumCulled = false;
  snowflakes.renderOrder = 5;
  const snowflakeData: FloatingParticleData[] = [];
  for (let i = 0; i < snowCount; i++) {
    snowflakeData.push({
      phase: rand() * Math.PI * 2,
      angle: rand() * Math.PI * 2,
      radius: 0.75 + rand() * 2.75,
      baseY: 0.2 + rand() * 2.4,
      riseSpeed: 0.18 + rand() * 0.42,
      spinSpeed: (rand() - 0.5) * 2.4,
      size: 0.12 + rand() * 0.26,
      curveU: rand(),
      burstSpeed: 1.4 + rand() * 3.8,
      burstY: 0.45 + rand() * 2.1,
      offsetX: (rand() - 0.5) * 0.9,
      offsetZ: (rand() - 0.5) * 0.9,
    });
    _color.set(rand() < 0.35 ? '#e0f2fe' : '#ffffff');
    snowflakes.setColorAt(i, _color);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    snowflakes.setMatrixAt(i, _dummy.matrix);
  }
  if (snowflakes.instanceColor) snowflakes.instanceColor.needsUpdate = true;
  snowflakes.instanceMatrix.needsUpdate = true;
  root.add(snowflakes);

  // 8. Instanced 4-Point Spark / Star Glints (white, cyan, warm gold accents)
  const glintCount = lowSpec ? 36 : 64;
  const glintGeo = new THREE.PlaneGeometry(1, 1);
  const glintMat = new THREE.MeshBasicMaterial({
    map: glintTex,
    color: '#ffffff',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const glints = new THREE.InstancedMesh(glintGeo, glintMat, glintCount);
  glints.frustumCulled = false;
  glints.renderOrder = 5;
  const glintData: FloatingParticleData[] = [];
  for (let i = 0; i < glintCount; i++) {
    glintData.push({
      phase: rand() * Math.PI * 2,
      angle: rand() * Math.PI * 2,
      radius: 0.55 + rand() * 2.95,
      baseY: 0.15 + rand() * 2.8,
      riseSpeed: 0.25 + rand() * 0.58,
      spinSpeed: (rand() - 0.5) * 3.0,
      size: 0.08 + rand() * 0.18,
      curveU: rand(),
      burstSpeed: 1.8 + rand() * 4.4,
      burstY: 0.55 + rand() * 2.6,
      offsetX: (rand() - 0.5) * 1.15,
      offsetZ: (rand() - 0.5) * 1.15,
    });
    const pick = rand();
    _color.set(pick < 0.26 ? '#fde047' : pick < 0.65 ? '#7dd3fc' : '#ffffff');
    glints.setColorAt(i, _color);
    _dummy.scale.set(0, 0, 0);
    _dummy.updateMatrix();
    glints.setMatrixAt(i, _dummy.matrix);
  }
  if (glints.instanceColor) glints.instanceColor.needsUpdate = true;
  glints.instanceMatrix.needsUpdate = true;
  root.add(glints);

  // 9. Dynamic Ice Key & Rim Lights (dramatic under-glow on impact)
  const iceLight = new THREE.PointLight('#7dd3fc', 0, 14, 1.5);
  iceLight.position.set(0.4, 0.9, 1.8);
  root.add(iceLight);

  const rimLight = new THREE.PointLight('#38bdf8', 0, 16, 1.4);
  rimLight.position.set(-1.1, 2.2, -1.8);
  root.add(rimLight);

  const dispose = () => {
    const ownedGeos = new Set<THREE.BufferGeometry>();
    const ownedMats = new Set<THREE.Material>();
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (m.geometry) ownedGeos.add(m.geometry);
      if (m.material) {
        if (Array.isArray(m.material)) {
          for (const mat of m.material) ownedMats.add(mat);
        } else {
          ownedMats.add(m.material);
        }
      }
    });
    ownedGeos.forEach((g) => g.dispose());
    ownedMats.forEach((m) => m.dispose());
    for (const tex of textures) tex.dispose();
  };

  return {
    root,
    skyDome,
    skyMat,
    skateCurve,
    ribbonInnerGeo,
    ribbonOuterGeo,
    ribbonInnerMat,
    ribbonOuterMat,
    ribbonSegments,
    ribbonIndicesPerSeg,
    skateDisc,
    skateDiscMat,
    rinkArcGroup,
    rinkArcMat,
    prismGroup,
    prismFillMat,
    prismEdgeMat,
    prismShards,
    spiralGroup,
    spiralMat,
    lightningGoldMat,
    lightningCyanMat,
    lightningBolts,
    frostFloor,
    frostFloorMat,
    handBurst,
    handBurstMat,
    shockRingA,
    shockRingAMat,
    shockRingB,
    shockRingBMat,
    swirlGroup,
    swirlMats,
    swirlArcs,
    spikeGroup,
    spikeOuterMat,
    spikeCoreMat,
    spikeEdgeMat,
    spikes,
    snowflakes,
    snowflakeMat,
    snowflakeData,
    glints,
    glintMat,
    glintData,
    iceLight,
    rimLight,
    textures,
    dispose,
  };
}

export function resetRigAfterEntrance(rig: CharacterRig, showWings: boolean) {
  rig.weaponSocket.visible = true;
  rig.emoteMp40Group.visible = false;
  rig.emoteAwmGroup.visible = false;
  rig.chromaticVfxGroup.visible = false;
  rig.blackHoleVfxGroup.visible = false;
  rig.parachuteGroup.visible = false;
  rig.skyboardGroup.visible = false;
  rig.vestMesh.visible = false;
  rig.angelWings.visible = showWings;
  rig.angelWings.rotation.set(0, 0, 0);
  rig.bodyPivot.position.set(0, 0.9, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.head.rotation.set(0, 0, 0);
  rig.leftLeg.rotation.set(0, 0, 0);
  rig.rightLeg.rotation.set(0, 0, 0);
  rig.leftArm.rotation.set(-0.55, 0.34, 0.05);
  rig.rightArm.rotation.set(-0.72, 0.26, -0.06);
  rig.root.rotation.set(0, 0, 0);
}

export function updateGlacialEntrance(
  h: GlacialEntranceHandle,
  rig: CharacterRig,
  showWings: boolean,
  camera: THREE.PerspectiveCamera,
  anchorX: number,
  anchorY: number,
  anchorZ: number,
  t: number,
  portrait: boolean,
  lobbyCamGoal: THREE.Vector3,
  lobbyCamTarget: THREE.Vector3,
  lobbyFov: number,
  inline = true,
  targetYaw = 0.08,
  vfxScale = 0.44
): GlacialEntranceUpdateResult {
  if (t >= ENTRANCE_DURATION_SEC) {
    h.root.visible = false;
    h.root.scale.setScalar(1);
    return { lobbyBlend: 1, hideLobbyArena: false, fov: lobbyFov, shakeX: 0, shakeY: 0, finished: true };
  }

  const sc = inline ? vfxScale : 1;
  const invSc = 1 / Math.max(0.05, sc);

  h.root.visible = true;
  h.root.position.set(anchorX, anchorY, anchorZ);
  h.root.scale.setScalar(sc);

  // Fade envelope
  const fadeIn = smoothstep(0.0, 0.14, t);
  const fadeOut = smoothstep(5.2, ENTRANCE_DURATION_SEC, t);
  const skyAlpha = inline ? 0 : fadeIn * (1 - fadeOut);
  h.skyDome.visible = !inline && skyAlpha > 0.005;
  h.skyMat.opacity = skyAlpha;
  if (h.skyDome.visible) {
    h.skyDome.rotation.y = t * 0.06;
  }

  // Hide weapon & extraneous VFX while performing the cinematic
  rig.weaponSocket.visible = t > 5.72;
  rig.emoteMp40Group.visible = false;
  rig.emoteAwmGroup.visible = false;
  rig.chromaticVfxGroup.visible = false;
  rig.blackHoleVfxGroup.visible = false;
  rig.parachuteGroup.visible = false;
  rig.skyboardGroup.visible = false;
  rig.vestMesh.visible = false;
  rig.angelWings.visible = showWings;

  // --- A. Character Position & Skeletal Pose ---
  if (t < 2.95) {
    const skateU = clamp01(t / 2.95);
    // Smooth speed easing: zippy sweep, slight hang at vertical apex
    const easedU =
      skateU < 0.68
        ? lerp(0, 0.72, skateU / 0.68)
        : lerp(0.72, 1.0, easeOutCubic((skateU - 0.68) / 0.32));

    h.skateCurve.getPointAt(easedU, _pos);
    h.skateCurve.getPointAt(Math.min(1, easedU + 0.015), _nextPos);
    _vel.subVectors(_nextPos, _pos);
    const travelYaw = Math.atan2(_vel.x, _vel.z);

    rig.root.position.set(anchorX + _pos.x * sc, anchorY + _pos.y * sc, anchorZ + _pos.z * sc);

    if (t < 2.02) {
      // Crouched speed-skate stance carving the U-arc (frames 00:00–00:01)
      const stride = Math.sin(t * 7.2);
      const carveBank = t < 0.9 ? 0.36 : -0.44;
      rig.root.rotation.set(0, travelYaw, 0);
      rig.bodyPivot.position.set(0, 0.56 + Math.abs(stride) * 0.04, 0);
      rig.bodyPivot.rotation.set(0.62, stride * 0.14, carveBank);
      rig.head.rotation.set(-0.48, -stride * 0.12, -carveBank * 0.45);
      rig.leftLeg.rotation.set(-0.98 + stride * 0.32, 0.12, -0.34);
      rig.rightLeg.rotation.set(0.55 - stride * 0.32, -0.12, 0.34);
      rig.leftArm.rotation.set(-0.78 + stride * 0.25, 0.18, -0.48);
      rig.rightArm.rotation.set(0.72 - stride * 0.25, -0.22, 0.68);
    } else {
      // Soaring vertical crescent spiral leap (frame 00:02)
      const leapT = smoothstep(2.02, 2.95, t);
      const spin = leapT * Math.PI * 2.15;
      rig.root.rotation.set(0, travelYaw + spin, 0);
      rig.bodyPivot.position.set(0, 0.68, 0);
      rig.bodyPivot.rotation.set(-0.42 + leapT * 0.95, 0, -0.32 * (1 - leapT));
      rig.head.rotation.set(-0.18, 0, 0);
      rig.leftLeg.rotation.set(-1.12, 0.1, -0.22);
      rig.rightLeg.rotation.set(0.32, -0.1, 0.24);
      rig.leftArm.rotation.set(-1.15, 0.2, -0.95);
      rig.rightArm.rotation.set(-1.25, -0.2, 0.92);
    }
  } else if (t < 3.45) {
    // High-speed plunge through shattering prisms toward landing (frame 00:03)
    const diveT = clamp01((t - 2.95) / 0.5);
    const accel = diveT * diveT * (1.25 - 0.25 * diveT);
    const py = lerp(6.15, 0.0, accel);
    const pz = lerp(-0.35, 0.0, accel);
    rig.root.position.set(anchorX, anchorY + py * sc, anchorZ + pz * sc);
    rig.root.rotation.set(0, targetYaw + (1 - diveT) * 0.45, 0);
    rig.bodyPivot.position.set(0, lerp(0.72, 0.52, diveT), 0);
    rig.bodyPivot.rotation.set(lerp(0.28, 0.68, diveT), 0, 0);
    rig.head.rotation.set(-0.52, 0, 0);
    rig.leftLeg.rotation.set(-0.95, 0.14, -0.26);
    rig.rightLeg.rotation.set(0.38, -0.14, 0.28);
    rig.leftArm.rotation.set(0.78, -0.22, -0.98);
    rig.rightArm.rotation.set(-0.85, 0.18, 0.55);
  } else if (t < 4.38) {
    // Iconic 3-point superhero crouch landing on frosted ice floor (frame 00:04)
    const impactBounce = Math.sin(clamp01((t - 3.45) / 0.18) * Math.PI) * 0.055;
    const holdT = smoothstep(3.45, 4.38, t);
    rig.root.position.set(anchorX, anchorY, anchorZ);
    rig.root.rotation.set(0, targetYaw, 0);
    rig.bodyPivot.position.set(0, 0.49 - impactBounce + holdT * 0.03, 0);
    rig.bodyPivot.rotation.set(0.64 - holdT * 0.05, 0.14, -0.08);
    // Head lifts slightly to lock eyes with camera
    rig.head.rotation.set(lerp(-0.42, -0.58, holdT), -0.14, 0.06);
    // Viewer-left leg braced forward/wide, viewer-right leg swept back low
    rig.leftLeg.rotation.set(-1.32, 0.24, -0.34);
    rig.rightLeg.rotation.set(0.46, -0.18, 0.34);
    // Viewer-right hand planted firmly down on the glowing ice; viewer-left arm flung back for balance
    rig.rightArm.rotation.set(-0.54, 0.14, 0.38);
    rig.leftArm.rotation.set(0.88, -0.26, -1.06);
  } else if (t < 5.28) {
    // Proud heroic rise while sapphire crystal spikes erupt behind (frame 00:05)
    const riseT = easeOutCubic((t - 4.38) / 0.72);
    rig.root.position.set(anchorX, anchorY, anchorZ);
    rig.root.rotation.set(0, targetYaw, 0);
    rig.bodyPivot.position.set(0, lerp(0.52, 0.9, riseT), 0);
    rig.bodyPivot.rotation.set(lerp(0.59, -0.1, riseT), lerp(0.14, 0.0, riseT), lerp(-0.08, 0.0, riseT));
    // Head tilts confidently slightly back/up
    rig.head.rotation.set(lerp(-0.58, -0.2, riseT), lerp(-0.14, 0.04, riseT), lerp(0.06, 0.0, riseT));
    rig.leftLeg.rotation.set(lerp(-1.32, 0.04, riseT), lerp(0.24, 0, riseT), lerp(-0.34, -0.1, riseT));
    rig.rightLeg.rotation.set(lerp(0.46, -0.02, riseT), lerp(-0.18, 0, riseT), lerp(0.34, 0.1, riseT));
    rig.leftArm.rotation.set(lerp(0.88, -0.06, riseT), lerp(-0.26, 0, riseT), lerp(-1.06, -0.32, riseT));
    rig.rightArm.rotation.set(lerp(-0.54, -0.08, riseT), lerp(0.14, 0, riseT), lerp(0.38, 0.32, riseT));
  } else {
    // Smooth settle into lobby idle posture (frame 00:06)
    const settleT = smoothstep(5.28, ENTRANCE_DURATION_SEC, t);
    rig.root.position.set(anchorX, anchorY, anchorZ);
    rig.root.rotation.set(0, targetYaw, 0);
    rig.bodyPivot.position.set(0, 0.9, 0);
    rig.bodyPivot.rotation.set(lerp(-0.1, 0, settleT), 0, 0);
    rig.head.rotation.set(lerp(-0.2, 0, settleT), lerp(0.04, 0, settleT), 0);
    rig.leftLeg.rotation.set(lerp(0.04, 0, settleT), 0, lerp(-0.1, 0, settleT));
    rig.rightLeg.rotation.set(lerp(-0.02, 0, settleT), 0, lerp(0.1, 0, settleT));
    rig.leftArm.rotation.set(lerp(-0.06, -0.55, settleT), lerp(0, 0.34, settleT), lerp(-0.32, 0.05, settleT));
    rig.rightArm.rotation.set(lerp(-0.08, -0.72, settleT), lerp(0, 0.26, settleT), lerp(0.32, -0.06, settleT));
  }

  // --- B. Progressive Luminous Frost-Skate Ribbon ---
  const ribbonVis = t < 3.45 ? fadeIn * (1 - smoothstep(2.92, 3.45, t)) : 0;
  if (ribbonVis > 0.005) {
    const skateU = clamp01(t / 2.95);
    const headU =
      skateU < 0.68
        ? lerp(0, 0.72, skateU / 0.68)
        : lerp(0.72, 1.0, easeOutCubic((skateU - 0.68) / 0.32));
    const tailLen = t < 2.1 ? 0.36 : 0.44;
    const startSeg = Math.max(0, Math.floor((headU - tailLen) * h.ribbonSegments));
    const endSeg = Math.min(h.ribbonSegments, Math.ceil(headU * h.ribbonSegments));
    const countSeg = Math.max(0, endSeg - startSeg);
    h.ribbonInnerGeo.setDrawRange(startSeg * h.ribbonIndicesPerSeg, countSeg * h.ribbonIndicesPerSeg);
    h.ribbonOuterGeo.setDrawRange(startSeg * h.ribbonIndicesPerSeg, countSeg * h.ribbonIndicesPerSeg);
    h.ribbonInnerMat.opacity = 0.92 * ribbonVis;
    h.ribbonOuterMat.opacity = 0.56 * ribbonVis;
  } else {
    h.ribbonInnerGeo.setDrawRange(0, 0);
    h.ribbonOuterGeo.setDrawRange(0, 0);
  }

  // Under-boot skate glow disc & curved rink arc
  const discVis = fadeIn * (1 - smoothstep(2.05, 2.38, t));
  h.skateDiscMat.opacity = 0.85 * discVis;
  if (discVis > 0.005) {
    h.skateDisc.position.set(
      (rig.root.position.x - anchorX) * invSc,
      (rig.root.position.y - anchorY) * invSc + 0.04 * invSc,
      (rig.root.position.z - anchorZ) * invSc
    );
    const pulse = 1 + Math.sin(t * 16) * 0.1;
    const discBoost = inline ? 1.55 : 1;
    h.skateDisc.scale.set(1.25 * pulse * discBoost, 1.85 * pulse * discBoost, 1);
    h.skateDisc.rotation.z = rig.root.rotation.y;
  }

  const rinkVis = smoothstep(0.65, 1.15, t) * (1 - smoothstep(2.1, 2.55, t));
  h.rinkArcMat.opacity = 0.62 * rinkVis;
  h.rinkArcGroup.rotation.y = t * 1.45;

  // --- C. Shattering Triangular Prism Facets + Spiral Rings + Gold/Cyan Lightning ---
  const prismIn = smoothstep(2.72, 2.95, t);
  const prismOut = smoothstep(3.26, 3.55, t);
  const prismAlpha = prismIn * (1 - prismOut);
  h.prismGroup.visible = prismAlpha > 0.005;
  if (h.prismGroup.visible) {
    h.prismFillMat.opacity = 0.72 * prismAlpha;
    h.prismEdgeMat.opacity = 0.92 * prismAlpha;
    for (const sh of h.prismShards) {
      const burst = Math.max(0, t - 3.06 - sh.delay);
      sh.group.position.set(
        sh.homeX + sh.velX * burst,
        sh.homeY + sh.velY * burst,
        sh.homeZ + sh.velZ * burst
      );
      sh.group.rotation.set(
        sh.rotX + sh.spinX * burst,
        sh.rotY + sh.spinY * burst,
        sh.rotZ + sh.spinZ * burst
      );
      const sc = 1 - smoothstep(0.18, 0.45, burst) * 0.4;
      sh.group.scale.setScalar(Math.max(0.01, sc));
    }
  }

  const spiralAlpha = smoothstep(2.68, 2.95, t) * (1 - smoothstep(3.32, 3.58, t));
  h.spiralMat.opacity = 0.85 * spiralAlpha;
  h.spiralGroup.rotation.y = t * 4.8;

  const boltAlpha = smoothstep(2.76, 2.96, t) * (1 - smoothstep(3.35, 3.56, t));
  if (boltAlpha > 0.005) {
    const flicker = 0.65 + 0.35 * Math.abs(Math.sin(t * 48));
    h.lightningGoldMat.opacity = 0.95 * boltAlpha * flicker;
    h.lightningCyanMat.opacity = 0.9 * boltAlpha * (1.2 - flicker * 0.5);
    for (let i = 0; i < h.lightningBolts.length; i++) {
      const b = h.lightningBolts[i];
      b.visible = Math.sin(t * 54 + i * 2.1) > -0.25;
      b.scale.y = 0.8 + 0.45 * Math.abs(Math.sin(t * 36 + i));
    }
  } else {
    h.lightningGoldMat.opacity = 0;
    h.lightningCyanMat.opacity = 0;
  }

  // --- D. Impact Frost Floor Burst, Hand Slam, Shockwaves & Swirling Ribbons ---
  const impactIn = smoothstep(3.4, 3.52, t);
  const floorFade = 1 - smoothstep(5.05, 5.82, t);
  const floorAlpha = impactIn * floorFade;
  h.frostFloorMat.opacity = 0.96 * floorAlpha;
  const floorScale = lerp(0.32, inline ? 1.22 : 1.12, easeOutCubic((t - 3.4) / 0.45));
  h.frostFloor.scale.setScalar(floorScale);
  h.frostFloor.rotation.z = (t - 3.4) * 0.14;

  const handAlpha = smoothstep(3.42, 3.49, t) * (1 - smoothstep(3.75, 4.35, t));
  h.handBurstMat.opacity = 0.98 * handAlpha;
  const handScale = lerp(0.4, 1.35, easeOutCubic((t - 3.42) / 0.28));
  h.handBurst.scale.setScalar(handScale);
  h.handBurst.rotation.z = t * 1.8;

  const ringAT = clamp01((t - 3.43) / 0.65);
  h.shockRingAMat.opacity = ringAT > 0 && ringAT < 1 ? (1 - ringAT) * 0.95 : 0;
  h.shockRingA.scale.setScalar(lerp(0.25, 5.8, easeOutCubic(ringAT)));

  const ringBT = clamp01((t - 3.52) / 0.82);
  h.shockRingBMat.opacity = ringBT > 0 && ringBT < 1 ? (1 - ringBT) * 0.78 : 0;
  h.shockRingB.scale.setScalar(lerp(0.25, 7.2, easeOutCubic(ringBT)));

  const swirlAlpha = smoothstep(3.43, 3.62, t) * (1 - smoothstep(4.78, 5.5, t));
  for (let i = 0; i < h.swirlArcs.length; i++) {
    h.swirlMats[i].opacity = (i === 0 ? 0.86 : i === 1 ? 0.68 : 0.75) * swirlAlpha;
    h.swirlArcs[i].rotation.y = (t - 3.43) * (i % 2 === 0 ? 3.2 : -2.6) + i * 1.3;
    const sc = lerp(0.68, 1.18, easeOutCubic((t - 3.43) / 0.55));
    h.swirlArcs[i].scale.setScalar(sc);
  }

  // --- E. Radial Sapphire Crystal Spike Eruption (frame 00:05) ---
  const spikeOut = smoothstep(5.12, 5.72, t);
  const spikeAny = t > 4.08 && spikeOut < 1;
  h.spikeGroup.visible = spikeAny;
  if (spikeAny) {
    const spikeInGlobal = smoothstep(4.08, 4.35, t);
    const vis = spikeInGlobal * (1 - spikeOut);
    h.spikeOuterMat.opacity = 0.88 * vis;
    h.spikeCoreMat.opacity = 0.62 * vis;
    h.spikeEdgeMat.opacity = 0.78 * vis;
    for (const sp of h.spikes) {
      const grow = easeOutBack((t - 4.1 - sp.delay) / 0.42);
      const shrink = 1 - smoothstep(5.15 + sp.delay * 0.35, 5.72, t);
      const s = Math.max(0.001, grow * shrink) * (inline ? 1.3 : 1);
      sp.group.scale.set(sp.targetScaleXZ * s, sp.targetScaleY * s, sp.targetScaleXZ * s);
    }
  }

  // --- F. Dynamic Camera Choreography (skipped in inline mode so normal lobby stays framed) ---
  let targetFov = lobbyFov;
  let outShakeX = 0;
  let outShakeY = 0;

  if (inline) {
    if (t >= 3.45 && t < 3.74) {
      const shakeAmt = Math.max(0, 1 - (t - 3.45) / 0.29) * 0.045;
      outShakeX = Math.sin(t * 92) * shakeAmt;
      outShakeY = Math.cos(t * 108) * shakeAmt * 0.65;
    }
  } else {
    const portraitPad = portrait ? 1.34 : 1.0;
    targetFov = 54;

    if (t < 2.05) {
      // Wide sweeping tracking shot across dark cosmic void (frames 00:00–00:01)
      const p = smoothstep(0.0, 2.05, t);
      _camPos.set(
        lerp(-1.1, 0.35, p),
        lerp(3.1, 2.25, p),
        lerp(9.6, 7.9, p) * portraitPad
      );
      _camLook.set(
        lerp(-1.8, -0.15, p),
        lerp(1.15, 0.72, p),
        lerp(-1.1, -0.15, p)
      );
      targetFov = 55;
    } else if (t < 2.95) {
      // Tilt upward tracking the soaring vertical crescent leap (frame 00:02)
      const p = smoothstep(2.05, 2.95, t);
      _camPos.set(
        lerp(0.35, -0.45, p),
        lerp(2.25, 2.9, p),
        lerp(7.9, 8.6, p) * portraitPad
      );
      _camLook.set(
        lerp(-0.15, 0.55, p),
        lerp(0.72, 3.85, p),
        lerp(-0.15, -0.65, p)
      );
      targetFov = 56;
    } else if (t < 3.45) {
      // Dramatic dive through shattering prisms (frame 00:03)
      const p = smoothstep(2.95, 3.45, t);
      _camPos.set(
        lerp(-0.45, 0.28, p),
        lerp(2.55, 1.05, p),
        lerp(6.8, 4.1, p) * portraitPad
      );
      _camLook.set(0.0, lerp(3.4, 0.95, p), 0.0);
      targetFov = lerp(56, 50, p);
    } else if (t < 4.38) {
      // Iconic low-angle close-up on the 3-point hero landing (frame 00:04)
      const p = smoothstep(3.45, 4.38, t);
      const shakeAmt = Math.max(0, 1 - (t - 3.45) / 0.24) * 0.09;
      const shakeX = Math.sin(t * 95) * shakeAmt;
      const shakeY = Math.cos(t * 112) * shakeAmt * 0.7;
      _camPos.set(
        lerp(0.34, -0.18, p) + shakeX,
        lerp(0.76, 0.84, p) + shakeY,
        lerp(2.38, 2.68, p) * portraitPad
      );
      _camLook.set(lerp(-0.04, 0.02, p), lerp(0.84, 0.92, p), 0.0);
      targetFov = 48;
    } else if (t < 5.28) {
      // Heroic upward low-angle tilt during rise & crystal eruption (frame 00:05)
      const p = smoothstep(4.38, 5.28, t);
      _camPos.set(
        lerp(-0.18, 0.08, p),
        lerp(0.84, 1.04, p),
        lerp(2.68, 3.22, p) * portraitPad
      );
      _camLook.set(0.0, lerp(0.92, 1.24, p), 0.0);
      targetFov = lerp(48, 50, p);
    } else {
      // Smooth seamless glide back to normal lobby camera (frame 00:06)
      const p = smoothstep(5.28, ENTRANCE_DURATION_SEC, t);
      _camPos.set(
        lerp(0.08, lobbyCamGoal.x - anchorX, p),
        lerp(1.04, lobbyCamGoal.y - anchorY, p),
        lerp(3.22 * portraitPad, lobbyCamGoal.z - anchorZ, p)
      );
      _camLook.set(
        lerp(0.0, lobbyCamTarget.x - anchorX, p),
        lerp(1.24, lobbyCamTarget.y - anchorY, p),
        lerp(0.0, lobbyCamTarget.z - anchorZ, p)
      );
      targetFov = lerp(50, lobbyFov, p);
    }

    camera.position.set(anchorX + _camPos.x, anchorY + _camPos.y, anchorZ + _camPos.z);
    camera.lookAt(anchorX + _camLook.x, anchorY + _camLook.y, anchorZ + _camLook.z);
  }

  // --- G. Instanced Snowflakes & Star Glints ---
  const partAlpha = fadeIn * (1 - fadeOut);
  h.snowflakeMat.opacity = 0.94 * partAlpha;
  h.glintMat.opacity = 0.95 * partAlpha;

  const updateParticleBatch = (
    mesh: THREE.InstancedMesh,
    data: FloatingParticleData[],
    isSnow: boolean
  ) => {
    const skateU = clamp01(t / 2.95);
    const headU =
      skateU < 0.68
        ? lerp(0, 0.72, skateU / 0.68)
        : lerp(0.72, 1.0, easeOutCubic((skateU - 0.68) / 0.32));

    for (let i = 0; i < data.length; i++) {
      const d = data[i];
      if (t < 3.45) {
        // Trail sparkling behind the skating & soaring character
        const distBehind = headU - d.curveU;
        if (distBehind < 0 || distBehind > 0.42 || t > 3.35) {
          _dummy.scale.set(0, 0, 0);
        } else {
          h.skateCurve.getPointAt(d.curveU, _pos);
          const life = 1 - distBehind / 0.42;
          const drift = distBehind * 1.9;
          _dummy.position.set(
            _pos.x + d.offsetX * (0.4 + drift),
            _pos.y + Math.abs(d.offsetZ) * 0.35 + drift * 0.45,
            _pos.z + d.offsetZ * (0.4 + drift)
          );
          _dummy.quaternion.copy(camera.quaternion);
          if (isSnow) _dummy.rotateZ(t * d.spinSpeed + d.phase);
          const pSize = d.size * (0.55 + life * 0.95) * (t < 2.0 ? 0.85 : 1.15) * (inline ? 1.45 : 1);
          _dummy.scale.setScalar(pSize);
        }
      } else {
        // Post-impact radial frost burst transitioning into gentle drifting snowfall
        const post = t - 3.45;
        const burst = easeOutCubic(post / 0.9);
        const a = d.angle + post * (isSnow ? 0.32 : 0.48);
        const r = lerp(0.25, d.radius, burst) + post * 0.22;
        const y = d.baseY * burst + post * d.riseSpeed;
        const twinkle = isSnow ? 1 : 0.55 + 0.45 * Math.sin(t * 8.5 + d.phase);
        const fadeP = smoothstep(0.0, 0.12, post) * (1 - smoothstep(1.9, 2.48, post));
        _dummy.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
        _dummy.quaternion.copy(camera.quaternion);
        if (isSnow) _dummy.rotateZ(t * d.spinSpeed + d.phase);
        _dummy.scale.setScalar(Math.max(0, d.size * 1.15 * twinkle * fadeP * (inline ? 1.45 : 1)));
      }
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  updateParticleBatch(h.snowflakes, h.snowflakeData, true);
  updateParticleBatch(h.glints, h.glintData, false);

  // --- H. Dynamic Ice Point Lights ---
  const impactFlash = Math.max(0, 1 - Math.abs(t - 3.48) / 0.35);
  const skateGlow = t < 3.45 ? 2.2 : 0;
  const landingGlow = t >= 3.45 ? 3.2 * (1 - fadeOut) : 0;
  const lightMult = inline ? 0.65 : 1;
  h.iceLight.intensity = (skateGlow + landingGlow + impactFlash * 5.2) * fadeIn * lightMult;
  h.iceLight.position.set(
    (rig.root.position.x - anchorX) * invSc + 0.35 * invSc,
    (rig.root.position.y - anchorY) * invSc + 0.85 * invSc,
    (rig.root.position.z - anchorZ) * invSc + 1.55 * invSc
  );
  h.rimLight.intensity = (t >= 3.45 ? 3.6 : 1.8) * fadeIn * (1 - fadeOut) * lightMult;

  return {
    lobbyBlend: inline ? 1 : fadeOut,
    hideLobbyArena: inline ? false : skyAlpha > 0.94,
    fov: targetFov,
    shakeX: outShakeX,
    shakeY: outShakeY,
    finished: false,
  };
}
