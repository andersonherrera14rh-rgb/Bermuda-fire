import { useState } from 'react';
import { Check, ChevronLeft, Shield, Sparkles, X, Zap } from 'lucide-react';
import {
  ACTIVE_SKILL_IDS,
  PASSIVE_SKILL_IDS,
  SKILLS_CATALOG,
} from '../game/constants';
import { SkillId, SkillLoadout } from '../game/types';

interface SpecialSkillsModalProps {
  skillLoadout: SkillLoadout;
  onUpdateSkillLoadout: (next: SkillLoadout) => void;
  onClose: () => void;
}

type TargetSkillSlot = 0 | 1 | 2 | 3; // 0 = active, 1..3 = passives[0..2]

export function SpecialSkillsModal({
  skillLoadout,
  onUpdateSkillLoadout,
  onClose,
}: SpecialSkillsModalProps) {
  const [targetSlot, setTargetSlot] = useState<TargetSkillSlot>(0);

  const showingActives = targetSlot === 0;
  const passiveIndex = (targetSlot - 1) as 0 | 1 | 2;

  const handleEquipSkill = (skillId: SkillId) => {
    const def = SKILLS_CATALOG[skillId];
    if (def.type === 'active') {
      onUpdateSkillLoadout({
        active: skillId,
        passives: [...skillLoadout.passives] as [SkillId | null, SkillId | null, SkillId | null],
      });
      return;
    }

    const nextPassives: [SkillId | null, SkillId | null, SkillId | null] = [
      ...skillLoadout.passives,
    ] as [SkillId | null, SkillId | null, SkillId | null];
    const destIdx: 0 | 1 | 2 = targetSlot === 0 ? 0 : passiveIndex;

    // Avoid duplicate passives by swapping if already in another slot
    const existingIdx = nextPassives.indexOf(skillId);
    if (existingIdx !== -1 && existingIdx !== destIdx) {
      nextPassives[existingIdx] = nextPassives[destIdx];
    }
    nextPassives[destIdx] = skillId;

    onUpdateSkillLoadout({
      active: skillLoadout.active,
      passives: nextPassives,
    });
    if (targetSlot === 0) {
      setTargetSlot(1);
    }
  };

  const handleClearSlot = (slot: TargetSkillSlot) => {
    if (slot === 0) {
      onUpdateSkillLoadout({
        active: null,
        passives: [...skillLoadout.passives] as [SkillId | null, SkillId | null, SkillId | null],
      });
      return;
    }
    const idx = (slot - 1) as 0 | 1 | 2;
    const nextPassives: [SkillId | null, SkillId | null, SkillId | null] = [
      ...skillLoadout.passives,
    ] as [SkillId | null, SkillId | null, SkillId | null];
    nextPassives[idx] = null;
    onUpdateSkillLoadout({
      active: skillLoadout.active,
      passives: nextPassives,
    });
  };

  const activeDef = skillLoadout.active ? SKILLS_CATALOG[skillLoadout.active] : null;
  const visibleIds = showingActives ? ACTIVE_SKILL_IDS : PASSIVE_SKILL_IDS;

  return (
    <div className="absolute inset-0 z-40 pointer-events-auto bg-[#070a14]/96 flex flex-col overflow-hidden select-none">
      {/* Header */}
      <header className="flex items-center justify-between px-4 sm:px-6 pt-3 pb-2 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 rounded-sm bg-white/8 hover:bg-white/16 border border-white/15 text-xs font-display font-bold text-slate-100 flex items-center gap-1 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>
          <div>
            <h2 className="font-display font-black tracking-wider text-sm sm:text-base text-white uppercase leading-none">
              ESPECIAL · HABILIDADES
            </h2>
            <div className="text-[10px] font-mono-hud text-amber-300 mt-0.5">
              Equipa 4 habilidades · 1 Activa + 3 Pasivas
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-sm bg-white/8 hover:bg-white/16 border border-white/15 flex items-center justify-center text-slate-200 transition-colors"
          aria-label="Cerrar habilidades"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 space-y-3">
        <div className="max-w-5xl mx-auto space-y-3">
          {/* 4-Slot Equipped Bar: 1 Activa + 3 Pasivas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {/* Slot 1: ACTIVE */}
            <div
              onClick={() => setTargetSlot(0)}
              className={`p-2.5 rounded-sm border cursor-pointer transition-colors ${
                targetSlot === 0
                  ? 'bg-cyan-500/18 border-cyan-400 text-white'
                  : 'bg-[#0e1422] border-cyan-400/35 text-slate-200 hover:bg-white/8'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 text-[10px] font-mono-hud font-bold uppercase text-cyan-300">
                  <Zap className="w-3 h-3" />
                  1 · Activa
                </span>
                {activeDef && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleClearSlot(0);
                    }}
                    className="px-1.5 py-0.5 rounded-sm bg-red-500/25 hover:bg-red-500/40 text-red-200 text-[9px] font-bold"
                  >
                    Quitar
                  </button>
                )}
              </div>
              <div className="font-display font-bold text-xs sm:text-sm truncate mt-1">
                {activeDef ? activeDef.name : 'Ranura Activa Vacía'}
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                {activeDef ? `${activeDef.characterName} · ${activeDef.cooldownSec}s` : 'Toca para elegir'}
              </div>
            </div>

            {/* Slots 2-4: 3 PASSIVES */}
            {([0, 1, 2] as const).map((pIdx) => {
              const slotNum = (pIdx + 1) as TargetSkillSlot;
              const pid = skillLoadout.passives[pIdx];
              const pDef = pid ? SKILLS_CATALOG[pid] : null;
              const isSelected = targetSlot === slotNum;
              return (
                <div
                  key={pIdx}
                  onClick={() => setTargetSlot(slotNum)}
                  className={`p-2.5 rounded-sm border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-amber-500/18 border-amber-400 text-white'
                      : 'bg-[#0e1422] border-white/15 text-slate-200 hover:bg-white/8'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono-hud font-bold uppercase text-amber-300">
                      <Shield className="w-3 h-3" />
                      {pIdx + 2} · Pasiva {pIdx + 1}
                    </span>
                    {pDef && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClearSlot(slotNum);
                        }}
                        className="px-1.5 py-0.5 rounded-sm bg-red-500/25 hover:bg-red-500/40 text-red-200 text-[9px] font-bold"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                  <div className="font-display font-bold text-xs sm:text-sm truncate mt-1">
                    {pDef ? pDef.name : 'Ranura Pasiva Vacía'}
                  </div>
                  <div className="text-[10px] text-slate-400 truncate">
                    {pDef ? `${pDef.characterName} · Pasiva` : 'Toca para elegir'}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Filter Toggle: Activas (1) vs Pasivas (3) */}
          <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTargetSlot(0)}
                className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold flex items-center gap-1.5 transition-colors ${
                  showingActives
                    ? 'bg-cyan-400 text-slate-950'
                    : 'bg-white/8 text-slate-300 hover:bg-white/14'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Activas (Ranura 1)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (targetSlot === 0) setTargetSlot(1);
                }}
                className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold flex items-center gap-1.5 transition-colors ${
                  !showingActives
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-white/8 text-slate-300 hover:bg-white/14'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Pasivas (Ranuras 2, 3 y 4)</span>
              </button>
            </div>

            <div className="hidden sm:block text-[11px] font-mono-hud text-slate-300">
              Editando: <strong className="text-amber-300">{showingActives ? 'Activa' : `Pasiva ${passiveIndex + 1}`}</strong>
            </div>
          </div>

          {/* Skill Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {visibleIds.map((sid) => {
              const s = SKILLS_CATALOG[sid];
              const equippedAsActive = skillLoadout.active === sid;
              const passiveSlotIdx = skillLoadout.passives.indexOf(sid);
              const equippedAsPassive = passiveSlotIdx !== -1;
              const isEquippedHere = showingActives
                ? equippedAsActive
                : passiveSlotIdx === passiveIndex;

              return (
                <div
                  key={sid}
                  onClick={() => handleEquipSkill(sid)}
                  className={`p-3 rounded-sm border cursor-pointer transition-colors flex flex-col justify-between gap-2 ${
                    isEquippedHere
                      ? 'bg-emerald-500/16 border-emerald-400 text-white'
                      : equippedAsActive || equippedAsPassive
                        ? 'bg-amber-500/14 border-amber-400/60 text-white'
                        : 'bg-white/5 border-white/10 text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          style={{ backgroundColor: s.color }}
                          className="w-7 h-7 rounded-sm flex items-center justify-center text-[10px] font-black text-slate-950 shrink-0"
                        >
                          {s.characterName.slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-xs sm:text-sm truncate">
                            {s.name}
                          </div>
                          <div className="text-[10px] font-mono-hud text-slate-400">
                            {s.characterName} · {s.type === 'active' ? `Activa (${s.cooldownSec}s)` : 'Pasiva'}
                          </div>
                        </div>
                      </div>

                      {isEquippedHere ? (
                        <span className="px-2 py-0.5 rounded-sm bg-emerald-500 text-slate-950 text-[10px] font-bold inline-flex items-center gap-0.5 shrink-0">
                          <Check className="w-3 h-3" />
                          Equipada
                        </span>
                      ) : equippedAsPassive ? (
                        <span className="px-2 py-0.5 rounded-sm bg-amber-400/25 text-amber-200 text-[10px] font-bold shrink-0">
                          Pasiva {passiveSlotIdx + 1}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEquipSkill(sid);
                          }}
                          className="px-2 py-0.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold shrink-0"
                        >
                          Equipar
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-300 leading-snug mt-2">
                      {s.description}
                    </p>
                  </div>

                  {!showingActives && (
                    <div
                      className="flex items-center gap-1 pt-1 border-t border-white/8"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {([0, 1, 2] as const).map((idx) => {
                        const inThisSlot = skillLoadout.passives[idx] === sid;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              const nextPassives: [SkillId | null, SkillId | null, SkillId | null] = [
                                ...skillLoadout.passives,
                              ] as [SkillId | null, SkillId | null, SkillId | null];
                              const existing = nextPassives.indexOf(sid);
                              if (existing !== -1 && existing !== idx) {
                                nextPassives[existing] = nextPassives[idx];
                              }
                              nextPassives[idx] = inThisSlot ? null : sid;
                              onUpdateSkillLoadout({
                                active: skillLoadout.active,
                                passives: nextPassives,
                              });
                            }}
                            className={`flex-1 py-1 rounded-sm text-[10px] font-bold border transition-colors ${
                              inThisSlot
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-white/8 text-slate-300 border-white/12 hover:bg-white/15'
                            }`}
                          >
                            {inThisSlot ? `En Pasiva ${idx + 1}` : `+ P${idx + 1}`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
