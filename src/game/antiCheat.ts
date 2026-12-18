import * as THREE from 'three';
import type { ColliderBox } from './models';
import type { AntiCheatAlert, AntiCheatCategory } from './types';

export interface AntiCheatViolation {
  category: AntiCheatCategory;
  label: string;
  detail: string;
  time: number;
}

const CATEGORY_LABELS: Record<AntiCheatCategory, string> = {
  speed_hack: 'Speed Hack / Velocidad Alterada',
  wallhack: 'Wallhack / Atravesar o Disparar por Paredes',
  aimbot: 'Aimbot / Auto-Apuntado Ilegal',
  rapid_fire: 'Rapid Fire / Cadencia Alterada',
  fly_hack: 'Fly Hack / Levitación o Teletransporte',
  tamper: 'Alteración de Datos o Recursos',
};

const CATEGORY_SEVERITY: Record<AntiCheatCategory, number> = {
  speed_hack: 1.5,
  rapid_fire: 1.5,
  wallhack: 2,
  aimbot: 2,
  fly_hack: 2,
  tamper: 2,
};

export function getAntiCheatLabel(category: AntiCheatCategory): string {
  return CATEGORY_LABELS[category];
}

/**
 * 2D segment vs expanded AABB intersection in the XZ plane to prevent
 * wallhack / no-clip / high-speed tunneling through buildings and gloo walls.
 */
export function segmentIntersectsCollider2D(
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  c: ColliderBox,
  radius: number
): boolean {
  const minX = c.minX - radius * 0.65;
  const maxX = c.maxX + radius * 0.65;
  const minZ = c.minZ - radius * 0.65;
  const maxZ = c.maxZ + radius * 0.65;

  const dx = x2 - x1;
  const dz = z2 - z1;

  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    const invD = 1 / dx;
    let t1 = (minX - x1) * invD;
    let t2 = (maxX - x1) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (z1 < minZ || z1 > maxZ) return false;
  } else {
    const invD = 1 / dz;
    let t1 = (minZ - z1) * invD;
    let t2 = (maxZ - z1) * invD;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMin <= tMax;
}

export function isPointInsideCollider2D(
  x: number,
  z: number,
  y: number,
  c: ColliderBox,
  margin = 0.16
): boolean {
  if (y > c.maxY - 0.18) return false;
  return (
    x > c.minX + margin &&
    x < c.maxX - margin &&
    z > c.minZ + margin &&
    z < c.maxZ - margin
  );
}

export class AntiCheatGuard {
  private strikes = 0;
  private severityScore = 0;
  private blocked = false;
  private blockReason: string | null = null;
  private violations: AntiCheatViolation[] = [];
  private lastAlert: AntiCheatAlert | null = null;

  // Time-dilation (speed engine) tracking
  private lastWallMs = 0;
  private lastPerfMs = 0;
  private timeDilationSamples = 0;

  // Position tracking for speed/teleport/wallhack checks
  private hasValidPos = false;
  private lastValidX = 0;
  private lastValidY = 0;
  private lastValidZ = 0;
  private airborneSuspiciousSec = 0;

  // Aimbot / snap tracking
  private lastSnapAt = 0;
  private lastSnapMagnitude = 0;
  private consecutiveHeadshots = 0;
  private lastHeadshotAt = 0;
  private aimbotLockSuspendedUntil = 0;

  // Rapid-fire tracking (using monotonic wall clock alongside performance.now)
  private lastFireWallMs = 0;
  private rapidFireStrikes = 0;

  // Cooldown per violation category to avoid spamming multiple strikes for one event
  private lastStrikeByCategory: Partial<Record<AntiCheatCategory, number>> = {};

  public resetMatch() {
    this.strikes = 0;
    this.severityScore = 0;
    this.blocked = false;
    this.blockReason = null;
    this.violations = [];
    this.lastAlert = null;
    this.lastWallMs = Date.now();
    this.lastPerfMs = performance.now();
    this.timeDilationSamples = 0;
    this.hasValidPos = false;
    this.airborneSuspiciousSec = 0;
    this.lastSnapAt = 0;
    this.lastSnapMagnitude = 0;
    this.consecutiveHeadshots = 0;
    this.lastHeadshotAt = 0;
    this.aimbotLockSuspendedUntil = 0;
    this.lastFireWallMs = 0;
    this.rapidFireStrikes = 0;
    this.lastStrikeByCategory = {};
  }

  public resetRoundPosition(x: number, y: number, z: number) {
    this.hasValidPos = true;
    this.lastValidX = x;
    this.lastValidY = y;
    this.lastValidZ = z;
    this.airborneSuspiciousSec = 0;
    this.lastWallMs = Date.now();
    this.lastPerfMs = performance.now();
  }

  public isBlocked(): boolean {
    return this.blocked;
  }

  public getBlockReason(): string | null {
    return this.blockReason;
  }

  public getViolations(): AntiCheatViolation[] {
    return [...this.violations];
  }

  public getStrikes(): number {
    return this.strikes;
  }

  public isAimAssistSuspended(nowPerf: number): boolean {
    return nowPerf < this.aimbotLockSuspendedUntil;
  }

  public getActiveAlert(nowPerf: number): AntiCheatAlert | null {
    if (!this.lastAlert) return null;
    if (nowPerf - this.lastAlert.time > 3400) return null;
    return this.lastAlert;
  }

  public registerViolation(category: AntiCheatCategory, detail: string, nowPerf = performance.now()): boolean {
    const prevTime = this.lastStrikeByCategory[category] ?? 0;
    // Debounce same violation type within 450ms so 1 bad frame doesn't instant-ban unfairly
    if (nowPerf - prevTime < 450) {
      return this.blocked;
    }

    this.lastStrikeByCategory[category] = nowPerf;
    this.strikes += 1;
    this.severityScore += CATEGORY_SEVERITY[category];
    const label = getAntiCheatLabel(category);
    this.violations.push({
      category,
      label,
      detail,
      time: Date.now(),
    });
    if (this.violations.length > 25) {
      this.violations.shift();
    }

    if (this.severityScore >= 5 || this.strikes >= 4) {
      this.blocked = true;
      this.blockReason = label;
    }

    this.lastAlert = {
      category,
      label,
      strikes: this.strikes,
      blocked: this.blocked,
      time: nowPerf,
    };

    return this.blocked;
  }

  /**
   * Checks for browser clock / speed-engine tampering (e.g. Cheat Engine Speedhack)
   */
  public checkTimeDilation(nowPerf: number, dt: number): number {
    const nowWall = Date.now();
    if (this.lastWallMs > 0 && this.lastPerfMs > 0) {
      const wallDt = Math.max(1, nowWall - this.lastWallMs);
      const perfDt = Math.max(0, nowPerf - this.lastPerfMs);
      if (wallDt >= 12 && perfDt > wallDt * 2.35 + 22) {
        this.timeDilationSamples += 1;
        if (this.timeDilationSamples >= 4) {
          this.registerViolation('speed_hack', 'Reloj acelerado (Speed Engine)', nowPerf);
          this.timeDilationSamples = 0;
        }
        this.lastWallMs = nowWall;
        this.lastPerfMs = nowPerf;
        return Math.min(dt, wallDt / 1000);
      } else {
        this.timeDilationSamples = Math.max(0, this.timeDilationSamples - 1);
      }
    }
    this.lastWallMs = nowWall;
    this.lastPerfMs = nowPerf;
    return dt;
  }

  /**
   * Validates combat movement against speed hacks, teleports, fly hacks, and wallhack/no-clip.
   * Returns sanitized safe coordinates.
   */
  public validateCombatMovement(params: {
    x: number;
    y: number;
    z: number;
    groundY: number;
    pvy: number;
    onGround: boolean;
    maxAllowedSpeed: number;
    dt: number;
    colliders: ColliderBox[];
    gloos: { collider: ColliderBox }[];
    nowPerf: number;
  }): { x: number; y: number; z: number; violationTriggered: boolean } {
    const {
      x,
      y,
      z,
      groundY,
      pvy,
      onGround,
      maxAllowedSpeed,
      dt,
      colliders,
      gloos,
      nowPerf,
    } = params;

    if (!this.hasValidPos) {
      this.resetRoundPosition(x, y, z);
      return { x, y, z, violationTriggered: false };
    }

    let safeX = x;
    let safeY = y;
    let safeZ = z;
    let violationTriggered = false;

    const dx = safeX - this.lastValidX;
    const dz = safeZ - this.lastValidZ;
    const horizDist = Math.hypot(dx, dz);
    const maxStep = maxAllowedSpeed * Math.max(dt, 0.016) * 1.48 + 0.72;

    // 1. Speed hack / Teleport check
    if (horizDist > maxStep) {
      safeX = this.lastValidX;
      safeZ = this.lastValidZ;
      this.registerViolation(
        'speed_hack',
        `Desplazamiento anómalo (${horizDist.toFixed(1)}m > ${maxStep.toFixed(1)}m)`,
        nowPerf
      );
      violationTriggered = true;
    }

    // 2. Fly hack / Levitation check
    const heightAboveGround = safeY - groundY;
    const dy = safeY - this.lastValidY;
    if (dy > 1.85 && pvy <= 0.1) {
      safeY = Math.max(groundY, this.lastValidY);
      this.registerViolation('fly_hack', 'Elevación vertical sin salto válido', nowPerf);
      violationTriggered = true;
    } else if (!onGround && heightAboveGround > 3.9 && pvy >= -0.2) {
      this.airborneSuspiciousSec += dt;
      if (this.airborneSuspiciousSec > 1.35) {
        safeY = groundY;
        this.registerViolation('fly_hack', 'Levitación sostenida detectada', nowPerf);
        this.airborneSuspiciousSec = 0;
        violationTriggered = true;
      }
    } else {
      this.airborneSuspiciousSec = 0;
    }

    // 3. Wallhack / No-Clip / Tunneling check against map buildings and gloo walls
    if (safeX !== this.lastValidX || safeZ !== this.lastValidZ) {
      let clipped = false;
      for (const c of colliders) {
        if (safeY <= c.maxY - 0.18) {
          if (
            isPointInsideCollider2D(safeX, safeZ, safeY, c) ||
            segmentIntersectsCollider2D(this.lastValidX, this.lastValidZ, safeX, safeZ, c, 0.42)
          ) {
            clipped = true;
            break;
          }
        }
      }
      if (!clipped) {
        for (const g of gloos) {
          const c = g.collider;
          if (safeY <= c.maxY - 0.18) {
            if (
              isPointInsideCollider2D(safeX, safeZ, safeY, c) ||
              segmentIntersectsCollider2D(this.lastValidX, this.lastValidZ, safeX, safeZ, c, 0.42)
            ) {
              clipped = true;
              break;
            }
          }
        }
      }

      if (clipped) {
        safeX = this.lastValidX;
        safeZ = this.lastValidZ;
        this.registerViolation('wallhack', 'Intento de atravesar muro o pared gloo', nowPerf);
        violationTriggered = true;
      }
    }

    this.lastValidX = safeX;
    this.lastValidY = safeY;
    this.lastValidZ = safeZ;

    return { x: safeX, y: safeY, z: safeZ, violationTriggered };
  }

  public recordCameraDelta(deltaYaw: number, deltaPitch: number, nowPerf: number) {
    const angularMag = Math.hypot(deltaYaw, deltaPitch);
    // Inhuman single-event snap > ~44 degrees (0.77 rad)
    if (angularMag > 0.77) {
      this.lastSnapAt = nowPerf;
      this.lastSnapMagnitude = angularMag;
    }
  }

  /**
   * Validates firing cadence against rapid-fire hacks.
   */
  public validateFireRate(expectedFireRateMs: number, nowPerf: number): boolean {
    const nowWall = Date.now();
    if (this.lastFireWallMs > 0) {
      const elapsedWall = nowWall - this.lastFireWallMs;
      if (elapsedWall < expectedFireRateMs * 0.78) {
        this.rapidFireStrikes += 1;
        if (this.rapidFireStrikes >= 3) {
          this.registerViolation('rapid_fire', 'Cadencia de disparo manipulada', nowPerf);
          this.rapidFireStrikes = 0;
        }
        return false;
      }
    }
    this.rapidFireStrikes = Math.max(0, this.rapidFireStrikes - 1);
    this.lastFireWallMs = nowWall;
    return true;
  }

  /**
   * Validates shot line-of-sight and aim angle to block wallhack shots, silent aim, and aimbot locks.
   */
  public validateHit(params: {
    cameraPos: THREE.Vector3;
    muzzlePos: THREE.Vector3;
    rawAimDir: THREE.Vector3;
    hitPoint: THREE.Vector3;
    wallMeshes: THREE.Object3D[];
    glooMeshes: THREE.Object3D[];
    isHeadshot: boolean;
    maxSpreadRad: number;
    nowPerf: number;
  }): boolean {
    const {
      cameraPos,
      muzzlePos,
      rawAimDir,
      hitPoint,
      wallMeshes,
      glooMeshes,
      isHeadshot,
      maxSpreadRad,
      nowPerf,
    } = params;

    // 1. Silent-Aim / Cone Verification: hit target must lie within plausible crosshair + aim-assist + spread cone
    const toTarget = new THREE.Vector3().subVectors(hitPoint, cameraPos);
    const targetDist = toTarget.length();
    if (targetDist > 0.5) {
      toTarget.divideScalar(targetDist);
      const dot = THREE.MathUtils.clamp(rawAimDir.dot(toTarget), -1, 1);
      const angleRad = Math.acos(dot);
      // Max legitimate cone: ~9 deg aim-assist + weapon spread + small 4 deg margin
      const maxAllowedAngle = 0.24 + maxSpreadRad;
      if (angleRad > maxAllowedAngle) {
        this.registerViolation(
          'aimbot',
          `Silent Aim fuera de ángulo (${THREE.MathUtils.radToDeg(angleRad).toFixed(0)}°)`,
          nowPerf
        );
        return false;
      }
    }

    // 2. Wallhack Shoot-Through-Walls check from BOTH muzzle and camera
    const muzzleToHit = new THREE.Vector3().subVectors(hitPoint, muzzlePos);
    const muzzleDist = muzzleToHit.length();
    if (muzzleDist > 1.0) {
      muzzleToHit.divideScalar(muzzleDist);
      const checkRay = new THREE.Raycaster(muzzlePos, muzzleToHit, 0.2, muzzleDist - 0.35);
      const wallObstructions = checkRay.intersectObjects(wallMeshes, true);
      const glooObstructions = checkRay.intersectObjects(glooMeshes, true);
      if (wallObstructions.length > 0 || glooObstructions.length > 0) {
        this.registerViolation('wallhack', 'Disparo bloqueado a través de cobertura', nowPerf);
        return false;
      }
    }

    // 3. Inhuman Aimbot Snap-to-Head check
    if (isHeadshot) {
      const snappedRecently = nowPerf - this.lastSnapAt < 75 && this.lastSnapMagnitude > 0.82;
      if (snappedRecently) {
        this.aimbotLockSuspendedUntil = nowPerf + 4500;
        this.registerViolation('aimbot', 'Auto-apuntado instantáneo a la cabeza', nowPerf);
        return false;
      }

      if (nowPerf - this.lastHeadshotAt < 3800) {
        this.consecutiveHeadshots += 1;
      } else {
        this.consecutiveHeadshots = 1;
      }
      this.lastHeadshotAt = nowPerf;

      // 7 consecutive headshots in rapid succession within <3.8s intervals -> trigger aimbot protection
      if (this.consecutiveHeadshots >= 7 && nowPerf - this.lastSnapAt < 250) {
        this.aimbotLockSuspendedUntil = nowPerf + 5000;
        this.consecutiveHeadshots = 0;
        this.registerViolation('aimbot', 'Bloqueo continuo de auto-headshot', nowPerf);
        return false;
      }
    }

    return true;
  }
}
