import * as THREE from 'three';
import { CHRISTMAS_PETS } from './constants';
import { CollabThemeId } from './types';

export interface ThemeDecorHandle {
  group: THREE.Group;
  theme: CollabThemeId;
  update: (timeSec: number, dt: number) => void;
  dispose: () => void;
}

interface BlinkingBulb {
  mat: THREE.MeshStandardMaterial;
  phase: number;
  speed: number;
  base: number;
}

function makeNoShadow(obj: THREE.Object3D) {
  obj.userData.noShadow = true;
  obj.castShadow = false;
  obj.receiveShadow = false;
}

function buildChristmasTree(scale = 1, bulbs: BlinkingBulb[] = []): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.9 });
  const pineMat1 = new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.85 });
  const pineMat2 = new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.82 });
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.65,
    emissive: '#e0f2fe',
    emissiveIntensity: 0.14,
  });
  const starMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f59e0b',
    emissiveIntensity: 1.5,
    metalness: 0.8,
    roughness: 0.2,
  });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 1.5, 8), trunkMat);
  trunk.position.y = 0.75;
  tree.add(trunk);

  const layers = [
    { y: 2.1, r: 2.15, h: 2.5, m: pineMat1 },
    { y: 3.7, r: 1.65, h: 2.1, m: pineMat2 },
    { y: 5.1, r: 1.12, h: 1.8, m: pineMat1 },
    { y: 6.2, r: 0.66, h: 1.35, m: pineMat2 },
  ];
  layers.forEach((l, idx) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(l.r, l.h, 10), l.m);
    cone.position.y = l.y;
    cone.castShadow = true;
    tree.add(cone);

    const snowCap = new THREE.Mesh(
      new THREE.ConeGeometry(l.r * 0.74, l.h * 0.36, 10),
      snowMat
    );
    snowCap.position.y = l.y + l.h * 0.28;
    tree.add(snowCap);

    // Ornaments / glowing Christmas lights ring
    const count = 8 - idx;
    const colors = ['#ef4444', '#fbbf24', '#38bdf8', '#22c55e', '#f472b6'];
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + idx * 0.4;
      const rr = l.r * 0.78;
      const col = colors[(i + idx) % colors.length];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 1.25,
        roughness: 0.25,
      });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mat);
      bulb.position.set(
        Math.cos(angle) * rr,
        l.y - l.h * 0.22,
        Math.sin(angle) * rr
      );
      makeNoShadow(bulb);
      tree.add(bulb);
      bulbs.push({ mat, phase: i * 0.7 + idx, speed: 2.8 + (i % 3) * 0.7, base: 1.2 });
    }
  });

  // Top Golden Star
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), starMat);
  star.position.y = 7.15;
  star.scale.set(1, 1.2, 0.55);
  makeNoShadow(star);
  tree.add(star);
  bulbs.push({ mat: starMat, phase: 0, speed: 2.0, base: 1.6 });

  // Gift boxes around base
  const giftSpecs = [
    { x: 1.2, z: 0.8, s: 0.65, c: '#dc2626', r: '#fbbf24' },
    { x: -1.1, z: 0.9, s: 0.58, c: '#16a34a', r: '#f8fafc' },
    { x: 0.4, z: -1.3, s: 0.72, c: '#2563eb', r: '#fde047' },
    { x: -1.35, z: -0.7, s: 0.5, c: '#9333ea', r: '#f8fafc' },
  ];
  for (const g of giftSpecs) {
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(g.s, g.s * 0.85, g.s),
      new THREE.MeshStandardMaterial({ color: g.c, roughness: 0.45 })
    );
    box.position.set(g.x, g.s * 0.425, g.z);
    const ribbon = new THREE.Mesh(
      new THREE.BoxGeometry(g.s * 1.04, g.s * 0.88, g.s * 0.2),
      new THREE.MeshStandardMaterial({ color: g.r, roughness: 0.3, metalness: 0.4 })
    );
    box.add(ribbon);
    tree.add(box);
  }

  tree.scale.setScalar(scale);
  return tree;
}

function buildReindeer(scale = 1): THREE.Group {
  const deer = new THREE.Group();
  const fur = new THREE.MeshStandardMaterial({ color: '#8b5a2b', roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3b2412', roughness: 0.8 });
  const noseMat = new THREE.MeshStandardMaterial({
    color: '#ef4444',
    emissive: '#ef4444',
    emissiveIntensity: 1.6,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.58, 1.25), fur);
  body.position.y = 0.92;
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.6, 0.32), fur);
  neck.position.set(0, 1.32, 0.48);
  neck.rotation.x = 0.25;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.32, 0.52), fur);
  head.position.set(0, 1.64, 0.68);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), noseMat);
  nose.position.set(0, 1.6, 0.95);
  makeNoShadow(nose);

  const antlerL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.08), dark);
  antlerL.position.set(-0.18, 1.94, 0.56);
  antlerL.rotation.z = 0.42;
  const antlerR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.08), dark);
  antlerR.position.set(0.18, 1.94, 0.56);
  antlerR.rotation.z = -0.42;

  const legOffsets: Array<[number, number]> = [
    [-0.2, 0.42],
    [0.2, 0.42],
    [-0.2, -0.42],
    [0.2, -0.42],
  ];
  for (const [lx, lz] of legOffsets) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.68, 0.14), dark);
    leg.position.set(lx, 0.34, lz);
    deer.add(leg);
  }

  deer.add(body, neck, head, nose, antlerL, antlerR);
  deer.scale.setScalar(scale);
  return deer;
}

function buildLightGarland(radius: number, y: number, count: number, bulbs: BlinkingBulb[]): THREE.Group {
  const garland = new THREE.Group();
  const colors = ['#ef4444', '#22c55e', '#fbbf24', '#38bdf8', '#f472b6'];
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const col = colors[i % colors.length];
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 1.4,
    });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), mat);
    bulb.position.set(
      Math.cos(angle) * radius,
      y + Math.sin(angle * 3) * 0.25,
      Math.sin(angle) * radius
    );
    makeNoShadow(bulb);
    garland.add(bulb);
    bulbs.push({ mat, phase: i * 0.55, speed: 3.1 + (i % 4) * 0.4, base: 1.3 });
  }
  return garland;
}

function buildFallingParticles(
  count: number,
  spread: number,
  height: number,
  colorHex: string,
  size: number
): THREE.Points {
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * spread * 2;
    positions[i * 3 + 1] = Math.random() * height;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spread * 2;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: colorHex,
    size,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  makeNoShadow(pts);
  return pts;
}

function buildHalloweenPumpkin(scale = 1, bulbs: BlinkingBulb[] = []): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.65, 10, 8),
    new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.7 })
  );
  body.scale.set(1.15, 0.86, 1.15);
  body.position.y = 0.56;
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.12, 0.35, 6),
    new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.9 })
  );
  stem.position.y = 1.12;
  const glowMat = new THREE.MeshStandardMaterial({
    color: '#fde047',
    emissive: '#f97316',
    emissiveIntensity: 1.8,
  });
  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.1), glowMat);
  eyeL.position.set(-0.22, 0.65, 0.68);
  const eyeR = eyeL.clone();
  eyeR.position.x = 0.22;
  g.add(body, stem, eyeL, eyeR);
  bulbs.push({ mat: glowMat, phase: Math.random() * 4, speed: 3.4, base: 1.6 });
  g.scale.setScalar(scale);
  return g;
}

function disposeGroupResources(root: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.geometry && !geos.has(m.geometry)) {
      geos.add(m.geometry);
      m.geometry.dispose();
    }
    if (m.material) {
      const list = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of list) {
        if (mat && !mats.has(mat)) {
          mats.add(mat);
          mat.dispose();
        }
      }
    }
  });
}

export function buildLobbyThemeDecor(theme: CollabThemeId): ThemeDecorHandle {
  const group = new THREE.Group();
  const bulbs: BlinkingBulb[] = [];
  let particles: THREE.Points | null = null;
  let particleHeight = 10;
  let particleSpread = 12;
  let fallSpeed = 1.2;

  if (theme === 'navidad') {
    // Giant Christmas tree behind the lobby character
    const mainTree = buildChristmasTree(1.35, bulbs);
    mainTree.position.set(-4.1, 0, -4.4);
    group.add(mainTree);

    const sideTree = buildChristmasTree(0.92, bulbs);
    sideTree.position.set(4.5, 0, -4.0);
    group.add(sideTree);

    // Reindeer companions
    const deer1 = buildReindeer(0.95);
    deer1.position.set(2.9, 0, -1.8);
    deer1.rotation.y = -0.8;
    group.add(deer1);

    const deer2 = buildReindeer(0.8);
    deer2.position.set(-2.9, 0, -1.4);
    deer2.rotation.y = 0.7;
    group.add(deer2);

    // Snow cap patch on lobby floor
    const snowFloor = new THREE.Mesh(
      new THREE.CircleGeometry(6.8, 28),
      new THREE.MeshStandardMaterial({
        color: '#e2f1fb',
        roughness: 0.75,
        transparent: true,
        opacity: 0.52,
      })
    );
    snowFloor.rotation.x = -Math.PI / 2;
    snowFloor.position.y = 0.03;
    group.add(snowFloor);

    // Overhead twinkling lights garland
    group.add(buildLightGarland(5.6, 5.2, 18, bulbs));

    // Falling snow particles
    particleHeight = 9.5;
    particleSpread = 9.5;
    fallSpeed = 1.45;
    particles = buildFallingParticles(140, particleSpread, particleHeight, '#f8fafc', 0.14);
    group.add(particles);

    // Pet hint (Rudolf badge)
    const petTag = CHRISTMAS_PETS[0];
    if (petTag) {
      const petGlow = new THREE.Mesh(
        new THREE.RingGeometry(0.32, 0.42, 20),
        new THREE.MeshBasicMaterial({
          color: petTag.accent,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
        })
      );
      petGlow.rotation.x = -Math.PI / 2;
      petGlow.position.set(2.9, 0.05, -1.8);
      makeNoShadow(petGlow);
      group.add(petGlow);
    }
  } else if (theme === 'halloween') {
    const p1 = buildHalloweenPumpkin(1.25, bulbs);
    p1.position.set(-3.4, 0, -2.5);
    const p2 = buildHalloweenPumpkin(1.0, bulbs);
    p2.position.set(3.6, 0, -2.2);
    const p3 = buildHalloweenPumpkin(0.8, bulbs);
    p3.position.set(-2.2, 0, -4.1);
    group.add(p1, p2, p3);
    group.add(buildLightGarland(5.4, 4.9, 14, bulbs));
    particles = buildFallingParticles(90, 9, 8.5, '#c084fc', 0.14);
    fallSpeed = 0.9;
    group.add(particles);
  } else if (theme === 'verano') {
    const umbrellaMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.7 });
    const poleMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.8 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), poleMat);
    pole.position.set(4.0, 1.8, -3.2);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.95, 10), umbrellaMat);
    cap.position.set(4.0, 3.65, -3.2);
    group.add(pole, cap);
    group.add(buildLightGarland(5.4, 5.0, 12, bulbs));
    particles = buildFallingParticles(80, 9, 8.5, '#fde047', 0.12);
    fallSpeed = 0.65;
    group.add(particles);
  } else if (theme === 'cyberpunk') {
    const archMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 1.5,
    });
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.12, 8, 36, Math.PI), archMat);
    arch.position.set(0, 0.2, -3.8);
    makeNoShadow(arch);
    group.add(arch);
    bulbs.push({ mat: archMat, phase: 0, speed: 2.2, base: 1.4 });
    particles = buildFallingParticles(100, 9, 9, '#e879f9', 0.14);
    fallSpeed = 1.1;
    group.add(particles);
  }

  return {
    group,
    theme,
    update(timeSec, dt) {
      for (let i = 0; i < bulbs.length; i++) {
        const b = bulbs[i];
        b.mat.emissiveIntensity = b.base + Math.sin(timeSec * b.speed + b.phase) * 0.55;
      }
      if (particles) {
        const attr = particles.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] -= fallSpeed * dt;
          arr[i] += Math.sin(timeSec * 1.1 + i) * 0.12 * dt;
          if (arr[i + 1] < 0) {
            arr[i + 1] = particleHeight;
            arr[i] = (Math.random() - 0.5) * particleSpread * 2;
            arr[i + 2] = (Math.random() - 0.5) * particleSpread * 2;
          }
        }
        attr.needsUpdate = true;
      }
    },
    dispose() {
      disposeGroupResources(group);
    },
  };
}

export function buildMapThemeDecor(
  theme: CollabThemeId,
  pois: ReadonlyArray<{ x: number; z: number }>,
  getTerrainHeight: (x: number, z: number) => number
): ThemeDecorHandle {
  const group = new THREE.Group();
  const bulbs: BlinkingBulb[] = [];
  let particles: THREE.Points | null = null;
  let particleHeight = 28;
  let particleSpread = 190;
  let fallSpeed = 2.6;

  if (theme === 'navidad') {
    pois.slice(0, 6).forEach((poi, idx) => {
      const tx = poi.x + 8;
      const tz = poi.z + 8;
      const ty = getTerrainHeight(tx, tz);
      const tree = buildChristmasTree(idx === 0 ? 1.5 : 1.05, bulbs);
      tree.position.set(tx, ty, tz);
      group.add(tree);

      const snowPatch = new THREE.Mesh(
        new THREE.CircleGeometry(18, 18),
        new THREE.MeshStandardMaterial({
          color: '#e8f4fc',
          roughness: 0.78,
          transparent: true,
          opacity: 0.5,
        })
      );
      snowPatch.rotation.x = -Math.PI / 2;
      snowPatch.position.set(poi.x, getTerrainHeight(poi.x, poi.z) + 0.08, poi.z);
      group.add(snowPatch);
    });
    particles = buildFallingParticles(220, particleSpread, particleHeight, '#f8fafc', 0.42);
    group.add(particles);
  } else if (theme === 'halloween') {
    pois.slice(0, 6).forEach((poi) => {
      const px = poi.x + 7;
      const pz = poi.z - 6;
      const p = buildHalloweenPumpkin(2.2, bulbs);
      p.position.set(px, getTerrainHeight(px, pz), pz);
      group.add(p);
    });
    particles = buildFallingParticles(120, particleSpread, particleHeight, '#c084fc', 0.4);
    fallSpeed = 1.4;
    group.add(particles);
  } else if (theme === 'verano') {
    const capMat = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.7 });
    const poleMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 });
    pois.slice(0, 5).forEach((poi) => {
      const px = poi.x + 7;
      const pz = poi.z + 7;
      const py = getTerrainHeight(px, pz);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 6, 8), poleMat);
      pole.position.set(px, py + 3, pz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(4.5, 2, 10), capMat);
      cap.position.set(px, py + 6.2, pz);
      group.add(pole, cap);
    });
  } else if (theme === 'cyberpunk') {
    const neonMat = new THREE.MeshStandardMaterial({
      color: '#22d3ee',
      emissive: '#06b6d4',
      emissiveIntensity: 1.5,
    });
    pois.slice(0, 5).forEach((poi) => {
      const py = getTerrainHeight(poi.x, poi.z);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(12, 0.35, 8, 28, Math.PI), neonMat);
      ring.position.set(poi.x, py, poi.z);
      makeNoShadow(ring);
      group.add(ring);
      bulbs.push({ mat: neonMat, phase: Math.random() * 3, speed: 2.2, base: 1.4 });
    });
  }

  return {
    group,
    theme,
    update(timeSec, dt) {
      for (let i = 0; i < bulbs.length; i++) {
        const b = bulbs[i];
        b.mat.emissiveIntensity = b.base + Math.sin(timeSec * b.speed + b.phase) * 0.55;
      }
      if (particles) {
        const attr = particles.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = attr.array as Float32Array;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i + 1] -= fallSpeed * dt;
          if (arr[i + 1] < 0) {
            arr[i + 1] = particleHeight;
          }
        }
        attr.needsUpdate = true;
      }
    },
    dispose() {
      disposeGroupResources(group);
    },
  };
}
