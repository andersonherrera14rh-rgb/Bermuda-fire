import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  Crosshair,
  Diamond,
  Flame,
  Layers,
  Skull,
  Sparkles,
  X,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import {
  EQUIPPABLE_WEAPONS,
  EVO_UPGRADE_TOKEN_COSTS,
  getCompatibleScopes,
  getDefaultScopeForWeapon,
  SCOPES,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/constants';
import {
  EVO_WEAPON_META,
  EvoSkinId,
  getEvoLevelForSkin,
  isEvoSkinId,
} from '../game/evoWeapons';
import { EmoteId, PlayerProfile, WeaponCategory, WeaponId, WeaponSkinDef } from '../game/types';
import { EvoHoloSightOverlay, EvoKillBanner } from './EvoHoloSightOverlay';
import { SniperScopeOverlay } from './SniperScopeOverlay';

export type ArmoryView = 'hub' | 'arsenal' | 'evo';

interface WeaponsModalProps {
  profile: PlayerProfile;
  initialView?: ArmoryView;
  initialEvoSkinId?: string;
  rotated90?: boolean;
  onClose: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onEquipSlotWeapon: (slot: 0 | 1, id: WeaponId) => void;
  onUnequipSlotWeapon: (slot: 0 | 1) => void;
  onToggleDropLoadout: () => void;
  onToggleEquipWeaponSkin: (skin: WeaponSkinDef) => void;
  onBuyWeaponSkin: (skin: WeaponSkinDef) => void;
  onEvoShowcaseChange?: (skinId: string | null, level: number) => void;
  onRotateShowcase?: (dx: number) => void;
  onPreviewEvoFire?: () => void;
  onPreviewEvoKill?: () => void;
  onPreviewEvoEmote?: (emoteId: EmoteId, skinId: string) => void;
  onUpgradeEvoWeapon?: (skinId: EvoSkinId) => void;
}

const CATEGORY_TABS: { id: 'ALL' | WeaponCategory; label: string }[] = [
  { id: 'ALL', label: 'Todas' },
  { id: 'AR', label: 'AR' },
  { id: 'SMG', label: 'SMG' },
  { id: 'LMG', label: 'LMG' },
  { id: 'SG', label: 'Escopetas' },
  { id: 'SR', label: 'Francotirador' },
  { id: 'MARKSMAN', label: 'Tirador' },
  { id: 'PISTOL', label: 'Pistolas' },
  { id: 'MELEE', label: 'Cuerpo' },
];

export function WeaponsModal({
  profile,
  initialView = 'hub',
  initialEvoSkinId,
  rotated90 = false,
  onClose,
  onSelectWeapon,
  onEquipSlotWeapon,
  onUnequipSlotWeapon,
  onToggleDropLoadout: _onToggleDropLoadout,
  onToggleEquipWeaponSkin,
  onBuyWeaponSkin,
  onEvoShowcaseChange,
  onRotateShowcase,
  onPreviewEvoFire,
  onPreviewEvoKill,
  onPreviewEvoEmote,
  onUpgradeEvoWeapon,
}: WeaponsModalProps) {
  const evoSkins = WEAPON_SKINS.filter((s) => s.isEvolutive && isEvoSkinId(s.id));
  const defaultEvoId: EvoSkinId =
    initialEvoSkinId && isEvoSkinId(initialEvoSkinId)
      ? initialEvoSkinId
      : evoSkins.some((s) => s.id === 'skin_awm_agujero_negro')
        ? 'skin_awm_agujero_negro'
        : 'skin_mp40_cromatica';

  const [view, setView] = useState<ArmoryView>(initialView);
  const [targetSlot, setTargetSlot] = useState<0 | 1>(0);
  const [weaponCat, setWeaponCat] = useState<'ALL' | WeaponCategory>('ALL');
  const [selectedEvoId, setSelectedEvoId] = useState<EvoSkinId>(defaultEvoId);
  const [previewLevel, setPreviewLevel] = useState<number>(() =>
    getEvoLevelForSkin(defaultEvoId, profile.evoLevels)
  );
  const [tiersOpen, setTiersOpen] = useState(false);
  const [scopePreviewOpen, setScopePreviewOpen] = useState(false);
  const [scopeFirePulse, setScopeFirePulse] = useState(false);
  const [killBannerKey, setKillBannerKey] = useState<number | null>(null);

  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });
  const killTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);

  const visibleWeapons = EQUIPPABLE_WEAPONS.filter(
    (wid) => weaponCat === 'ALL' || WEAPONS[wid].category === weaponCat
  );

  const showcaseCbRef = useRef(onEvoShowcaseChange);
  showcaseCbRef.current = onEvoShowcaseChange;

  // Sync live 3D showcase pedestal in the main Three.js canvas
  useEffect(() => {
    if (view === 'evo') {
      showcaseCbRef.current?.(selectedEvoId, previewLevel);
    } else {
      showcaseCbRef.current?.(null, 7);
    }
  }, [view, selectedEvoId, previewLevel]);

  useEffect(() => {
    return () => {
      showcaseCbRef.current?.(null, 7);
      if (killTimerRef.current !== null) window.clearTimeout(killTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    };
  }, []);

  const selectedEvoSkin =
    evoSkins.find((s) => s.id === selectedEvoId) ?? evoSkins[0];
  const selectedMeta = EVO_WEAPON_META[selectedEvoId];
  const isEvoView = view === 'evo' && Boolean(selectedEvoSkin);

  const handleTriggerKillPreview = () => {
    onPreviewEvoKill?.();
    setKillBannerKey(Date.now());
    if (killTimerRef.current !== null) window.clearTimeout(killTimerRef.current);
    killTimerRef.current = window.setTimeout(() => {
      setKillBannerKey(null);
    }, 2550);
  };

  const handleTriggerScopePulse = () => {
    onPreviewEvoFire?.();
    setScopeFirePulse(true);
    if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    pulseTimerRef.current = window.setTimeout(() => {
      setScopeFirePulse(false);
    }, 180);
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const dx = rotated90 ? e.clientY - dragRef.current.lastY : e.clientX - dragRef.current.lastX;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    if (Math.abs(dx) > 0.2) {
      onRotateShowcase?.(dx);
    }
  };

  const handleStagePointerUp = () => {
    dragRef.current.active = false;
  };

  const activeTier =
    selectedMeta.tiers.find((t) => t.level === previewLevel) ?? selectedMeta.tiers[6];

  return (
    <div
      className={`absolute inset-0 z-40 pointer-events-auto flex flex-col overflow-hidden select-none ${
        isEvoView ? 'bg-transparent' : 'bg-[#070a14]/96'
      }`}
    >
      {/* Subtle top/bottom gradient scrims in live 3D Evo showcase (keeps center 100% open, zero blur) */}
      {isEvoView && (
        <>
          <div className="absolute inset-x-0 top-0 h-40 pointer-events-none bg-gradient-to-b from-[#060812]/88 via-[#060812]/42 to-transparent z-0" />
          <div className="absolute inset-x-0 bottom-0 h-44 pointer-events-none bg-gradient-to-t from-[#060812]/92 via-[#060812]/48 to-transparent z-0" />
        </>
      )}

      {/* Top Navigation Bar */}
      <header
        className={`relative z-20 flex items-center justify-between px-4 sm:px-6 pt-3 pb-2 shrink-0 ${
          isEvoView ? 'border-b border-white/10' : 'border-b border-white/10'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (view === 'hub') {
                onClose();
              } else {
                setScopePreviewOpen(false);
                setTiersOpen(false);
                setKillBannerKey(null);
                setView('hub');
              }
            }}
            className="min-h-[36px] px-2.5 py-1.5 rounded-sm bg-[#0b1020]/88 hover:bg-white/16 border border-white/15 text-xs font-display font-bold text-slate-100 flex items-center gap-1 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Volver</span>
          </button>

          <h2 className="font-display font-black tracking-wider text-base sm:text-lg text-white uppercase">
            {view === 'hub'
              ? 'ARMAS'
              : view === 'arsenal'
                ? `ARMAS (${EQUIPPABLE_WEAPONS.length})`
                : 'ARMAS EVOLUTIVAS'}
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-9 h-9 rounded-sm bg-[#0b1020]/88 hover:bg-white/16 border border-white/15 flex items-center justify-center text-slate-200 transition-colors"
          aria-label="Cerrar armas"
        >
          <X className="w-4 h-4" />
        </button>
      </header>

      {/* HUB VIEW: Two Vertical Showcase Cards (ARMAS | ARMAS EVOLUTIVAS) */}
      {view === 'hub' && (
        <div className="flex-1 flex items-center justify-center p-3 sm:p-5 overflow-hidden">
          <div className="h-full max-h-[440px] flex items-center justify-center gap-4 sm:gap-8">
            {/* LEFT CARD: ARMAS */}
            <button
              type="button"
              onClick={() => setView('arsenal')}
              aria-label="Armas"
              className="group relative h-full aspect-[888/1492] max-w-[44vw] overflow-hidden rounded-sm border border-sky-400/30 hover:border-sky-400/90 bg-gradient-to-b from-[#172136] via-[#0e1526] to-[#080c17] text-left transition-all duration-200 shadow-2xl"
            >
              <div className="absolute inset-0 p-4 flex flex-col justify-between pointer-events-none">
                <div className="font-display font-bold text-xl sm:text-2xl text-white">ARMAS</div>
                <div className="text-xs font-mono-hud text-sky-300">
                  Todas las armas ({EQUIPPABLE_WEAPONS.length})
                </div>
              </div>

              <img
                src="/assets/aistudio/1797114651705_26176ce4.png"
                alt="Armas"
                referrerPolicy="no-referrer"
                className="absolute max-w-none pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]"
                style={{
                  width: '230.6%',
                  height: '137.3%',
                  left: '-6.76%',
                  top: '-17.02%',
                }}
              />
            </button>

            {/* RIGHT CARD: ARMAS EVOLUTIVAS */}
            <button
              type="button"
              onClick={() => setView('evo')}
              aria-label="Armas Evolutivas"
              className="group relative h-full aspect-[872/1496] max-w-[44vw] overflow-hidden rounded-sm border border-rose-400/30 hover:border-rose-400/90 bg-gradient-to-b from-[#23162b] via-[#171122] to-[#0a0912] text-left transition-all duration-200 shadow-2xl"
            >
              <div className="absolute inset-0 p-4 flex flex-col justify-between pointer-events-none">
                <div className="font-display font-bold text-xl sm:text-2xl text-white">
                  ARMAS EVOLUTIVAS
                </div>
                <div className="text-xs font-mono-hud text-rose-300">
                  MP40 Cromática · AWM Abismo Cósmico
                </div>
              </div>

              <img
                src="/assets/aistudio/1797114651705_26176ce4.png"
                alt="Armas Evolutivas"
                referrerPolicy="no-referrer"
                className="absolute max-w-none pointer-events-none transition-transform duration-300 group-hover:scale-[1.03]"
                style={{
                  width: '234.9%',
                  height: '136.9%',
                  left: '-128.67%',
                  top: '-16.58%',
                }}
              />
            </button>
          </div>
        </div>
      )}

      {/* ARSENAL VIEW: All Free Fire Weapons & Skins inside ARMAS */}
      {view === 'arsenal' && (
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-3 space-y-3">
          <div className="max-w-5xl mx-auto space-y-3">
            {/* Active Slots + BR Drop Toggle */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {([0, 1] as const).map((slotIdx) => {
                const wid = slotIdx === 0 ? profile.loadout.primary : profile.loadout.secondary;
                const w = wid ? WEAPONS[wid] : null;
                const isTarget = targetSlot === slotIdx;
                const eqSkinId = wid ? profile.equippedWeaponSkins?.[wid] : undefined;
                const eqSkin = eqSkinId ? WEAPON_SKINS.find((s) => s.id === eqSkinId) : undefined;
                return (
                  <div
                    key={slotIdx}
                    onClick={() => {
                      setTargetSlot(slotIdx);
                      if (wid) onSelectWeapon(wid);
                    }}
                    className={`p-2.5 rounded-sm border text-left cursor-pointer transition-colors ${
                      isTarget
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-white/5 border-white/12 text-slate-200 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[10px] font-mono-hud uppercase text-amber-300">
                        Ranura {slotIdx + 1}
                      </span>
                      {wid && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onUnequipSlotWeapon(slotIdx);
                          }}
                          className="px-1.5 py-0.5 rounded-sm bg-red-500/25 hover:bg-red-500/40 text-red-200 text-[9px] font-bold"
                        >
                          Quitar
                        </button>
                      )}
                    </div>
                    <div className="font-display font-bold text-sm truncate mt-0.5">
                      {w ? w.name : 'Sin arma'}
                    </div>
                    <div className="text-[10px] text-slate-400 font-mono-hud truncate">
                      {!w
                        ? 'Ranura vacía'
                        : eqSkin
                          ? `Skin: ${eqSkin.name}`
                          : `${w.category} · Daño ${w.damage}`}
                    </div>
                  </div>
                );
              })}

              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-sm bg-white/5 border border-white/12">
                <div>
                  <div className="text-xs font-semibold text-amber-300">BR: Tabla, Paracaídas y Puños</div>
                  <div className="text-[10px] text-slate-400">
                    Empiezas solo con puños; busca armas en el mapa. Las ranuras aplican en Duelo/Entrenamiento.
                  </div>
                </div>
              </div>
            </div>

            {/* Category Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setWeaponCat(tab.id)}
                  className={`px-3 py-1.5 rounded-sm text-xs font-semibold whitespace-nowrap transition-colors ${
                    weaponCat === tab.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 text-slate-300 hover:bg-white/14'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Full Weapons Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {visibleWeapons.map((wid) => {
                const w = WEAPONS[wid];
                const inSlot1 = profile.loadout.primary === wid;
                const inSlot2 = profile.loadout.secondary === wid;
                const skinsForWeapon = WEAPON_SKINS.filter((s) => s.weaponId === wid);
                const activeSkinId = profile.equippedWeaponSkins?.[wid];
                const rateRpm = Math.round(60000 / Math.max(40, w.fireRateMs));

                return (
                  <div
                    key={wid}
                    onClick={() => {
                      onEquipSlotWeapon(targetSlot, wid);
                      onSelectWeapon(wid);
                    }}
                    className={`p-2.5 rounded-sm border transition-colors cursor-pointer flex flex-col justify-between ${
                      inSlot1 || inSlot2
                        ? 'bg-amber-500/14 border-amber-500/65 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-display font-bold text-xs sm:text-sm truncate">
                            {w.name}
                          </span>
                          <span className="ml-1.5 text-[10px] font-mono-hud text-amber-400">
                            {w.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => {
                              onEquipSlotWeapon(0, wid);
                              onSelectWeapon(wid);
                            }}
                            className={`px-1.5 py-0.5 rounded-sm text-[10px] font-bold border ${
                              inSlot1
                                ? 'bg-amber-500 text-slate-950 border-amber-400'
                                : 'bg-white/10 text-slate-200 border-white/15'
                            }`}
                          >
                            {inSlot1 ? 'Slot 1' : '+ S1'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onEquipSlotWeapon(1, wid);
                              onSelectWeapon(wid);
                            }}
                            className={`px-1.5 py-0.5 rounded-sm text-[10px] font-bold border ${
                              inSlot2
                                ? 'bg-sky-500 text-slate-950 border-sky-400'
                                : 'bg-white/10 text-slate-200 border-white/15'
                            }`}
                          >
                            {inSlot2 ? 'Slot 2' : '+ S2'}
                          </button>
                        </div>
                      </div>

                      <div className="text-[10px] text-slate-300 mt-1 font-mono-hud">
                        Daño {w.damage}
                        {w.pellets > 1 ? `×${w.pellets}` : ''} · Cadencia {rateRpm}/m · Carg.{' '}
                        {w.magSize} · Alcance {w.range}m
                      </div>
                      {w.category !== 'MELEE' && (() => {
                        const defSc = getDefaultScopeForWeapon(wid);
                        const baseDef = SCOPES[defSc ?? 'red_dot'];
                        const compat = getCompatibleScopes(wid)
                          .map((sid) => SCOPES[sid].shortName)
                          .join(' · ');
                        return (
                          <div className="text-[10px] font-mono-hud text-slate-400 mt-0.5 truncate flex items-center gap-1">
                            <Crosshair
                              className="w-2.5 h-2.5 shrink-0"
                              style={{ color: baseDef.color }}
                            />
                            <span style={{ color: baseDef.color }} className="font-bold">
                              {defSc ? baseDef.name : 'Punto Rojo'}
                            </span>
                            <span className="truncate">· {compat}</span>
                          </div>
                        );
                      })()}

                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        {w.description}
                      </p>
                    </div>

                    {skinsForWeapon.length > 0 && (
                      <div
                        className="mt-2 pt-1.5 border-t border-white/10 flex flex-wrap items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {skinsForWeapon.map((skin) => {
                          const owned = (profile.ownedWeaponSkinIds ?? []).includes(skin.id);
                          const eq = activeSkinId === skin.id;
                          const finalGold = skin.priceGold ?? 0;
                          const finalDiamonds = skin.priceDiamonds ?? 0;
                          const canBuyStore =
                            !owned &&
                            skin.source === 'store' &&
                            (finalGold ? profile.gold >= finalGold : true) &&
                            (finalDiamonds ? profile.diamonds >= finalDiamonds : true);

                          if (owned) {
                            return (
                              <button
                                key={skin.id}
                                type="button"
                                onClick={() => onToggleEquipWeaponSkin(skin)}
                                className={`px-2 py-0.5 rounded-sm text-[10px] font-bold border flex items-center gap-1 ${
                                  eq
                                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                    : 'bg-white/8 text-slate-200 border-white/15 hover:bg-white/15'
                                }`}
                              >
                                <span
                                  style={{ backgroundColor: skin.accentColor }}
                                  className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                                />
                                {eq ? `Equipada: ${skin.name}` : skin.name}
                              </button>
                            );
                          }

                          if (skin.source === 'store') {
                            return (
                              <button
                                key={skin.id}
                                type="button"
                                disabled={!canBuyStore}
                                onClick={() => onBuyWeaponSkin(skin)}
                                className={`px-2 py-0.5 rounded-sm text-[10px] font-bold border flex items-center gap-1 ${
                                  canBuyStore
                                    ? 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border-amber-400/60'
                                    : 'bg-white/5 text-slate-500 border-white/10 cursor-not-allowed'
                                }`}
                                title={skin.description}
                              >
                                <span
                                  style={{ backgroundColor: skin.accentColor }}
                                  className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                                />
                                <span>{skin.name}</span>
                                <span className="inline-flex items-center gap-0.5 text-[9px] tabular-nums">
                                  {skin.priceDiamonds ? (
                                    <>
                                      <Diamond className="w-2.5 h-2.5 text-sky-400 fill-current" />
                                      {finalDiamonds}
                                    </>
                                  ) : (
                                    <>{finalGold} Oro</>
                                  )}
                                </span>
                              </button>
                            );
                          }

                          return (
                            <span
                              key={skin.id}
                              className="px-2 py-0.5 rounded-sm text-[10px] font-semibold bg-white/5 text-slate-400 border border-white/10"
                              title={skin.description}
                            >
                              {skin.name} · Luck Royale
                            </span>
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
      )}

      {/* EVO VIEW: Live 3D Interactive Free Fire Evolutionary Showcase */}
      {isEvoView && selectedEvoSkin && (() => {
        const owned = (profile.ownedWeaponSkinIds ?? []).includes(selectedEvoSkin.id);
        const eq = profile.equippedWeaponSkins?.[selectedEvoSkin.weaponId] === selectedEvoSkin.id;
        const inSlot1 = profile.loadout.primary === selectedEvoSkin.weaponId;
        const inSlot2 = profile.loadout.secondary === selectedEvoSkin.weaponId;
        const finalDiamonds = selectedEvoSkin.priceDiamonds ?? 0;
        const finalGold = selectedEvoSkin.priceGold ?? 0;
        const canBuy =
          !owned &&
          (finalGold ? profile.gold >= finalGold : true) &&
          (finalDiamonds ? profile.diamonds >= finalDiamonds : true);
        const isAwm = selectedEvoId === 'skin_awm_agujero_negro';
        const isXmas = selectedEvoId === 'skin_ak47_navidad_evo';
        const unlockedEvoLv = getEvoLevelForSkin(selectedEvoId, profile.evoLevels);
        const nextUpgradeLv = unlockedEvoLv < 7 ? unlockedEvoLv + 1 : null;
        const nextUpgradeCost = nextUpgradeLv ? EVO_UPGRADE_TOKEN_COSTS[nextUpgradeLv] ?? 0 : 0;
        const evoTokens = profile.evoTokens ?? 0;
        const canUpgrade =
          owned && nextUpgradeLv !== null && evoTokens >= nextUpgradeCost && Boolean(onUpgradeEvoWeapon);
        const emoteUnlocked = owned && unlockedEvoLv >= 7;

        return (
          <div className="relative flex-1 flex flex-col justify-between overflow-hidden">
            {/* Interactive 360° drag surface over the open 3D WebGL stage */}
            <div
              onPointerDown={handleStagePointerDown}
              onPointerMove={handleStagePointerMove}
              onPointerUp={handleStagePointerUp}
              onPointerCancel={handleStagePointerUp}
              className="absolute inset-0 z-0 cursor-grab active:cursor-grabbing touch-none"
              aria-label="Arrastra para rotar el arma evolutiva en 3D"
            />

            {/* Minimal top-left editorial identity & stats readout (unboxed over scrim) */}
            <div className="relative z-10 pointer-events-none px-4 sm:px-6 pt-3 flex items-start justify-between gap-4">
              <div className="max-w-md space-y-1">
                <p
                  className={`font-mono-hud text-[11px] uppercase tracking-[0.2em] ${
                    isAwm ? 'text-purple-300' : isXmas ? 'text-sky-300' : 'text-cyan-300'
                  }`}
                >
                  {selectedMeta.categoryLabel} · Tu Nivel {unlockedEvoLv}/7 (Vista Nv.{previewLevel})
                </p>
                <h3 className="font-display font-black text-2xl sm:text-3xl tracking-tight text-white leading-none drop-shadow">
                  {selectedMeta.name}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 pt-1 font-mono-hud text-xs">
                  {selectedMeta.attributes.map((attr) => (
                    <span
                      key={attr.label}
                      className={attr.positive ? 'text-emerald-300 font-semibold' : 'text-rose-300/90'}
                    >
                      {attr.label} {attr.delta}
                    </span>
                  ))}
                  <span className="text-slate-400">·</span>
                  <span className="text-amber-300 font-bold">
                    {evoTokens.toLocaleString('es-ES')} Tokens Evo
                  </span>
                </div>
                <p className="hidden sm:block text-xs text-slate-300/90 leading-snug pt-0.5">
                  {selectedMeta.tagline}
                </p>
              </div>

              <div className="hidden sm:block text-right font-mono-hud text-[11px] text-slate-300/80 pt-1">
                Arrastra para girar 360°
              </div>
            </div>

            {/* Live elimination broadcast preview when clicking Baja */}
            {killBannerKey !== null && (
              <div key={killBannerKey} className="absolute top-4 left-1/2 z-30 pointer-events-none">
                <EvoKillBanner
                  skinId={selectedEvoId}
                  killerName={profile.nickname}
                  victimName="Rival"
                  headshot
                />
              </div>
            )}

            {/* Bottom Unified Dock + Optional Expandable Niveles 1–7 Strip */}
            <div className="relative z-20 px-3 sm:px-6 pb-3 sm:pb-4 space-y-2 pointer-events-none">
              <div className="max-w-5xl mx-auto space-y-2 pointer-events-auto">
                {/* Expandable Evolution Tier 1..7 Selector & Token Upgrade */}
                {tiersOpen && (
                  <div className="p-2.5 sm:p-3 rounded-sm bg-[#080c18]/94 border border-white/15 space-y-2 shadow-2xl">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display font-bold text-xs uppercase tracking-wider text-white">
                        Nv. {activeTier.level}: {activeTier.title}{' '}
                        {activeTier.level <= unlockedEvoLv ? (
                          <span className="text-emerald-400">· DESBLOQUEADO</span>
                        ) : (
                          <span className="text-slate-400">· BLOQUEADO</span>
                        )}
                      </span>
                      {owned && nextUpgradeLv !== null && (
                        <button
                          type="button"
                          disabled={!canUpgrade}
                          onClick={() => {
                            onUpgradeEvoWeapon?.(selectedEvoId);
                            setPreviewLevel(nextUpgradeLv);
                          }}
                          className={`px-3 py-1 rounded-sm font-display font-bold text-[11px] border transition-colors ${
                            canUpgrade
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200'
                              : 'bg-white/8 text-slate-400 border-white/12 cursor-not-allowed'
                          }`}
                        >
                          Mejorar a Nv.{nextUpgradeLv} ({nextUpgradeCost} Tokens)
                        </button>
                      )}
                      {owned && nextUpgradeLv === null && (
                        <span className="font-mono-hud text-[10px] font-bold text-emerald-300">
                          NIVEL MÁXIMO (7/7)
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300">{activeTier.detail}</p>
                    <div className="grid grid-cols-7 gap-1.5">
                      {selectedMeta.tiers.map((tier) => {
                        const active = tier.level === previewLevel;
                        const unlocked = owned && tier.level <= unlockedEvoLv;
                        return (
                          <button
                            key={tier.level}
                            type="button"
                            onClick={() => {
                              setPreviewLevel(tier.level);
                              soundEngine.playEvoTierSwitch(tier.level);
                            }}
                            className={`min-h-[38px] rounded-sm border font-mono-hud text-[11px] font-bold tabular-nums transition-colors ${
                              active
                                ? isAwm
                                  ? 'bg-purple-500 text-white border-purple-200'
                                  : isXmas
                                    ? 'bg-sky-400 text-slate-950 border-sky-100'
                                    : 'bg-cyan-400 text-slate-950 border-cyan-100'
                                : unlocked
                                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50 hover:bg-emerald-500/30'
                                  : 'bg-white/6 hover:bg-white/14 text-slate-400 border-white/12'
                            }`}
                          >
                            Nv.{tier.level}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Unified Bottom Dock */}
                <div className="p-2 sm:p-2.5 rounded-sm bg-[#080d1a]/92 border border-white/15 shadow-2xl flex flex-wrap items-center justify-between gap-2">
                  {/* Weapon Switcher */}
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {evoSkins.map((skin) => {
                      const sid = skin.id as EvoSkinId;
                      const meta = EVO_WEAPON_META[sid];
                      const active = sid === selectedEvoId;
                      const sLv = getEvoLevelForSkin(sid, profile.evoLevels);
                      return (
                        <button
                          key={sid}
                          type="button"
                          onClick={() => {
                            setSelectedEvoId(sid);
                            setPreviewLevel(getEvoLevelForSkin(sid, profile.evoLevels));
                            setScopePreviewOpen(false);
                            setKillBannerKey(null);
                            soundEngine.playEvoTierSwitch(sLv);
                          }}
                          className={`min-h-[40px] px-3 py-1.5 rounded-sm border text-left transition-colors shrink-0 ${
                            active
                              ? sid === 'skin_awm_agujero_negro'
                                ? 'bg-purple-600/35 border-purple-300 text-white'
                                : sid === 'skin_ak47_navidad_evo'
                                  ? 'bg-red-600/35 border-sky-300 text-white'
                                  : 'bg-cyan-500/28 border-cyan-300 text-white'
                              : 'bg-white/5 hover:bg-white/12 border-white/12 text-slate-300'
                          }`}
                        >
                          <div className="font-display font-bold text-xs leading-tight whitespace-nowrap">
                            {meta.shortName}
                          </div>
                          <div className="font-mono-hud text-[9px] text-slate-300/80 uppercase">
                            {meta.weaponId} · Nv.{sLv}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Interactive Showcase Preview Actions */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onPreviewEvoEmote?.(selectedMeta.emoteId, selectedEvoId)}
                      title={emoteUnlocked ? 'Ver emote exclusivo' : 'Se desbloquea en Nv.7 (vista previa)'}
                      className="min-h-[40px] px-2.5 sm:px-3 rounded-sm bg-white/8 hover:bg-white/16 border border-white/15 text-xs font-display font-bold text-purple-100 flex items-center gap-1.5 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-purple-300 shrink-0" />
                      <span>{emoteUnlocked ? 'Emote' : 'Emote (Nv.7)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setScopePreviewOpen(true)}
                      className="min-h-[40px] px-2.5 sm:px-3 rounded-sm bg-white/8 hover:bg-white/16 border border-white/15 text-xs font-display font-bold text-slate-100 flex items-center gap-1.5 transition-colors"
                    >
                      <Crosshair className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                      <span>Mira</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewEvoFire?.()}
                      className="min-h-[40px] px-2.5 sm:px-3 rounded-sm bg-white/8 hover:bg-white/16 border border-white/15 text-xs font-display font-bold text-slate-100 flex items-center gap-1.5 transition-colors"
                    >
                      <Flame className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                      <span>Disparo</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTriggerKillPreview}
                      className="min-h-[40px] px-2.5 sm:px-3 rounded-sm bg-white/8 hover:bg-white/16 border border-white/15 text-xs font-display font-bold text-slate-100 flex items-center gap-1.5 transition-colors"
                    >
                      <Skull className="w-3.5 h-3.5 text-rose-300 shrink-0" />
                      <span>Baja</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setTiersOpen((cur) => !cur)}
                      aria-expanded={tiersOpen}
                      className={`min-h-[40px] px-2.5 sm:px-3 rounded-sm border text-xs font-display font-bold flex items-center gap-1.5 transition-colors ${
                        tiersOpen
                          ? 'bg-amber-500/25 border-amber-300 text-amber-100'
                          : 'bg-white/8 hover:bg-white/16 border-white/15 text-slate-100'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5 shrink-0" />
                      <span>Niveles</span>
                    </button>
                  </div>

                  {/* Slots + Primary Equip / Buy Action */}
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        onEquipSlotWeapon(0, selectedEvoSkin.weaponId);
                        onSelectWeapon(selectedEvoSkin.weaponId);
                      }}
                      className={`min-h-[40px] px-2.5 rounded-sm text-[11px] font-bold border transition-colors ${
                        inSlot1
                          ? 'bg-amber-500 text-slate-950 border-amber-300'
                          : 'bg-white/8 hover:bg-white/16 text-slate-200 border-white/15'
                      }`}
                    >
                      {inSlot1 ? 'Slot 1' : '+ S1'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onEquipSlotWeapon(1, selectedEvoSkin.weaponId);
                        onSelectWeapon(selectedEvoSkin.weaponId);
                      }}
                      className={`min-h-[40px] px-2.5 rounded-sm text-[11px] font-bold border transition-colors ${
                        inSlot2
                          ? 'bg-sky-500 text-slate-950 border-sky-300'
                          : 'bg-white/8 hover:bg-white/16 text-slate-200 border-white/15'
                      }`}
                    >
                      {inSlot2 ? 'Slot 2' : '+ S2'}
                    </button>

                    {owned ? (
                      <button
                        type="button"
                        onClick={() => {
                          onToggleEquipWeaponSkin(selectedEvoSkin);
                          onSelectWeapon(selectedEvoSkin.weaponId);
                        }}
                        className={`min-h-[40px] px-4 rounded-sm text-xs font-display font-black uppercase tracking-wider border transition-colors ${
                          eq
                            ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                            : 'bg-sky-400 hover:bg-sky-300 text-slate-950 border-sky-200'
                        }`}
                      >
                        {eq ? 'Equipada' : 'Equipar'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => onBuyWeaponSkin(selectedEvoSkin)}
                        className={`min-h-[40px] px-4 rounded-sm text-xs font-display font-black uppercase tracking-wider border flex items-center gap-1.5 tabular-nums transition-colors ${
                          canBuy
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-amber-200'
                            : 'bg-white/6 text-slate-500 border-white/10 cursor-not-allowed'
                        }`}
                      >
                        {selectedEvoSkin.priceDiamonds ? (
                          <>
                            <Diamond className="w-3.5 h-3.5 fill-current" />
                            <span>{finalDiamonds}</span>
                          </>
                        ) : (
                          <span>{finalGold} Oro</span>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Live Unique Scope Preview Overlay */}
            {scopePreviewOpen && (
              <div className="absolute inset-0 z-40 bg-[#05070e]/55 flex items-center justify-center">
                {isAwm ? (
                  <SniperScopeOverlay variant="evo_awm_blackhole" />
                ) : (
                  <EvoHoloSightOverlay isFiring={scopeFirePulse} />
                )}
                <div className="absolute top-3 right-4 z-50 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleTriggerScopePulse}
                    className="min-h-[40px] px-3 rounded-sm bg-[#0b1020]/95 hover:bg-white/16 border border-white/20 text-xs font-display font-bold text-amber-200 flex items-center gap-1.5"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>Probar disparo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScopePreviewOpen(false)}
                    className="min-h-[40px] px-3 rounded-sm bg-[#0b1020]/95 hover:bg-white/16 border border-white/20 text-xs font-display font-bold text-white flex items-center gap-1.5"
                  >
                    <X className="w-4 h-4" />
                    <span>Cerrar mira</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
}
