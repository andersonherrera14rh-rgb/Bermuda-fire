import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crosshair,
  Footprints,
  Play,
  Shield,
  SkipForward,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { DEFAULT_KEYBINDS } from '../game/constants';
import { GameSettings, HudSnapshot } from '../game/types';
import { formatKeyCode } from './SettingsModal';

interface TutorialOverlayProps {
  hud: HudSnapshot;
  nickname: string;
  settings: GameSettings;
  onPauseInputs: () => void;
  onCompleteToLobby: () => void;
  onKeepPracticing: () => void;
  onSkip: () => void;
}

const TOTAL_STEPS = 4;
const MOVE_TARGET_METERS = 4.5;
const STEP_ADVANCE_DELAY_MS = 650;

export function TutorialOverlay({
  hud,
  nickname,
  settings,
  onPauseInputs,
  onCompleteToLobby,
  onKeepPracticing,
  onSkip,
}: TutorialOverlayProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [justDone, setJustDone] = useState(false);
  const [completed, setCompleted] = useState(false);

  const startPosRef = useRef<{ x: number; z: number } | null>(null);
  const maxGlooRef = useRef(0);
  const advanceTimerRef = useRef<number | null>(null);
  const onPauseInputsRef = useRef(onPauseInputs);
  onPauseInputsRef.current = onPauseInputs;

  const kb = settings.keybinds ?? DEFAULT_KEYBINDS;
  const glooKey = formatKeyCode(kb.gloo);
  const skillKey = formatKeyCode(kb.skill);
  const medkitKey = formatKeyCode(kb.medkit);
  const interactKey = formatKeyCode(kb.interact);

  if (hud.mode === 'training' && hud.phase === 'combat') {
    if (!startPosRef.current) {
      startPosRef.current = { x: hud.playerPos.x, z: hud.playerPos.z };
    }
    if (hud.glooWalls > maxGlooRef.current) {
      maxGlooRef.current = hud.glooWalls;
    }
  }

  const movedMeters = startPosRef.current
    ? Math.hypot(
        hud.playerPos.x - startPosRef.current.x,
        hud.playerPos.z - startPosRef.current.z
      )
    : 0;

  const glooPlaced = maxGlooRef.current > 0 && hud.glooWalls < maxGlooRef.current;
  const skillUsed = hud.skillActiveLeft > 0 || hud.skillCooldownLeft > 0;
  const targetEliminated = hud.kills >= 1;

  const currentObjectiveMet =
    stepIndex === 0
      ? movedMeters >= MOVE_TARGET_METERS
      : stepIndex === 1
        ? targetEliminated
        : stepIndex === 2
          ? glooPlaced
          : skillUsed;

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current !== null) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (completed || justDone || hud.mode !== 'training' || hud.phase !== 'combat') return;
    if (!currentObjectiveMet) return;

    setJustDone(true);
    soundEngine.unlock();
    soundEngine.playPickup();

    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
    }
    advanceTimerRef.current = window.setTimeout(() => {
      advanceTimerRef.current = null;
      setJustDone(false);
      if (stepIndex + 1 >= TOTAL_STEPS) {
        setCompleted(true);
      } else {
        setStepIndex((prev) => prev + 1);
      }
    }, STEP_ADVANCE_DELAY_MS);
  }, [completed, currentObjectiveMet, hud.mode, hud.phase, justDone, stepIndex]);

  useEffect(() => {
    if (!completed) return;
    onPauseInputsRef.current();
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore pointer lock exit failures
      }
    }
  }, [completed]);

  const handleSkipStep = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    soundEngine.unlock();
    soundEngine.playPickup();
    setJustDone(false);
    if (stepIndex + 1 >= TOTAL_STEPS) {
      setCompleted(true);
    } else {
      setStepIndex((prev) => prev + 1);
    }
  };

  const handleSkipAll = () => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    onPauseInputsRef.current();
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore pointer lock exit failures
      }
    }
    onSkip();
  };

  if (completed) {
    return (
      <div
        className="absolute inset-0 z-40 pointer-events-auto bg-[#060912]/82 flex items-center justify-center p-3 sm:p-5 select-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tutorial-complete-title"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="w-full max-w-md rounded-md bg-[#0c1324] border border-amber-400/45 p-5 sm:p-6 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 mx-auto rounded-sm bg-amber-500/20 border border-amber-400/60 flex items-center justify-center">
            <Trophy className="w-6 h-6 text-amber-300" />
          </div>

          <div className="space-y-1.5">
            <div className="text-xs font-display font-semibold text-emerald-300">
              4 de 4 objetivos superados
            </div>
            <h2
              id="tutorial-complete-title"
              className="font-display font-bold text-xl sm:text-2xl text-white"
            >
              ¡Tutorial completado, {nickname}!
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Ya dominas lo esencial: moverte, eliminar rivales, cubrirte con paredes gloo y usar tu habilidad.
            </p>
          </div>

          <div className="rounded-sm bg-[#090f1d] border border-white/10 px-3.5 py-2.5 text-left text-xs text-slate-300 space-y-1">
            <div>
              <span className="font-semibold text-amber-300">Consejo rápido:</span> usa{' '}
              <span className="font-mono-hud text-white">{medkitKey}</span> para curarte con botiquines.
            </div>
            <div>
              En Battle Royale, busca las tiendas doradas para comprar armas o revivir amigos caídos, y acércate con{' '}
              <span className="font-mono-hud text-white">{interactKey}</span> para rematar enemigos derribados.
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2 pt-1">
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onCompleteToLobby}
              className="flex-1 min-h-[44px] px-4 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200"
            >
              <Play className="w-4 h-4 fill-current shrink-0" />
              <span>Ir al lobby y jugar</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={onKeepPracticing}
              className="min-h-[44px] px-4 rounded-sm bg-[#162038] hover:bg-[#1e2c4a] border border-white/15 text-slate-200 font-display font-semibold text-xs sm:text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Seguir practicando
            </button>
          </div>
        </div>
      </div>
    );
  }

  const steps = [
    {
      title: 'Muévete por la arena',
      instruction: 'Usa WASD o el joystick izquierdo para desplazarte y tomar posición.',
      progress: `${Math.min(MOVE_TARGET_METERS, movedMeters).toFixed(1)} / ${MOVE_TARGET_METERS.toFixed(1)} m`,
      hint: null as string | null,
      icon: Footprints,
    },
    {
      title: 'Apunta y elimina un objetivo',
      instruction: 'Dispara a un objetivo de práctica con clic izquierdo o el botón de fuego.',
      progress: hud.finishTarget
        ? `Pulsa ${interactKey} para rematar`
        : hud.damageDealt > 0
          ? `Daño ${Math.round(hud.damageDealt)} · 0/1 baja`
          : '0 / 1 objetivo',
      hint: null as string | null,
      icon: Crosshair,
    },
    {
      title: 'Coloca una pared gloo',
      instruction: `Pulsa ${glooKey} o toca el botón de pared gloo para cubrirte al instante.`,
      progress: glooPlaced ? '1 / 1 colocada' : '0 / 1 colocada',
      hint: null as string | null,
      icon: Shield,
    },
    {
      title: 'Activa tu habilidad especial',
      instruction: `Pulsa ${skillKey} o toca el botón de habilidad para obtener ventaja en combate.`,
      progress: skillUsed ? '1 / 1 activada' : '0 / 1 activada',
      hint: `Tip: ${medkitKey} usa botiquín · En BR, las tiendas doradas reviven aliados.`,
      icon: Zap,
    },
  ];

  const active = steps[stepIndex] ?? steps[0];
  const StepIcon = active.icon;

  return (
    <div
      className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-[400px] pointer-events-none select-none"
      aria-live="polite"
    >
      <div
        className={`rounded-md border px-3 py-2 shadow-xl transition-colors ${
          justDone
            ? 'bg-[#0b231b]/95 border-emerald-400'
            : 'bg-[#0a1020]/94 border-amber-400/45'
        }`}
      >
        {/* Top row: label + progress + compact skip controls */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`w-6 h-6 rounded-sm border flex items-center justify-center shrink-0 ${
                justDone
                  ? 'bg-emerald-500 border-emerald-200 text-slate-950'
                  : 'bg-amber-500/20 border-amber-400/50 text-amber-300'
              }`}
            >
              {justDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : <StepIcon className="w-3.5 h-3.5" />}
            </span>
            <span className="text-[11px] font-display font-bold text-amber-300 tabular-nums whitespace-nowrap">
              Tutorial · {stepIndex + 1}/{TOTAL_STEPS}
            </span>
            <span
              className={`text-[11px] font-mono-hud tabular-nums truncate ${
                justDone ? 'text-emerald-300 font-semibold' : 'text-slate-300'
              }`}
            >
              {justDone ? '¡Hecho!' : active.progress}
            </span>
          </div>

          <div
            className="flex items-center gap-1 pointer-events-auto shrink-0"
            onPointerDown={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={handleSkipStep}
              title="Omitir este paso"
              className="min-h-[28px] px-2 rounded-sm bg-white/10 hover:bg-white/18 text-[10px] font-display font-semibold text-slate-200 flex items-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <SkipForward className="w-3 h-3 shrink-0" />
              <span className="hidden sm:inline">Omitir</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={handleSkipAll}
              title="Saltar tutorial e ir al lobby"
              className="min-h-[28px] px-2 rounded-sm bg-white/10 hover:bg-red-500/30 text-[10px] font-display font-semibold text-slate-200 flex items-center gap-1 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="w-3 h-3 shrink-0" />
              <span>Saltar</span>
            </button>
          </div>
        </div>

        {/* 4-segment progress bar */}
        <div className="mt-1.5 flex items-center gap-1" aria-hidden="true">
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
            const done = idx < stepIndex || (idx === stepIndex && justDone);
            const current = idx === stepIndex && !justDone;
            return (
              <div
                key={`tut_seg_${idx}`}
                className={`h-1 flex-1 rounded-xs transition-colors ${
                  done
                    ? 'bg-emerald-400'
                    : current
                      ? 'bg-amber-400'
                      : 'bg-white/15'
                }`}
              />
            );
          })}
        </div>

        {/* Objective copy */}
        <div className="mt-1.5 leading-snug">
          <div className="text-xs sm:text-sm font-display font-bold text-white">
            {active.title}
          </div>
          <p className="text-[11px] text-slate-200">
            {active.instruction}
          </p>
          {active.hint && (
            <p className="mt-0.5 text-[10px] text-amber-200/90">
              {active.hint}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
