import { useEffect, useState } from 'react';
import {
  Check,
  Coins,
  Crosshair,
  HeartPulse,
  PackagePlus,
  Radar,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  UserPlus,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  BR_MAX_GLOO,
  BR_MAX_MEDKITS,
  BR_REVIVE_COST,
  BR_SHOP_ITEMS,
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
  BrShopItemDef,
  BrVendingCategory,
  ClashBuyResult,
  EquippedWeaponSkins,
  HudSnapshot,
} from '../game/types';

interface BrVendingModalProps {
  hud: HudSnapshot;
  equippedWeaponSkins?: EquippedWeaponSkins;
  onBuy: (itemId: string) => ClashBuyResult;
  onRevive: (botId: string) => ClashBuyResult;
  onClose: () => void;
}

type BrShopTab = BrVendingCategory | 'SCOPES';

const WEAPON_TABS: Array<{ id: Exclude<BrVendingCategory, 'REVIVE' | 'GEAR'>; label: string }> = [
  { id: 'SMG', label: 'SMG / Pist.' },
  { id: 'SG', label: 'Escopetas' },
  { id: 'AR', label: 'Rifles' },
  { id: 'SR', label: 'Tirador' },
];

const GEAR_ITEMS = BR_SHOP_ITEMS.filter((item) => item.category === 'GEAR');
const EQUIP_GEAR_ITEMS = GEAR_ITEMS.filter((item) => item.gearKind !== 'scope');
const SCOPE_GEAR_ITEMS = GEAR_ITEMS.filter((item) => item.gearKind === 'scope');

function getSlotBadgeClass(slotNumber: number): string {
  switch (slotNumber) {
    case 2:
      return 'bg-sky-400 text-slate-950';
    case 3:
      return 'bg-emerald-400 text-slate-950';
    case 4:
      return 'bg-rose-400 text-slate-950';
    default:
      return 'bg-amber-400 text-slate-950';
  }
}

function renderGearIcon(item: BrShopItemDef) {
  switch (item.gearKind) {
    case 'medkit':
      return <HeartPulse className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />;
    case 'gloo':
      return <Shield className="w-4 h-4 text-cyan-300 shrink-0" aria-hidden="true" />;
    case 'ammo':
      return <PackagePlus className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'vest':
    case 'helmet':
      return <Shield className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />;
    case 'repair_kit':
      return <Wrench className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />;
    case 'ep':
      return <Sparkles className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />;
    case 'uav':
      return <Radar className="w-4 h-4 text-rose-400 shrink-0" aria-hidden="true" />;
    case 'skill_charge':
      return <Zap className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />;
    case 'melee':
      return <Swords className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />;
    case 'scope': {
      const sc = item.scopeId ? SCOPES[item.scopeId] : null;
      return (
        <Crosshair
          className="w-4 h-4 shrink-0"
          style={{ color: sc?.color ?? '#38bdf8' }}
          aria-hidden="true"
        />
      );
    }
    default:
      return <ShoppingBag className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />;
  }
}

export function BrVendingModal({
  hud,
  equippedWeaponSkins = {},
  onBuy,
  onRevive,
  onClose,
}: BrVendingModalProps) {
  const vending = hud.brVending;
  const coins = vending?.coins ?? 0;
  const reviveCost = vending?.reviveCost ?? BR_REVIVE_COST;
  const fallenAllies = vending?.fallenAllies ?? [];
  const nearby = vending?.nearby ?? null;
  const hasActiveSkill = vending?.hasActiveSkill ?? false;

  const [activeTab, setActiveTab] = useState<BrShopTab>(() =>
    fallenAllies.length > 0 ? 'REVIVE' : 'SMG'
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 1900);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const handlePurchase = (item: BrShopItemDef) => {
    const res = onBuy(item.id);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const handleRevive = (botId: string) => {
    const res = onRevive(botId);
    setFeedback({ ok: res.ok, text: res.message });
  };

  const getGearState = (
    item: BrShopItemDef
  ): { statusText: string; disabled: boolean; owned: boolean } => {
    if (item.gearKind === 'medkit') {
      const full = hud.medkits >= BR_MAX_MEDKITS;
      return {
        statusText: `${hud.medkits}/${BR_MAX_MEDKITS}`,
        disabled: full || coins < item.price,
        owned: full,
      };
    }
    if (item.gearKind === 'gloo') {
      const full = hud.glooWalls >= BR_MAX_GLOO;
      return {
        statusText: `${hud.glooWalls}/${BR_MAX_GLOO}`,
        disabled: full || coins < item.price,
        owned: full,
      };
    }
    if (item.gearKind === 'ammo') {
      const hasGun = Boolean(hud.slots[0] || hud.slots[1]);
      if (!hasGun) {
        return { statusText: 'Sin arma equipada', disabled: true, owned: false };
      }
      return {
        statusText: item.subtitle ?? '+60 reserva',
        disabled: coins < item.price,
        owned: false,
      };
    }
    if (item.gearKind === 'vest') {
      const lvl = item.level ?? 2;
      const maxHp = item.amount ?? CLASH_VEST_MAX_HP[lvl] ?? 130;
      if (hud.vestLevel > lvl || (hud.vestLevel === lvl && hud.vestHp >= maxHp)) {
        return { statusText: 'Equipado', disabled: true, owned: true };
      }
      if (hud.vestLevel === lvl && hud.vestHp < maxHp) {
        return { statusText: `${hud.vestHp}/${maxHp}`, disabled: coins < item.price, owned: false };
      }
      return { statusText: item.subtitle ?? '', disabled: coins < item.price, owned: false };
    }
    if (item.gearKind === 'helmet') {
      const lvl = item.level ?? 2;
      if (hud.helmetLevel >= lvl) {
        return { statusText: 'Equipado', disabled: true, owned: true };
      }
      return { statusText: item.subtitle ?? '', disabled: coins < item.price, owned: false };
    }
    if (item.gearKind === 'repair_kit') {
      const maxHp = CLASH_VEST_MAX_HP[hud.vestLevel] ?? 0;
      if (hud.vestLevel <= 0) {
        return { statusText: 'Sin chaleco', disabled: true, owned: false };
      }
      if (hud.vestHp >= maxHp) {
        return { statusText: 'Intacto', disabled: true, owned: true };
      }
      return { statusText: `${hud.vestHp}/${maxHp}`, disabled: coins < item.price, owned: false };
    }
    if (item.gearKind === 'ep') {
      const full = hud.ep >= hud.maxEp;
      return {
        statusText: `${hud.ep}/${hud.maxEp} EP`,
        disabled: full || coins < item.price,
        owned: full,
      };
    }
    if (item.gearKind === 'uav') {
      return {
        statusText: item.subtitle ?? 'Marca 4 enemigos · 18s',
        disabled: coins < item.price,
        owned: false,
      };
    }
    if (item.gearKind === 'skill_charge') {
      if (!hasActiveSkill) {
        return { statusText: 'Sin habilidad activa', disabled: true, owned: false };
      }
      if (hud.skillCooldownLeft <= 0) {
        return { statusText: 'Lista', disabled: true, owned: true };
      }
      return {
        statusText: `${Math.ceil(hud.skillCooldownLeft)}s restantes`,
        disabled: coins < item.price,
        owned: false,
      };
    }
    if (item.gearKind === 'melee' && item.weaponId) {
      const owned = hud.slots[2]?.weaponId === item.weaponId;
      return {
        statusText: owned ? 'Equipada' : item.subtitle ?? '',
        disabled: owned || coins < item.price,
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
        disabled: coins < item.price,
        owned: false,
      };
    }
    return { statusText: item.subtitle ?? '', disabled: coins < item.price, owned: false };
  };

  const weaponTabForDesktop: Exclude<BrVendingCategory, 'REVIVE' | 'GEAR'> =
    activeTab === 'GEAR' || activeTab === 'REVIVE' || activeTab === 'SCOPES' ? 'SMG' : activeTab;
  const visibleWeapons = BR_SHOP_ITEMS.filter(
    (item) => item.category === weaponTabForDesktop && item.weaponId
  );

  const slot0Name = hud.slots[0] ? WEAPONS[hud.slots[0].weaponId]?.name : 'Vacío';
  const slot1Name = hud.slots[1] ? WEAPONS[hud.slots[1].weaponId]?.name : 'Vacío';
  const slot0Scope = hud.slots[0] ? resolveSlotScope(hud.slots[0]) : null;
  const slot1Scope = hud.slots[1] ? resolveSlotScope(hud.slots[1]) : null;
  const meleeName = hud.slots[2] ? WEAPONS[hud.slots[2].weaponId]?.name : 'Puños';
  const vestMaxHp = CLASH_VEST_MAX_HP[hud.vestLevel] ?? 0;

  const renderGearRow = (item: BrShopItemDef, compact: boolean) => {
    const st = getGearState(item);
    const canAfford = coins >= item.price;
    return (
      <button
        key={item.id}
        type="button"
        disabled={st.disabled}
        onClick={() => handlePurchase(item)}
        className={`w-full ${
          compact ? 'min-h-[46px] px-2.5 py-1.5' : 'min-h-[54px] px-3 py-2'
        } rounded-sm border text-left flex items-center justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          st.owned
            ? 'bg-emerald-950/35 border-emerald-500/40 text-emerald-200 cursor-default'
            : st.disabled
              ? 'bg-white/[0.025] border-white/8 text-slate-500 cursor-not-allowed'
              : 'bg-[#0c1322] border-white/12 hover:border-amber-400/75 hover:bg-[#131e36] text-white'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {renderGearIcon(item)}
          <div className="min-w-0 leading-tight">
            <div className="text-xs font-display font-bold truncate">{item.name}</div>
            <div className="text-[11px] font-mono-hud text-slate-400 truncate tabular-nums">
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
          {st.owned ? <Check className="w-4 h-4" aria-label="Disponible" /> : `$${item.price}`}
        </span>
      </button>
    );
  };

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      className="absolute inset-0 z-40 pointer-events-auto bg-[#04070e]/70 flex items-center justify-center p-3 select-none"
      role="dialog"
      aria-modal="true"
      aria-label={`Tienda ${nearby?.name ?? 'Battle Royale'}`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[600px] max-w-[92%] h-[420px] max-h-[82%] min-h-0 shrink-0 bg-[#080d18]/96 border border-amber-400/45 rounded-sm shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 border-b border-white/12 flex items-center justify-between gap-2 bg-[#0b1222] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <div className="min-w-0 leading-tight">
              <h2 className="font-display font-bold text-sm sm:text-base text-white tracking-wide truncate">
                Tienda · {nearby?.name ?? 'Bermuda'}
              </h2>
              <p className="text-xs font-mono-hud text-slate-400 truncate tabular-nums">
                Battle Royale · {nearby ? `${nearby.distance.toFixed(1)} m` : 'En rango'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <div className="text-right leading-tight">
                <div className="text-[11px] font-mono-hud text-slate-400">Monedas FF</div>
                <div className="text-base sm:text-lg font-mono-hud font-bold text-amber-300 tabular-nums">
                  ${coins.toLocaleString('es-ES')}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="h-8 px-2.5 rounded-sm bg-red-600/85 hover:bg-red-500 border border-red-300/60 text-white font-display font-bold text-xs flex items-center gap-1 shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              aria-label="Cerrar tienda"
              title="Cerrar tienda (B)"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Active Loadout Strip */}
        <div className="px-4 sm:px-5 py-2 border-b border-white/10 bg-[#060a13] flex items-center justify-between gap-3 overflow-x-auto text-xs font-mono-hud text-slate-300 shrink-0">
          <div className="flex items-center gap-2 whitespace-nowrap tabular-nums">
            <span className="text-slate-500">1:</span>
            <span className={hud.slots[0] ? 'text-white font-semibold' : 'text-slate-500'}>
              {slot0Name}
            </span>
            {slot0Scope && slot0Scope !== 'red_dot' && (
              <span className="font-bold" style={{ color: SCOPES[slot0Scope].color }}>
                [{SCOPES[slot0Scope].shortName}]
              </span>
            )}
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className="text-slate-500">2:</span>
            <span className={hud.slots[1] ? 'text-white font-semibold' : 'text-slate-500'}>
              {slot1Name}
            </span>
            {slot1Scope && slot1Scope !== 'red_dot' && (
              <span className="font-bold" style={{ color: SCOPES[slot1Scope].color }}>
                [{SCOPES[slot1Scope].shortName}]
              </span>
            )}
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className="text-slate-500">3:</span>
            <span className="text-slate-200">{meleeName}</span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className="text-sky-300">
              Chaleco Nv.{hud.vestLevel}
              {hud.vestLevel > 0 ? ` (${hud.vestHp}/${vestMaxHp})` : ''}
            </span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className="text-sky-300">Casco Nv.{hud.helmetLevel}</span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className="text-emerald-300">Botiquín {hud.medkits}</span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className="text-cyan-300">Gloo {hud.glooWalls}</span>
            <span className="text-white/20" aria-hidden="true">·</span>
            <span className="text-amber-300">EP {hud.ep}</span>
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

        {/* Quick-Revive Bar when browsing other tabs */}
        {fallenAllies.length > 0 && activeTab !== 'REVIVE' && (
          <div className="px-4 sm:px-5 py-2 border-b border-sky-400/25 bg-sky-950/35 flex items-center justify-between gap-3 text-xs shrink-0">
            <div className="flex items-center gap-2 text-sky-200 min-w-0">
              <UserPlus className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
              <span className="truncate font-medium tabular-nums">
                {fallenAllies.length === 1
                  ? `${fallenAllies[0].name} necesita ser revivido`
                  : `${fallenAllies.length} compañeros necesitan ser revividos`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('REVIVE')}
              className="min-h-[34px] px-3 rounded-sm bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-xs whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
            >
              Ir a revivir
            </button>
          </div>
        )}

        {/* Main Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[1fr_220px] overflow-hidden">
          {/* Left: Revive & Weapons */}
          <div className="flex flex-col min-h-0 md:border-r border-white/10">
            <div className="px-3 sm:px-4 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('REVIVE')}
                className={`min-h-[38px] px-3 rounded-sm text-xs font-display font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors border tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  activeTab === 'REVIVE'
                    ? 'bg-sky-500 text-slate-950 border-sky-300'
                    : fallenAllies.length > 0
                      ? 'bg-sky-950/50 text-sky-200 border-sky-400/50 hover:bg-sky-900/60'
                      : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12 hover:text-white'
                }`}
              >
                {fallenAllies.length > 0 ? `Revivir (${fallenAllies.length})` : 'Revivir'}
              </button>

              {WEAPON_TABS.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[38px] px-3 rounded-sm text-xs font-display font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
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
                className={`min-h-[38px] px-3 rounded-sm text-xs font-display font-bold tracking-wide whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  activeTab === 'SCOPES'
                    ? 'bg-sky-500 text-slate-950 border-sky-300'
                    : 'bg-sky-950/35 text-sky-200 border-sky-400/35 hover:bg-sky-900/50 hover:text-white'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                Miras
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('GEAR')}
                className={`md:hidden min-h-[38px] px-3 rounded-sm text-xs font-display font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  activeTab === 'GEAR'
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/12 hover:text-white'
                }`}
              >
                Objetos
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {activeTab === 'REVIVE' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
                    <div>
                      <h3 className="font-display font-bold text-sm text-white">
                        Tarjeta de revivir
                      </h3>
                      <p className="text-xs text-slate-400">
                        Devuelve a la partida a un amigo caído o eliminado con equipamiento básico.
                      </p>
                    </div>
                    <span className="text-sm font-mono-hud font-bold text-amber-300 tabular-nums shrink-0">
                      ${reviveCost}
                    </span>
                  </div>

                  {hud.brTeamSize === 'solo' ? (
                    <div className="py-10 px-4 text-center border border-white/10 rounded-sm bg-[#0b1220]">
                      <p className="text-sm font-medium text-slate-200">
                        En modo Solo no hay amigos para revivir.
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        Juega en Dúo o Escuadra con tus amigos para traerlos de vuelta desde cualquier tienda.
                      </p>
                    </div>
                  ) : fallenAllies.length === 0 ? (
                    <div className="py-10 px-4 text-center border border-white/10 rounded-sm bg-[#0b1220]">
                      <p className="text-sm font-medium text-slate-200">
                        Todos tus amigos siguen en pie.
                      </p>
                      <p className="text-xs text-slate-400 mt-1 tabular-nums">
                        Cuando alguno sea derribado o eliminado, podrás revivirlo aquí por ${reviveCost} monedas.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {fallenAllies.map((ally) => {
                        const canAfford = coins >= reviveCost;
                        return (
                          <div
                            key={ally.id}
                            className="px-3.5 py-3 rounded-sm border border-white/12 bg-[#0e1628] flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-[2px] text-xs font-mono-hud font-bold flex items-center justify-center shrink-0 tabular-nums ${getSlotBadgeClass(
                                  ally.slotNumber
                                )}`}
                              >
                                {ally.slotNumber}
                              </span>
                              <div className="min-w-0 leading-tight">
                                <div className="font-display font-bold text-sm text-white truncate">
                                  {ally.name}
                                </div>
                                <div className="text-xs font-mono-hud text-slate-400 truncate">
                                  {ally.knocked
                                    ? 'Derribado · Vuelve en pie al instante'
                                    : 'Eliminado · Regresa en paracaídas'}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={!canAfford}
                              onClick={() => handleRevive(ally.id)}
                              className={`min-h-[40px] px-4 rounded-sm font-display font-bold text-xs tracking-wide whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
                                canAfford
                                  ? 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                                  : 'bg-white/[0.04] border border-white/10 text-slate-500 cursor-not-allowed'
                              }`}
                            >
                              <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Revivir · ${reviveCost}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'SCOPES' && (
                <div className="space-y-3">
                  <div className="pb-2 border-b border-white/10">
                    <h3 className="font-display font-bold text-sm text-white">Miras tácticas</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Se equipan directo en tu arma compatible o se guardan en tu mochila de Miras.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {SCOPE_GEAR_ITEMS.map((item) => renderGearRow(item, false))}
                  </div>
                </div>
              )}

              {activeTab === 'GEAR' && (
                <div className="space-y-3 md:hidden">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {EQUIP_GEAR_ITEMS.map((item) => renderGearRow(item, false))}
                  </div>
                  <div className="pt-2 border-t border-white/10">
                    <div className="text-[11px] font-mono-hud uppercase tracking-wider text-sky-300 mb-2">
                      Miras
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {SCOPE_GEAR_ITEMS.map((item) => renderGearRow(item, false))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab !== 'REVIVE' && activeTab !== 'SCOPES' && (
                <div
                  className={`${
                    activeTab === 'GEAR' ? 'hidden md:grid' : 'grid'
                  } grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5`}
                >
                  {visibleWeapons.map((item) => {
                    const wid = item.weaponId!;
                    const w = WEAPONS[wid];
                    if (!w) return null;
                    const equipped =
                      hud.slots[0]?.weaponId === wid || hud.slots[1]?.weaponId === wid;
                    const canAfford = coins >= item.price;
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
                        className={`p-3 rounded-sm border text-left flex flex-col justify-between gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          equipped
                            ? 'bg-emerald-950/35 border-emerald-500/50 cursor-default'
                            : canAfford
                              ? 'bg-[#0e1628] border-white/12 hover:border-amber-400/75 hover:bg-[#141f38]'
                              : 'bg-white/[0.025] border-white/8 opacity-65 cursor-not-allowed'
                        }`}
                      >
                        <div className="min-w-0 leading-tight">
                          <div className="flex items-center gap-1.5">
                            <Crosshair
                              className="w-3.5 h-3.5 text-amber-400/80 shrink-0"
                              aria-hidden="true"
                            />
                            <span className="font-display font-bold text-sm text-white truncate">
                              {eqSkin ? eqSkin.name : item.name}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-hud text-slate-400 mt-1 tabular-nums">
                            Daño {dmgLabel} · {rpm} RPM · Carg. {w.magSize}
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-white/8 text-xs font-mono-hud">
                          <span className="text-slate-400 tabular-nums">
                            {(() => {
                              const defScope = getDefaultScopeForWeapon(w.id);
                              return defScope ? `Mira ${SCOPES[defScope].zoomLabel}` : `${w.range} m`;
                            })()}
                          </span>
                          {equipped ? (
                            <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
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
              )}
            </div>
          </div>

          {/* Right: Dedicated Gear & Consumables Column (desktop / tablet) */}
          <div className="hidden md:flex flex-col min-h-0 bg-[#060b14]">
            <div className="px-4 py-2.5 border-b border-white/10 text-xs font-display font-bold text-amber-300 shrink-0">
              Objetos y equipamiento
            </div>
            <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
              <div className="px-1 pt-0.5 text-[10px] font-mono-hud uppercase tracking-wider text-sky-300">
                Miras
              </div>
              {SCOPE_GEAR_ITEMS.map((item) => renderGearRow(item, true))}
              <div className="px-1 pt-2 text-[10px] font-mono-hud uppercase tracking-wider text-amber-300/85">
                Equipo y consumibles
              </div>
              {EQUIP_GEAR_ITEMS.map((item) => renderGearRow(item, true))}
            </div>
          </div>
        </div>

        {/* Footer Tip */}
        <div className="px-4 sm:px-5 py-2 border-t border-white/10 bg-[#0b1222] flex items-center justify-between gap-2 text-[11px] font-mono-hud text-slate-400 shrink-0">
          <span className="truncate">
            Recoge monedas por toda la isla · Pulsa B o Escape para cerrar la tienda
          </span>
          <span className="hidden sm:inline text-slate-400 whitespace-nowrap shrink-0 tabular-nums">
            Baja +$200 · Asist. +$100
          </span>
        </div>
      </div>
    </div>
  );
}
