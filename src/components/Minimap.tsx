import { useEffect, useRef } from 'react';
import { MAP_DEFS, MAP_HALF_SIZE } from '../game/constants';
import { HudSnapshot, MapId } from '../game/types';

interface MinimapProps {
  hud: HudSnapshot;
  isLandscapeLayout: boolean;
  mapId?: MapId;
}

export function Minimap({ hud, isLandscapeLayout, mapId = 'bermuda' }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapDef = MAP_DEFS[mapId] ?? MAP_DEFS.bermuda;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const half = size / 2;
    const scale = size / (MAP_HALF_SIZE * 2.15);

    // Ocean & island base per selected Free Fire map
    ctx.fillStyle = mapDef.waterHex;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = mapDef.groundHex;
    ctx.beginPath();
    ctx.arc(half, half, MAP_HALF_SIZE * scale, 0, Math.PI * 2);
    ctx.fill();

    // Roads
    const roadHalf = MAP_HALF_SIZE * 0.85;
    ctx.strokeStyle = mapDef.roadHex;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(half, half - roadHalf * scale);
    ctx.lineTo(half, half + roadHalf * scale);
    ctx.moveTo(half - roadHalf * scale, half);
    ctx.lineTo(half + roadHalf * scale, half);
    ctx.stroke();

    // POI labels
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.font = '600 8px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    for (const poi of mapDef.pois) {
      const px = half + poi.x * scale;
      const pz = half + poi.z * scale;
      ctx.fillText(poi.name.split(' ')[0], px, pz);
    }

    // Current Safe Zone (blue)
    if (hud.mode !== 'training') {
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(
        half + hud.zoneCenter.x * scale,
        half + hud.zoneCenter.z * scale,
        hud.zoneRadius * scale,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      // Next Safe Zone (white dashed)
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(
        half + hud.nextZoneCenter.x * scale,
        half + hud.nextZoneCenter.z * scale,
        hud.nextZoneRadius * scale,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Pass 1: BR vending machines (drawn below combat markers so allies/enemies stay on top)
    for (const actor of hud.minimapActors) {
      if (actor.type !== 'vending') continue;
      const ax = half + actor.x * scale;
      const az = half + actor.z * scale;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(ax - 3.6, az - 2.2, 7.2, 5.8);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(ax - 2.8, az - 1.4, 5.6, 4.2);
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(ax, az - 1.6, 1.5, Math.PI, 0);
      ctx.stroke();
    }

    // Pass 2: Actors (firing enemies, allies, airdrop)
    for (const actor of hud.minimapActors) {
      const ax = half + actor.x * scale;
      const az = half + actor.z * scale;
      if (actor.type === 'enemy_firing') {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(ax, az, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (actor.type === 'enemy_downed') {
        ctx.strokeStyle = '#fb7185';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(ax, az, 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(ax - 2.2, az - 2.2);
        ctx.lineTo(ax + 2.2, az + 2.2);
        ctx.moveTo(ax + 2.2, az - 2.2);
        ctx.lineTo(ax - 2.2, az + 2.2);
        ctx.stroke();
      } else if (actor.type === 'ally') {
        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(ax, az, 3, 0, Math.PI * 2);
        ctx.fill();
      } else if (actor.type === 'airdrop') {
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(ax - 3, az - 3, 6, 6);
      }
    }

    // BR Drop Plane flight path & live plane icon (Battle Royale only)
    const brDrop = hud.mode === 'br_bermuda' ? hud.brDrop : undefined;
    if (brDrop?.flightStart && brDrop?.flightEnd) {
      const sx = half + brDrop.flightStart.x * scale;
      const sz = half + brDrop.flightStart.z * scale;
      const ex = half + brDrop.flightEnd.x * scale;
      const ez = half + brDrop.flightEnd.z * scale;
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, sz);
      ctx.lineTo(ex, ez);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small direction chevron at flight destination
      const ang = Math.atan2(ez - sz, ex - sx);
      ctx.translate(ex, ez);
      ctx.rotate(ang);
      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.moveTo(3, 0);
      ctx.lineTo(-4, -3.2);
      ctx.lineTo(-2.4, 0);
      ctx.lineTo(-4, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    if (brDrop?.planePos) {
      const plX = half + brDrop.planePos.x * scale;
      const plZ = half + brDrop.planePos.z * scale;
      ctx.save();
      ctx.translate(plX, plZ);
      ctx.rotate(brDrop.planePos.headingRad);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(1.4, -1.6);
      ctx.lineTo(6.2, 0.6);
      ctx.lineTo(6.2, 2.2);
      ctx.lineTo(1.3, 1.2);
      ctx.lineTo(1.1, 4.4);
      ctx.lineTo(2.8, 5.6);
      ctx.lineTo(2.8, 6.4);
      ctx.lineTo(0, 5.5);
      ctx.lineTo(-2.8, 6.4);
      ctx.lineTo(-2.8, 5.6);
      ctx.lineTo(-1.1, 4.4);
      ctx.lineTo(-1.3, 1.2);
      ctx.lineTo(-6.2, 2.2);
      ctx.lineTo(-6.2, 0.6);
      ctx.lineTo(-1.4, -1.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-1.1, -1.2, 2.2, 2.1);
      ctx.restore();
    }

    // Player Arrow (hidden while riding inside the plane so the plane icon stays clear)
    if (hud.phase !== 'plane' || !brDrop) {
      const px = half + hud.playerPos.x * scale;
      const pz = half + hud.playerPos.z * scale;
      ctx.save();
      ctx.translate(px, pz);
      ctx.rotate(-hud.playerPos.yaw);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(4.2, 4.5);
      ctx.lineTo(0, 2);
      ctx.lineTo(-4.2, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
      }, [hud, mapDef]);

  const footerBrDrop = hud.mode === 'br_bermuda' && hud.phase === 'plane' ? hud.brDrop : undefined;

  return (
    <div className="relative rounded-lg overflow-hidden border border-white/20 bg-[#0B0F17]/90 shadow-lg">
      <canvas
        ref={canvasRef}
        width={128}
        height={128}
        className={`${isLandscapeLayout ? 'w-[120px] h-[120px]' : 'w-[86px] h-[86px]'} block`}
      />
      <div className="px-2 py-0.5 bg-[#0B0F17]/95 border-t border-white/10 flex items-center justify-between text-[10px] font-mono-hud text-slate-300">
        <span>{mapDef.name.toUpperCase()}</span>
        <span
          className={
            footerBrDrop
              ? 'text-amber-300 font-bold'
              : hud.outsideZone
                ? 'text-red-400 font-bold'
                : 'text-sky-400'
          }
        >
          {hud.mode === 'training'
            ? 'LIBRE'
            : footerBrDrop
              ? footerBrDrop.stage === 'waiting'
                ? `ESPERA ${footerBrDrop.waitSecLeft}s`
                : 'AVIÓN'
              : `Z${hud.zonePhase} · ${hud.zoneTimerSec}s`}
        </span>
      </div>
    </div>
  );
}
