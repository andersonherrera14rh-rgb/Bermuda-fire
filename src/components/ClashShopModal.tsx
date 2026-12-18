import { useEffect, useState } from 'react';
import {
  Check,
  Crosshair,
  HeartPulse,
  Play,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Wrench,
  X,
} from 'lucide-react';
import {
  CLASH_MAX_GLOO,
  CLASH_MAX_MEDKITS,
  CLASH_SHOP_ITEMS,
  CLASH_VEST_MAX_HP,
  getDefaultScopeForWeapon,
  getScopeCompatHint,
  resolveSlotScope,
  SCOPE_BAG_MAX,
  SCOPES,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/constants';
import {
  ClashBuyResult,
  ClashShopCategory,
  ClashShopItemDef,
  EquippedWeaponSkins,
  HudSnapshot,
} from '../game/types';

interface ClashShopModalProps {
  hud: HudSnapshot;
  equippedWeaponSkins?: EquippedWeaponSkins;
  onBuy: (itemId: string) => ClashBuyResult;
  onReady: () => void;
  onClose: () => void;
}

type ClashShopTab = ClashShopCategory | 'SCOPES';

const WEAPON_TABS: Array<{ id: Exclude<ClashShopCategory, 'GEAR'>; label: string }> = [
  { id: 'PISTOL', label: 'Pistolas' },
  { id: 'SMG', label: 'SMG' },
  { id: 'SG', label: 'Escopetas' },
  { id: 'AR', label: 'Rifles' },
  { id: 'SR', label: 'Tirador' },
];

const GEAR_ITEMS = CLASH_SHOP_ITEMS.filter((item) => item.category === 'GEAR');
const EQUIP_GEAR_ITEMS = GEAR_ITEMS.filter((item) => item.gearKind !== 'scope');
const SCOPE_GEAR_ITEMS = GEAR_ITEMS.filter((item) => item.gearKind === 'scope');

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

function getDefaultCategory(round: number, cash: number): ClashShopCategory {
  if (round <= 1 || cash < 1100) return 'PISTOL';
  if (cash < 1600) return 'SMG';
  return 'AR';
}

function renderGearIcon(item: ClashShopItemDef) {
  switch (item.gearKind) {
    case 'vest':
    case 'helmet':
      return <Shield className="w-4 h-4 text-sky-300 shrink-0" />;
    case 'repair_kit':
      return <Wrench className="w-4 h-4 text-amber-300 shrink-0" />;
    case 'medkit':
      return <HeartPulse className="w-4 h-4 text-emerald-400 shrink-0" />;
    case 'gloo':
      return <Shield className="w-4 h-4 text-cyan-300 shrink-0" />;
    case 'ep':
      return <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />;
    case 'melee':
      return <Swords className="w-4 h-4 text-slate-200 shrink-0" />;
    case 'scope': {
      const sc = item.scopeId ? SCOPES[item.scopeId] : null;
      return (
        <Crosshair
          className="w-4 h-4 shrink-0"
          style={{ color: sc?.color ?? '#38bdf8' }}
        />
      );
    }
    default:
      return <ShoppingBag className="w-4 h-4 text-slate-300 shrink-0" />;
  }
}

export function ClashShopModal({
  hud,
  equippedWeaponSkins = {},
  onBuy,
  onReady,
  onClose,
}: ClashShopModalProps) {
  const clash = hud.clash;
  const round = hud.squadScore?.round ?? 1;
  const cash = clash?.cash ?? 0;
  const timerSec = clash?.timerSec ?? 0;

  const [activeTab, setActiveTab] = useState<ClashShopTab>(() =>
    getDefaultCategory(round, cash)
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 1700);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const handlePurchase = (item: ClashShopItemDef) => {
    const res = onBuy(item.id);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const getGearState = (
    item: ClashShopItemDef
  ): { statusText: string; disabled: boolean; owned: boolean } => {
    if (item.gearKind === 'vest') {
      const lvl = item.level ?? 2;
      const maxHp = item.amount ?? CLASH_VEST_MAX_HP[lvl] ?? 130;
      if (hud.vestLevel > lvl || (hud.vestLevel === lvl && hud.vestHp >= maxHp)) {
        return { statusText: 'Equipado', disabled: true, owned: true };
      }
      if (hud.vestLevel === lvl && hud.vestHp < maxHp) {
        return { statusText: `${hud.vestHp}/${maxHp}`, disabled: cash < item.price, owned: false };
      }
      return { statusText: item.subtitle ?? '', disabled: cash < item.price, owned: false };
    }
    if (item.gearKind === 'helmet') {
      const lvl = item.level ?? 2;
      if (hud.helmetLevel >= lvl) {
        return { statusText: 'Equipado', disabled: true, owned: true };
      }
      return { statusText: item.subtitle ?? '', disabled: cash < item.price, owned: false };
    }
    if (item.gearKind === 'repair_kit') {
      const maxHp = CLASH_VEST_MAX_HP[hud.vestLevel] ?? 0;
      if (hud.vestLevel <= 0) {
        return { statusText: 'Sin chaleco', disabled: true, owned: false };
      }
      if (hud.vestHp >= maxHp) {
        return { statusText: 'Intacto', disabled: true, owned: true };
      }
      return { statusText: `${hud.vestHp}/${maxHp}`, disabled: cash < item.price, owned: false };
    }
    if (item.gearKind === 'medkit') {
      const full = hud.medkits >= CLASH_MAX_MEDKITS;
      return {
        statusText: `${hud.medkits}/${CLASH_MAX_MEDKITS}`,
        disabled: full || cash < item.price,
        owned: full,
      };
    }
    if (item.gearKind === 'gloo') {
      const full = hud.glooWalls >= CLASH_MAX_GLOO;
      return {
        statusText: `${hud.glooWalls}/${CLASH_MAX_GLOO}`,
        disabled: full || cash < item.price,
        owned: full,
      };
    }
    if (item.gearKind === 'ep') {
      const full = hud.ep >= hud.maxEp;
      return {
        statusText: `${hud.ep}/${hud.maxEp} EP`,
        disabled: full || cash < item.price,
        owned: full,
      };
    }
    if (item.gearKind === 'melee' && item.weaponId) {
      const owned = hud.slots[2]?.weaponId === item.weaponId;
      return {
        statusText: owned ? 'Equipada' : item.subtitle ?? '',
        disabled: owned || cash < item.price,
        owned,
      };
    }
    if (item.gearKind === 'scope' && item.scopeId) {
      const inBag = hud.scopeBag?.length ?? 0;
      const bagFull = inBag >= SCOPE_BAG_MAX;
      const bagCount = (hud.scopeBag ?? []).filter((e) => e.scopeId === item.scopeId).length;
      const eq0 = hud.slots[0] && resolveSlotScope(hud.slots[0]) === item.scopeId;
      const eq1 = hud.slots[1] && resolveSlotScope(hud.slots[1]) === item.scopeId;
      const statusText = bagFull
        ? 'Mochila llena'
        : eq0 || eq1
          ? `Equipada${bagCount > 0 ? ` · Mochila ${bagCount}` : ''}`
          : bagCount > 0
            ? `En mochila: ${bagCount}`
            : getScopeCompatHint(item.scopeId);
      return {
        statusText,
        disabled: cash < item.price,
        owned: false,
      };
    }
    return { statusText: item.subtitle ?? '', disabled: cash < item.price, owned: false };
  };

  const weaponTabForDesktop: Exclude<ClashShopCategory, 'GEAR'> =
    activeTab === 'GEAR' || activeTab === 'SCOPES' ? 'PISTOL' : activeTab;
  const visibleWeapons = CLASH_SHOP_ITEMS.filter(
    (item) => item.category === weaponTabForDesktop && item.weaponId
  );

  const slot0Name = hud.slots[0] ? WEAPONS[hud.slots[0].weaponId]?.name : 'Vacío';
  const slot1Name = hud.slots[1] ? WEAPONS[hud.slots[1].weaponId]?.name : 'Vacío';
  const slot0Scope = hud.slots[0] ? resolveSlotScope(hud.slots[0]) : null;
  const slot1Scope = hud.slots[1] ? resolveSlotScope(hud.slots[1]) : null;
  const meleeName = hud.slots[2] ? WEAPONS[hud.slots[2].weaponId]?.name : 'Puños';
  const vestMaxHp = CLASH_VEST_MAX_HP[hud.vestLevel] ?? 0;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="absolute inset-0 z-40 pointer-events-auto bg-[#04070e]/70 flex items-center justify-center p-3 select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[600px] max-w-[92%] h-[420px] max-h-[82%] min-h-0 shrink-0 bg-[#080d18]/96 border border-white/20 rounded-sm shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 border-b border-white/12 flex flex-wrap items-center justify-between gap-2 bg-[#0b1222] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0 leading-tight">
              <h2 className="font-display font-bold text-sm sm:text-base text-white tracking-wide truncate">
                Tienda · Duelo de Escuadras
              </h2>
              <p className="text-[11px] font-mono-hud text-slate-400 truncate">
                Ronda {round} · {clash?.arenaName ?? 'Clock Tower'} · Primero a{' '}
                {clash?.maxWins ?? 4}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="text-right leading-tight">
              <div className="text-[10px] font-mono-hud uppercase tracking-wider text-slate-400">
                Compra
              </div>
              <div
                className={`text-sm sm:text-base font-mono-hud font-bold tabular-nums ${
                  timerSec <= 5 ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {formatClock(timerSec)}
              </div>
            </div>

            <div className="w-px h-7 bg-white/12" />

            <div className="text-right leading-tight">
              <div className="text-[10px] font-mono-hud uppercase tracking-wider text-slate-400">
                Efectivo
              </div>
              <div className="text-sm sm:text-lg font-mono-hud font-extrabold text-emerald-400 tabular-nums">
                ${cash.toLocaleString('es-ES')}
              </div>
            </div>

            <button
              type="button"
              onClick={onReady}
              className="min-h-[38px] px-3 sm:px-4 rounded-sm bg-amber-500 hover:bg-amber-400 active:bg-amber-300 text-slate-950 font-display font-extrabold text-xs sm:text-sm tracking-wide flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>Listo</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-8 px-2.5 rounded-sm bg-red-600/85 hover:bg-red-500 border border-red-300/60 text-white font-display font-bold text-xs flex items-center gap-1 shrink-0 transition-colors"
              aria-label="Cerrar tienda"
              title="Cerrar tienda (B)"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Active Loadout Strip */}
        <div className="px-3 sm:px-5 py-1.5 border-b border-white/10 bg-[#060a13] flex items-center justify-between gap-3 overflow-x-auto text-[11px] font-mono-hud text-slate-300 shrink-0">
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="text-slate-500">1:</span>
            <span className={hud.slots[0] ? 'text-white font-semibold' : 'text-slate-500'}>
              {slot0Name}
            </span>
            {slot0Scope && slot0Scope !== 'red_dot' && (
              <span className="font-bold" style={{ color: SCOPES[slot0Scope].color }}>
                [{SCOPES[slot0Scope].shortName}]
              </span>
            )}
            <span className="text-white/20">·</span>
            <span className="text-slate-500">2:</span>
            <span className={hud.slots[1] ? 'text-white font-semibold' : 'text-slate-500'}>
              {slot1Name}
            </span>
            {slot1Scope && slot1Scope !== 'red_dot' && (
              <span className="font-bold" style={{ color: SCOPES[slot1Scope].color }}>
                [{SCOPES[slot1Scope].shortName}]
              </span>
            )}
            <span className="text-white/20">·</span>
            <span className="text-slate-500">3:</span>
            <span className="text-slate-200">{meleeName}</span>
            <span className="text-white/20">·</span>
            <span className="text-sky-300">
              Chaleco Nv.{hud.vestLevel}
              {hud.vestLevel > 0 ? ` (${hud.vestHp}/${vestMaxHp})` : ''}
            </span>
            <span className="text-white/20">·</span>
            <span className="text-sky-300">Casco Nv.{hud.helmetLevel}</span>
            <span className="text-white/20">·</span>
            <span className="text-emerald-300 tabular-nums">Botiquín {hud.medkits}</span>
            <span className="text-white/20">·</span>
            <span className="text-cyan-300 tabular-nums">Gloo {hud.glooWalls}</span>
            <span className="text-white/20">·</span>
            <span className="text-amber-300 tabular-nums">EP {hud.ep}</span>
          </div>
          {feedback && (
            <span
              className={`font-semibold whitespace-nowrap shrink-0 ${
                feedback.ok ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {feedback.text}
            </span>
          )}
        </div>

        {/* Main Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1fr_220px] overflow-hidden">
          {/* Left: Weapons */}
          <div className="flex flex-col min-h-0 md:border-r border-white/10">
            <div className="px-3 sm:px-4 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {WEAPON_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[34px] px-3 rounded-sm text-xs font-display font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors border ${
                      selected
                        ? 'bg-amber-500 text-slate-950 border-amber-300'
                        : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setActiveTab('SCOPES')}
                className={`min-h-[34px] px-3 rounded-sm text-xs font-display font-bold tracking-wide whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors border ${
                  activeTab === 'SCOPES'
                    ? 'bg-sky-500 text-slate-950 border-sky-300'
                    : 'bg-sky-950/35 text-sky-200 border-sky-400/35 hover:bg-sky-900/50 hover:text-white'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5 shrink-0" />
                Miras
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('GEAR')}
                className={`md:hidden min-h-[34px] px-3 rounded-sm text-xs font-display font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors border ${
                  activeTab === 'GEAR'
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12 hover:text-white'
                }`}
              >
                Equipo y Objetos
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              {activeTab === 'SCOPES' && (
                <div className="space-y-3">
                  <div className="pb-2 border-b border-white/10">
                    <h3 className="font-display font-bold text-sm text-white">Miras tácticas</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Se equipan directo en tu arma compatible o se guardan en tu mochila de Miras.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {SCOPE_GEAR_ITEMS.map((item) => {
                      const st = getGearState(item);
                      const canAfford = cash >= item.price;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={st.disabled}
                          onClick={() => handlePurchase(item)}
                          className={`min-h-[58px] px-3 py-2 rounded-sm border text-left flex items-center justify-between gap-2 transition-colors ${
                            st.disabled
                              ? 'bg-white/[0.03] border-white/8 text-slate-500 cursor-not-allowed'
                              : 'bg-[#0c1322] border-white/12 hover:border-sky-400/75 hover:bg-[#131e36] text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {renderGearIcon(item)}
                            <div className="min-w-0 leading-tight">
                              <div className="text-xs font-display font-bold truncate">
                                {item.name}
                              </div>
                              <div className="text-[10px] font-mono-hud text-slate-400 truncate tabular-nums">
                                {st.statusText}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`text-xs font-mono-hud font-bold tabular-nums shrink-0 ${
                              canAfford && !st.disabled ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          >
                            ${item.price}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {activeTab === 'GEAR' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:hidden">
                  {GEAR_ITEMS.map((item) => {
                    const st = getGearState(item);
                    const canAfford = cash >= item.price;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={st.disabled}
                        onClick={() => handlePurchase(item)}
                        className={`min-h-[54px] px-3 py-2 rounded-sm border text-left flex items-center justify-between gap-2 transition-colors ${
                          st.owned
                            ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200 cursor-default'
                            : st.disabled
                              ? 'bg-white/[0.03] border-white/8 text-slate-500 cursor-not-allowed'
                              : 'bg-white/[0.06] border-white/12 hover:border-amber-400/70 hover:bg-white/[0.11] text-white'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {renderGearIcon(item)}
                          <div className="min-w-0 leading-tight">
                            <div className="text-xs font-display font-bold truncate">
                              {item.name}
                            </div>
                            <div className="text-[10px] font-mono-hud text-slate-400 truncate tabular-nums">
                              {st.statusText}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`text-xs font-mono-hud font-bold tabular-nums shrink-0 ${
                            st.owned
                              ? 'text-emerald-400'
                              : canAfford && !st.disabled
                                ? 'text-amber-300'
                                : 'text-slate-500'
                          }`}
                        >
                          {st.owned ? <Check className="w-4 h-4" /> : `$${item.price}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div
                className={`${
                  activeTab === 'GEAR'
                    ? 'hidden md:grid'
                    : activeTab === 'SCOPES'
                      ? 'hidden'
                      : 'grid'
                } grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2`}
              >
                  {visibleWeapons.map((item) => {
                    const wid = item.weaponId!;
                    const w = WEAPONS[wid];
                    if (!w) return null;
                    const equipped =
                      hud.slots[0]?.weaponId === wid || hud.slots[1]?.weaponId === wid;
                    const canAfford = cash >= item.price;
                    const eqSkinId = equippedWeaponSkins[wid];
                    const eqSkin = eqSkinId
                      ? WEAPON_SKINS.find((s) => s.id === eqSkinId && s.weaponId === wid)
                      : null;
                    const rpm = Math.round(60000 / Math.max(40, w.fireRateMs));
                    const dmgLabel = w.pellets > 1 ? `${w.damage}x${w.pellets}` : `${w.damage}`;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={equipped || !canAfford}
                        onClick={() => handlePurchase(item)}
                        className={`p-2.5 sm:p-3 rounded-sm border text-left flex flex-col justify-between gap-2 transition-colors ${
                          equipped
                            ? 'bg-emerald-950/35 border-emerald-500/50 cursor-default'
                            : canAfford
                              ? 'bg-[#0e1628] border-white/12 hover:border-amber-400/75 hover:bg-[#141f38]'
                              : 'bg-white/[0.025] border-white/8 opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 leading-tight">
                            <div className="flex items-center gap-1.5">
                              <Crosshair className="w-3.5 h-3.5 text-amber-400/80 shrink-0" />
                              <span className="font-display font-bold text-sm text-white truncate">
                                {eqSkin ? eqSkin.name : item.name}
                              </span>
                            </div>
                            <div className="text-[10px] font-mono-hud text-slate-400 mt-0.5 tabular-nums">
                              Daño {dmgLabel} · {rpm} RPM · Carg. {w.magSize}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 border-t border-white/8 text-[11px] font-mono-hud">
                          <span className="text-slate-400">
                            {(() => {
                              const defScope = getDefaultScopeForWeapon(w.id);
                              return defScope ? `Mira ${SCOPES[defScope].zoomLabel}` : `${w.range}m`;
                            })()}
                          </span>
                          {equipped ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                              <Check className="w-3.5 h-3.5" />
                              Equipada
                            </span>
                          ) : (
                            <span
                              className={`font-bold tabular-nums ${
                                canAfford ? 'text-amber-300' : 'text-slate-500'
                              }`}
                            >
                              ${item.price.toLocaleString('es-ES')}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
            </div>
          </div>

          {/* Right: Dedicated Gear & Consumables Column (desktop / tablet) */}
          <div className="hidden md:flex flex-col min-h-0 bg-[#060b14]">
            <div className="px-3.5 py-2.5 border-b border-white/10 text-xs font-display font-bold uppercase tracking-wider text-sky-300 shrink-0">
              Equipamiento y Objetos
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              <div className="px-1 pt-0.5 text-[10px] font-mono-hud uppercase tracking-wider text-sky-300">
                Miras
              </div>
              {[...SCOPE_GEAR_ITEMS, ...EQUIP_GEAR_ITEMS].map((item, idx) => {
                const st = getGearState(item);
                const canAfford = cash >= item.price;
                return (
                  <div key={item.id} className="space-y-1.5">
                    {idx === SCOPE_GEAR_ITEMS.length && (
                      <div className="px-1 pt-2 text-[10px] font-mono-hud uppercase tracking-wider text-amber-300/85">
                        Equipo y consumibles
                      </div>
                    )}
                    <button
                      type="button"
                    disabled={st.disabled}
                    onClick={() => handlePurchase(item)}
                    className={`w-full min-h-[46px] px-2.5 py-1.5 rounded-sm border text-left flex items-center justify-between gap-2 transition-colors ${
                      st.owned
                        ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200 cursor-default'
                        : st.disabled
                          ? 'bg-white/[0.025] border-white/8 text-slate-500 cursor-not-allowed'
                          : 'bg-[#0c1322] border-white/12 hover:border-sky-400/75 hover:bg-[#131e36] text-white'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {renderGearIcon(item)}
                      <div className="min-w-0 leading-tight">
                        <div className="text-xs font-display font-bold truncate">{item.name}</div>
                        <div className="text-[10px] font-mono-hud text-slate-400 truncate tabular-nums">
                          {st.statusText}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-mono-hud font-bold tabular-nums shrink-0 ${
                        st.owned
                          ? 'text-emerald-400'
                          : canAfford && !st.disabled
                            ? 'text-amber-300'
                            : 'text-slate-500'
                      }`}
                    >
                      {st.owned ? <Check className="w-4 h-4" /> : `$${item.price}`}
                    </span>
                  </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Tip */}
        <div className="px-3 sm:px-5 py-1.5 border-t border-white/10 bg-[#0b1222] flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-mono-hud text-slate-400 shrink-0">
          <span className="truncate">
            Sobrevive para conservar tus armas y chaleco en la siguiente ronda · Tecla B abre o
            cierra la tienda
          </span>
          <span className="hidden sm:inline text-slate-500 whitespace-nowrap shrink-0">
            Baja +$200 · Asist. +$100
          </span>
        </div>
      </div>
    </div>
  );
}
