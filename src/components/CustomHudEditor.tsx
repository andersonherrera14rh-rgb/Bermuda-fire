import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crosshair,
  HeartPulse,
  Move,
  RotateCcw,
  RotateCw,
  Shield,
  Sparkles,
  Zap,
} from 'lucide-react';
import { DEFAULT_HUD_LAYOUT } from '../game/constants';
import { GameSettings, HudControlConfig, HudControlId } from '../game/types';

interface CustomHudEditorProps {
  settings: GameSettings;
  rotated90: boolean;
  onSave: (next: GameSettings) => void;
  onCancel: () => void;
}

const CONTROL_LABELS: Record<HudControlId, string> = {
  joystick: 'Joystick',
  fire: 'Disparar',
  ads: 'Apuntar / Mira',
  jump: 'Saltar',
  crouch: 'Agacharse',
  reload: 'Recargar',
  gloo: 'Pared Gloo',
  medkit: 'Botiquín',
  skill: 'Habilidad',
  weapons: 'Armas y Vida',
};

const CONTROL_IDS: HudControlId[] = [
  'joystick',
  'weapons',
  'fire',
  'ads',
  'jump',
  'gloo',
  'medkit',
  'crouch',
  'reload',
  'skill',
];

export function CustomHudEditor({
  settings,
  rotated90,
  onSave,
  onCancel,
}: CustomHudEditorProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<Record<HudControlId, HudControlConfig>>(() => ({
    ...DEFAULT_HUD_LAYOUT,
    ...(settings.hudLayout || {}),
  }));
  const [opacity, setOpacity] = useState<number>(settings.hudOpacity ?? 0.92);
  const [selected, setSelected] = useState<HudControlId>('fire');

  const dragRef = useRef<{
    id: HudControlId | null;
    pointerId: number | null;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    id: null,
    pointerId: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  const latestRef = useRef({ rotated90 });
  latestRef.current = { rotated90 };

  const toStagePoint = useCallback((clientX: number, clientY: number) => {
    if (latestRef.current.rotated90) {
      return {
        x: clientY,
        y: window.innerWidth - clientX,
        w: window.innerHeight,
        h: window.innerWidth,
      };
    }
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) {
      return {
        x: clientX - rect.left,
        y: clientY - rect.top,
        w: rect.width,
        h: rect.height,
      };
    }
    return { x: clientX, y: clientY, w: window.innerWidth, h: window.innerHeight };
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const dr = dragRef.current;
      if (!dr.id || dr.pointerId !== e.pointerId) return;
      const pt = toStagePoint(e.clientX, e.clientY);
      const dxPct = ((pt.x - dr.startX) / Math.max(1, pt.w)) * 100;
      const dyPct = ((pt.y - dr.startY) / Math.max(1, pt.h)) * 100;
      const nx = Math.max(5, Math.min(95, Math.round((dr.origX + dxPct) * 10) / 10));
      const ny = Math.max(14, Math.min(94, Math.round((dr.origY + dyPct) * 10) / 10));
      const targetId = dr.id;
      setLayout((prev) => ({
        ...prev,
        [targetId]: { ...prev[targetId], x: nx, y: ny },
      }));
    };

    const onEnd = (e: PointerEvent) => {
      if (dragRef.current.pointerId === e.pointerId) {
        dragRef.current.id = null;
        dragRef.current.pointerId = null;
      }
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [toStagePoint]);

  const startDrag = (id: HudControlId, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    setSelected(id);
    const pt = toStagePoint(e.clientX, e.clientY);
    dragRef.current = {
      id,
      pointerId: e.pointerId,
      startX: pt.x,
      startY: pt.y,
      origX: layout[id].x,
      origY: layout[id].y,
    };
  };

  const selectedCfg = layout[selected];

  const renderControlPreview = (id: HudControlId) => {
    switch (id) {
      case 'joystick':
        return (
          <div className="w-24 h-24 rounded-full border-2 border-white/45 bg-black/40 flex items-center justify-center">
            <div className="w-10 h-10 rounded-full bg-white/30 border border-white/60" />
          </div>
        );
      case 'weapons':
        return (
          <div className="w-[260px] px-2.5 py-2 rounded-xl bg-[#0B0F17]/90 border border-white/25 text-center space-y-1">
            <div className="grid grid-cols-3 gap-1">
              <div className="px-1.5 py-1 rounded bg-amber-500/30 border border-amber-400 text-[10px] font-bold text-white">
                M4A1
              </div>
              <div className="px-1.5 py-1 rounded bg-white/10 text-[10px] font-bold text-slate-300">
                MP40
              </div>
              <div className="px-1.5 py-1 rounded bg-white/10 text-[10px] font-bold text-slate-300">
                Sartén
              </div>
            </div>
            <div className="h-2 rounded-full bg-slate-200/80" />
          </div>
        );
      case 'fire':
        return (
          <div className="w-[78px] h-[78px] rounded-full bg-amber-500/90 border-4 border-amber-200 text-slate-950 flex flex-col items-center justify-center shadow-xl">
            <Zap className="w-6 h-6 fill-slate-950" />
            <span className="text-[9px] font-display font-bold">FUEGO</span>
          </div>
        );
      case 'ads':
        return (
          <div className="w-[50px] h-[50px] rounded-full bg-[#0B0F17]/90 border border-white/35 text-white flex items-center justify-center">
            <Crosshair className="w-5 h-5" />
          </div>
        );
      case 'jump':
        return (
          <div className="w-[50px] h-[50px] rounded-full bg-[#0B0F17]/90 border border-white/35 text-white text-[11px] font-bold flex items-center justify-center">
            SALT
          </div>
        );
      case 'crouch':
        return (
          <div className="w-[46px] h-[46px] rounded-full bg-[#0B0F17]/90 border border-white/35 text-white text-xs font-bold flex items-center justify-center">
            AG
          </div>
        );
      case 'reload':
        return (
          <div className="w-[46px] h-[46px] rounded-full bg-[#0B0F17]/90 border border-white/35 text-white flex items-center justify-center">
            <RotateCw className="w-5 h-5" />
          </div>
        );
      case 'medkit':
        return (
          <div className="w-[48px] h-[48px] rounded-full bg-[#0B0F17]/90 border border-emerald-400/70 text-emerald-300 flex flex-col items-center justify-center">
            <HeartPulse className="w-4 h-4" />
            <span className="text-[9px] font-bold">2</span>
          </div>
        );
      case 'gloo':
        return (
          <div className="w-[56px] h-[56px] rounded-full bg-sky-500/30 border-2 border-sky-400 text-sky-200 flex flex-col items-center justify-center">
            <Shield className="w-5 h-5" />
            <span className="text-[8px] font-bold">GLOO</span>
          </div>
        );
      case 'skill':
        return (
          <div className="w-[48px] h-[48px] rounded-full bg-[#0B0F17]/90 border border-cyan-400/70 text-cyan-300 flex flex-col items-center justify-center">
            <Sparkles className="w-4 h-4" />
            <span className="text-[8px] font-bold">HAB</span>
          </div>
        );
    }
  };

  return (
    <div
      ref={stageRef}
      className="absolute inset-0 z-50 bg-[#080D18]/94 select-none touch-none overflow-hidden"
    >
      {/* Subtle Reference Grid */}
      <div
        className="absolute inset-0 opacity-20 pointer-events-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(148,163,184,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.22) 1px, transparent 1px)',
          backgroundSize: '48px 48px',
        }}
      />

      {/* Ghost Minimap & Top-Right Reference */}
      <div className="absolute top-3 left-3 w-[108px] h-[108px] rounded-lg border border-white/15 bg-black/40 flex items-center justify-center text-[10px] font-mono-hud text-slate-400 pointer-events-none">
        Minimapa
      </div>
      <div className="absolute top-3 right-3 px-3 py-1.5 rounded-lg border border-white/15 bg-black/40 text-[10px] font-mono-hud text-slate-400 pointer-events-none">
        VIVOS / BAJAS
      </div>

      {/* Top Editor Control Dock */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-2.5 px-3.5 py-2 rounded-xl bg-[#111827] border border-amber-400/45 shadow-2xl max-w-[92%]"
      >
        <div className="flex items-center gap-1.5 text-xs font-display font-bold text-amber-400">
          <Move className="w-4 h-4" />
          <span>{CONTROL_LABELS[selected]}</span>
        </div>

        <label className="flex items-center gap-1.5 text-[11px] text-slate-200">
          <span>Tamaño</span>
          <input
            type="range"
            min={0.65}
            max={1.5}
            step={0.05}
            value={selectedCfg.scale}
            onChange={(e) => {
              const scale = Number(e.target.value);
              setLayout((prev) => ({
                ...prev,
                [selected]: { ...prev[selected], scale },
              }));
            }}
            className="w-20 accent-amber-500 cursor-pointer"
          />
          <span className="font-mono-hud text-amber-300 w-8">
            {Math.round(selectedCfg.scale * 100)}%
          </span>
        </label>

        <label className="flex items-center gap-1.5 text-[11px] text-slate-200">
          <span>Opacidad</span>
          <input
            type="range"
            min={0.35}
            max={1}
            step={0.05}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            className="w-20 accent-sky-400 cursor-pointer"
          />
          <span className="font-mono-hud text-sky-300 w-8">
            {Math.round(opacity * 100)}%
          </span>
        </label>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setLayout({ ...DEFAULT_HUD_LAYOUT });
              setOpacity(0.92);
            }}
            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-slate-200 flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reiniciar</span>
          </button>
          <button
            onClick={onCancel}
            className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs font-semibold text-white"
          >
            Cancelar
          </button>
          <button
            onClick={() =>
              onSave({
                ...settings,
                hudOpacity: opacity,
                hudLayout: layout,
              })
            }
            className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-bold text-slate-950"
          >
            Guardar
          </button>
        </div>
      </div>

      {/* Center Instruction */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none text-center px-4">
        <div className="text-xs font-mono-hud uppercase tracking-widest text-slate-400">
          Arrastra cualquier botón para moverlo
        </div>
      </div>

      {/* Draggable HUD Controls */}
      {CONTROL_IDS.map((id) => {
        const cfg = layout[id];
        const isSel = selected === id;
        return (
          <div
            key={id}
            onPointerDown={(e) => startDrag(id, e)}
            style={{
              left: `${cfg.x}%`,
              top: `${cfg.y}%`,
              opacity,
              transform: `translate(-50%, -50%) scale(${cfg.scale})`,
            }}
            className={`absolute cursor-grab active:cursor-grabbing rounded-xl p-1 transition-shadow ${
              isSel ? 'ring-2 ring-amber-400 bg-amber-500/10 z-20' : 'z-10'
            }`}
          >
            {renderControlPreview(id)}
          </div>
        );
      })}
    </div>
  );
}
