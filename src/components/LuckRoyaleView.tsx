import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Check,
  Coins,
  Crosshair,
  Diamond,
  Feather,
  Flame,
  HelpCircle,
  Lock,
  Package,
  Shield,
  Sparkles,
  Ticket,
  X,
} from 'lucide-react';
import { getRankInfo } from '../game/constants';
import { soundEngine } from '../game/audio';
import { PlayerProfile, WeaponId } from '../game/types';

export interface LuckPrize {
  id: string;
  name: string;
  tier: 'legendary' | 'epic' | 'rare';
  gridPos: string; // CSS grid placement
  perimeterOrder: number;
  tag?: string;
  countLabel?: string;
  rewardGold?: number;
  rewardWeapon?: WeaponId;
  rewardSkinId?: string;
  unlockWings?: boolean;
}

const RULETA_PRIZES: LuckPrize[] = [
  {
    id: 'ascenso_emote',
    name: 'Ascenso Angelical',
    tier: 'legendary',
    gridPos: 'col-start-1 row-start-1',
    perimeterOrder: 0,
    tag: 'Emote + Alas',
    unlockWings: true,
  },
  {
    id: 'alas_celestiales',
    name: 'Alas Celestiales',
    tier: 'legendary',
    gridPos: 'col-start-2 row-start-1',
    perimeterOrder: 1,
    tag: 'Alas',
    unlockWings: true,
  },
  {
    id: 'caja_elite',
    name: 'AK-47 Flama Verde',
    tier: 'legendary',
    gridPos: 'col-start-3 row-start-1',
    perimeterOrder: 2,
    tag: 'Skin',
    rewardGold: 450,
    rewardWeapon: 'ak47',
    rewardSkinId: 'skin_ak47_flama',
  },
  {
    id: 'paracaidas_dragon',
    name: 'Paracaídas Dragón',
    tier: 'epic',
    gridPos: 'col-start-4 row-start-1',
    perimeterOrder: 3,
    tag: '300 Oro',
    rewardGold: 300,
  },
  {
    id: 'mp40_neon',
    name: 'MP40 Neón',
    tier: 'epic',
    gridPos: 'col-start-1 row-start-2',
    perimeterOrder: 9,
    tag: 'Skin',
    rewardWeapon: 'mp40',
    rewardSkinId: 'skin_mp40_neon',
  },
  {
    id: 'tabla_cosmo',
    name: 'Tabla Cósmica',
    tier: 'epic',
    gridPos: 'col-start-4 row-start-2',
    perimeterOrder: 4,
    tag: '350 Oro',
    rewardGold: 350,
  },
  {
    id: 'm1887_cobalto',
    name: 'M1887 Cobalto',
    tier: 'epic',
    gridPos: 'col-start-1 row-start-3',
    perimeterOrder: 8,
    tag: 'Skin',
    rewardWeapon: 'm1887',
    rewardSkinId: 'skin_m1887_cobalto',
  },
  {
    id: 'orb_5',
    name: 'Orbe Verde',
    tier: 'rare',
    gridPos: 'col-start-2 row-start-3',
    perimeterOrder: 7,
    countLabel: 'x5',
    rewardGold: 200,
  },
  {
    id: 'crate_5',
    name: 'Caja Misteriosa',
    tier: 'rare',
    gridPos: 'col-start-3 row-start-3',
    perimeterOrder: 6,
    countLabel: 'x5',
    rewardGold: 200,
  },
  {
    id: 'tickets_2',
    name: 'Tickets Oro',
    tier: 'legendary',
    gridPos: 'col-start-4 row-start-3',
    perimeterOrder: 5,
    countLabel: 'x2',
    tag: '500 Oro',
    rewardGold: 500,
  },
];

const SPIN_COSTS = [9, 19, 49, 99, 199, 299, 499, 799];

const EVENT_BANNERS = [
  { id: 'm1014', title: 'M1014', sub: 'DRAGÓN FLAMA VERDE', bg: 'from-emerald-700 to-lime-900', accent: 'border-lime-400/70' },
  { id: 'angelical', title: 'ASCENSO', sub: 'ANGELICAL', bg: 'from-sky-500 to-indigo-800', accent: 'border-cyan-300' },
  { id: 'duo', title: 'DÚO', sub: 'CÓSMICO', bg: 'from-teal-700 to-emerald-950', accent: 'border-teal-400/60' },
  { id: 'suerte', title: 'CHICA DE', sub: 'LA SUERTE', bg: 'from-purple-700 to-slate-900', accent: 'border-purple-400/60' },
  { id: 'trueno', title: 'FUERZA', sub: 'DE TRUENO', bg: 'from-blue-600 to-indigo-950', accent: 'border-sky-400/60' },
  { id: 'boveda', title: 'BÓVEDA', sub: 'DORADA', bg: 'from-amber-600 to-stone-900', accent: 'border-amber-400/70' },
];

interface LuckRoyaleViewProps {
  profile: PlayerProfile;
  isLandscapeLayout: boolean;
  rotated90: boolean;
  onRotateCharacter: (dx: number) => void;
  onDiamondSpin: (costDiamonds: number, prize: LuckPrize) => void;
  onClose: () => void;
}

function describePrizeReward(p: LuckPrize): string {
  if (p.id === 'ascenso_emote') return 'Desbloquea Emote exclusivo + Alas Angelicales';
  if (p.unlockWings) return 'Desbloquea Alas equipables en lobby y partida';
  if (p.rewardSkinId && p.rewardGold) return `Desbloquea Skin de arma + ${p.rewardGold} Oro`;
  if (p.rewardSkinId) return 'Desbloquea Skin exclusiva de arma';
  if (p.rewardGold) return `Otorga +${p.rewardGold} Oro`;
  return 'Premio especial de Ruleta Mágica';
}

export function LuckRoyaleView({
  profile,
  isLandscapeLayout,
  rotated90,
  onRotateCharacter,
  onDiamondSpin,
  onClose,
}: LuckRoyaleViewProps) {
  const [selectedBanner, setSelectedBanner] = useState('angelical');
  const [spinning, setSpinning] = useState(false);
  const [highlightOrder, setHighlightOrder] = useState<number | null>(null);
  const [wonBanner, setWonBanner] = useState<LuckPrize | null>(null);
  const [inspectedPrize, setInspectedPrize] = useState<LuckPrize | null>(null);
  const timerRef = useRef<number | null>(null);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const obtainedIds = useMemo(() => profile.luckObtainedIds ?? [], [profile.luckObtainedIds]);
  const eliminatedIds = useMemo(
    () => (profile.luckEliminatedIds?.length ? profile.luckEliminatedIds : ['orb_5', 'crate_5']),
    [profile.luckEliminatedIds]
  );

  const winnablePrizes = useMemo(
    () =>
      RULETA_PRIZES.filter((p) => !eliminatedIds.includes(p.id)).sort(
        (a, b) => a.perimeterOrder - b.perimeterOrder
      ),
    [eliminatedIds]
  );

  const availablePrizes = useMemo(
    () => winnablePrizes.filter((p) => !obtainedIds.includes(p.id)),
    [winnablePrizes, obtainedIds]
  );

  const wonCount = winnablePrizes.length - availablePrizes.length;
  const spinIndex = Math.min(wonCount, SPIN_COSTS.length - 1);
  const spinCost = SPIN_COSTS[spinIndex];
  const allCollected = availablePrizes.length === 0;
  const canAfford = profile.diamonds >= spinCost;
  const rank = getRankInfo(profile.rankPoints);

  const renderPrizeVisual = (p: LuckPrize, compact = false) => {
    const cls = compact ? 'w-5 h-5 shrink-0' : 'w-6 h-6 sm:w-7 sm:h-7';
    switch (p.id) {
      case 'ascenso_emote':
        return <Sparkles className={`${cls} text-amber-200 drop-shadow`} />;
      case 'alas_celestiales':
        return <Feather className={`${cls} text-amber-100 drop-shadow`} />;
      case 'caja_elite':
        return <Flame className={`${cls} text-lime-300 drop-shadow`} />;
      case 'crate_5':
        return <Box className={`${cls} text-purple-200`} />;
      case 'paracaidas_dragon':
        return <Shield className={`${cls} text-rose-200`} />;
      case 'mp40_neon':
      case 'm1887_cobalto':
        return <Crosshair className={`${cls} text-sky-200`} />;
      case 'tabla_cosmo':
        return <Flame className={`${cls} text-amber-300`} />;
      case 'tickets_2':
        return <Ticket className={`${cls} text-yellow-200`} />;
      default:
        return <Package className={`${cls} text-emerald-200`} />;
    }
  };

  const handleStartSpin = () => {
    if (spinning || allCollected || !canAfford) return;
    soundEngine.unlock();
    setWonBanner(null);
    setInspectedPrize(null);
    setSpinning(true);

    const picked = availablePrizes[Math.floor(Math.random() * availablePrizes.length)];
    const stepsPool = availablePrizes.map((p) => p.perimeterOrder);
    const totalTicks = 14 + Math.floor(Math.random() * 5);
    const targetTickIndex = stepsPool.indexOf(picked.perimeterOrder);

    let tick = 0;
    const step = () => {
      const idx = tick % stepsPool.length;
      setHighlightOrder(stepsPool[idx]);
      soundEngine.playPickup();

      if (tick >= totalTicks && idx === targetTickIndex) {
        setSpinning(false);
        setWonBanner(picked);
        onDiamondSpin(spinCost, picked);
        return;
      }
      tick++;
      const progress = tick / (totalTicks + stepsPool.length);
      const delay = 55 + progress * 120;
      timerRef.current = window.setTimeout(step, delay);
    };

    step();
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const rawDx = e.clientX - dragRef.current.lastX;
    const rawDy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    onRotateCharacter(rotated90 ? rawDy : rawDx);
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  return (
    <div className="absolute inset-0 z-30 pointer-events-none flex flex-col justify-between overflow-hidden select-none bg-gradient-to-r from-[#090714]/88 via-[#140d28]/58 to-transparent">
      {/* Transparent drag surface on the right half to spin 3D winged character */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="absolute inset-0 pointer-events-auto cursor-grab active:cursor-grabbing"
      />

      {/* TOP BAR */}
      <header className="relative z-10 pointer-events-auto flex items-center justify-between gap-2 px-2.5 sm:px-4 pt-2">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="flex items-center gap-2 pr-2.5 bg-[#0e121e]/92 border border-white/15 rounded-sm">
            <div className="w-8 h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-sky-500 to-indigo-800 flex items-center justify-center font-display font-black text-white text-xs shrink-0">
              Nv.{profile.level}
            </div>
            <div className="py-0.5 min-w-0">
              <div className="flex items-center gap-1 text-xs font-display font-bold text-white">
                <span className="truncate max-w-[96px]">{profile.nickname}</span>
              </div>
              <div style={{ color: rank.color }} className="text-[10px] font-mono-hud font-bold uppercase">
                {rank.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="flex items-center gap-1 px-2 py-1 bg-[#0e121e]/90 border border-white/15 rounded-sm text-xs font-mono-hud text-slate-300">
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{profile.gold.toLocaleString('es-ES')}</span>
            </div>
            <div className="flex items-center gap-1 px-2.5 py-1 bg-[#0e121e]/95 border border-sky-400/60 rounded-sm text-xs font-mono-hud text-white shadow-[0_0_12px_rgba(56,189,248,0.28)]">
              <Diamond className="w-3.5 h-3.5 text-sky-400 fill-sky-400 shrink-0" />
              <span className="font-bold text-sky-200">{profile.diamonds.toLocaleString('es-ES')}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-display font-bold tracking-wider text-white">
            <HelpCircle className="w-4 h-4 text-amber-400" />
            <span>LUCK ROYALE</span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-sm bg-[#0e121e]/90 hover:bg-rose-600/80 border border-white/20 flex items-center justify-center text-white transition-colors"
            aria-label="Cerrar Luck Royale"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* MAIN CONTENT: Left Event Strip + Ruleta Mágica 4x3 Grid + Right 3D Preview */}
      <div className="relative z-10 flex-1 flex items-center gap-2 sm:gap-4 px-2 sm:px-4 py-1.5 overflow-y-auto">
        {/* Left Event Banner Column */}
        {isLandscapeLayout && (
          <aside className="pointer-events-auto hidden sm:flex flex-col gap-1.5 w-[124px] shrink-0 my-auto">
            {EVENT_BANNERS.map((b) => {
              const active = selectedBanner === b.id;
              return (
                <button
                  key={b.id}
                  onClick={() => setSelectedBanner(b.id)}
                  className={`relative px-2 py-2 rounded-sm border text-left bg-gradient-to-r ${b.bg} transition-all ${
                    active
                      ? 'border-cyan-300 ring-1 ring-cyan-300 scale-[1.03] shadow-lg'
                      : `${b.accent} opacity-80 hover:opacity-100`
                  }`}
                >
                  <div className="font-display font-black italic text-[11px] leading-none text-white">
                    {b.title}
                  </div>
                  <div className="font-display font-bold text-[10px] leading-tight text-amber-200 mt-0.5">
                    {b.sub}
                  </div>
                </button>
              );
            })}
          </aside>
        )}

        {/* Center-Left Ruleta Mágica Board */}
        <div
          className={`pointer-events-auto flex flex-col gap-1.5 ${
            isLandscapeLayout ? 'w-[340px] sm:w-[400px]' : 'w-full max-w-[390px] mx-auto'
          }`}
        >
          {/* Board Title Row */}
          <div className="flex items-end justify-between px-0.5">
            <div>
              <h2 className="font-display font-black italic text-lg sm:text-xl tracking-wide text-white drop-shadow">
                RULETA <span className="text-sky-300">MÁGICA</span>
              </h2>
            </div>
            <span className="text-[11px] font-mono-hud text-amber-300 font-bold">
              {wonCount}/{winnablePrizes.length} ganados
            </span>
          </div>

          {/* 4x3 Perimeter Ruleta Grid (Tap any tile to inspect what it gives) */}
          <div className="grid grid-cols-4 grid-rows-3 gap-1.5 p-2 rounded-sm bg-[#0c0a1a]/92 border border-purple-500/45 shadow-2xl">
            {RULETA_PRIZES.map((prize) => {
              const isEliminated = eliminatedIds.includes(prize.id);
              const isObtained = obtainedIds.includes(prize.id);
              const isHighlighted = highlightOrder === prize.perimeterOrder;
              const isInspected = inspectedPrize?.id === prize.id;

              const cellBg =
                prize.tier === 'legendary'
                  ? 'from-[#78490b] via-[#b4690e] to-[#452404] border-amber-400/75'
                  : prize.tier === 'epic'
                    ? 'from-[#3b1d5e] via-[#271547] to-[#170c2b] border-purple-400/55'
                    : 'from-[#18294d] via-[#131d36] to-[#0b1020] border-sky-400/45';

              return (
                <button
                  key={prize.id}
                  type="button"
                  onClick={() =>
                    setInspectedPrize((prev) => (prev?.id === prize.id ? null : prize))
                  }
                  className={`${prize.gridPos} relative h-[68px] sm:h-[78px] rounded-sm border bg-gradient-to-b ${cellBg} flex flex-col items-center justify-between p-1 overflow-hidden transition-all text-left cursor-pointer ${
                    isHighlighted
                      ? 'ring-2 ring-yellow-300 brightness-125 scale-[1.04] z-10'
                      : isInspected
                        ? 'ring-2 ring-sky-300 brightness-110 z-10'
                        : 'hover:brightness-110'
                  } ${isEliminated ? 'opacity-60' : ''}`}
                >
                  <div className="w-full flex items-center justify-between gap-0.5">
                    {isObtained && !isEliminated ? (
                      <span className="text-[7px] font-display font-bold tracking-wider text-emerald-200 bg-emerald-700/90 px-1 rounded-sm">
                        GANADO
                      </span>
                    ) : isEliminated ? (
                      <span className="text-[7px] font-display font-bold tracking-wider text-slate-300 bg-black/75 px-1 rounded-sm">
                        EXCLUIDO
                      </span>
                    ) : (
                      <span />
                    )}

                    {(prize.tag || prize.countLabel) && (
                      <span className="text-[7px] font-mono-hud text-amber-200 bg-black/55 px-1 rounded-sm shrink-0">
                        {prize.tag ?? prize.countLabel}
                      </span>
                    )}
                  </div>

                  <div className="my-auto">{renderPrizeVisual(prize)}</div>

                  <span className="text-[8px] sm:text-[9px] font-semibold text-center text-white leading-[1.1] line-clamp-2 w-full">
                    {prize.name}
                  </span>
                </button>
              );
            })}

            {/* Center 2x1 GIRAR Button (Locked when all prizes obtained, no reset allowed) */}
            <div className="col-start-2 col-span-2 row-start-2 flex flex-col items-center justify-center gap-1 px-2 py-1 rounded-sm bg-[#161026]/95 border border-white/15">
              {allCollected ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-0.5 text-center">
                  <div className="flex items-center gap-1 text-emerald-300 font-display font-black text-[11px] sm:text-xs tracking-wide">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>COMPLETADO</span>
                  </div>
                  <div className="flex items-center gap-1 text-[9px] font-mono-hud text-slate-300">
                    <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                    <span>Sin reinicio</span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-1.5 text-xs sm:text-sm font-mono-hud font-bold text-white">
                    <Diamond className="w-3.5 h-3.5 text-sky-400 fill-sky-400" />
                    <span className={canAfford ? 'text-sky-200' : 'text-rose-400'}>{spinCost}</span>
                  </div>

                  <button
                    onClick={handleStartSpin}
                    disabled={spinning || !canAfford}
                    className={`w-full h-8 sm:h-9 rounded-sm font-display font-black tracking-wider text-xs sm:text-sm transition-all ${
                      spinning
                        ? 'bg-amber-600/60 text-slate-950 cursor-wait'
                        : canAfford
                          ? 'bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 hover:brightness-110 active:scale-[0.97] text-slate-950 shadow-[0_0_16px_rgba(245,158,11,0.5)]'
                          : 'bg-slate-700/80 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {spinning ? 'GIRANDO...' : canAfford ? 'GIRAR' : 'SIN DIAMANTES'}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Selected Prize Inspection Card (shown directly when tapping an item on the roulette) */}
          {inspectedPrize && (
            <div className="px-2.5 py-2 rounded-sm bg-[#0d1222]/95 border border-sky-400/60 shadow-xl flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-sm bg-black/50 border border-white/15 flex items-center justify-center shrink-0">
                  {renderPrizeVisual(inspectedPrize, true)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-display font-bold text-xs text-white truncate">
                      {inspectedPrize.name}
                    </span>
                    <span className="text-[9px] font-mono-hud uppercase px-1 rounded-sm bg-white/10 text-amber-300 shrink-0">
                      {inspectedPrize.tier === 'legendary'
                        ? 'Legendario'
                        : inspectedPrize.tier === 'epic'
                          ? 'Épico'
                          : 'Raro'}
                    </span>
                  </div>
                  <div className="text-[10px] text-sky-200 truncate">
                    {describePrizeReward(inspectedPrize)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className={`text-[9px] font-mono-hud font-bold px-1.5 py-0.5 rounded-sm ${
                    eliminatedIds.includes(inspectedPrize.id)
                      ? 'bg-slate-700/80 text-slate-300'
                      : obtainedIds.includes(inspectedPrize.id)
                        ? 'bg-emerald-500/25 text-emerald-300'
                        : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {eliminatedIds.includes(inspectedPrize.id)
                    ? 'EXCLUIDO'
                    : obtainedIds.includes(inspectedPrize.id)
                      ? 'OBTENIDO'
                      : 'DISPONIBLE'}
                </span>
                <button
                  type="button"
                  onClick={() => setInspectedPrize(null)}
                  className="w-6 h-6 rounded-sm bg-white/10 hover:bg-white/20 flex items-center justify-center text-slate-300"
                  aria-label="Cerrar detalle del premio"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Caption + Prize Won Toast */}
          <p className="text-[9px] sm:text-[10px] font-semibold tracking-wide text-slate-300 leading-snug text-center uppercase">
            {allCollected
              ? 'YA OBTUVISTE TODOS LOS PREMIOS DE ESTA RULETA. NO SE PUEDE REINICIAR.'
              : 'TOCA CUALQUIER PREMIO PARA VER QUÉ OTORGA. LOS PREMIOS OBTENIDOS NO SE REPITEN.'}
          </p>

          {wonBanner && (
            <div className="px-3 py-1.5 rounded-sm bg-amber-500/20 border border-amber-400 text-xs font-semibold text-amber-200 flex items-center justify-between">
              <span>¡Obtuviste: {wonBanner.name}!</span>
              <span className="font-mono-hud text-[11px] text-white">
                {wonBanner.unlockWings
                  ? 'Alas equipadas'
                  : wonBanner.rewardWeapon
                    ? 'Arma equipada'
                    : `+${wonBanner.rewardGold ?? 250} Oro`}
              </span>
            </div>
          )}
        </div>

        {/* Right Side Floating Tag ("Ascenso angelical") */}
        {isLandscapeLayout && (
          <div className="hidden sm:flex flex-col justify-end h-full pb-12 ml-2 pointer-events-none">
            <div className="px-3 py-1.5 rounded-sm bg-[#0b0e18]/88 border-l-4 border-amber-400 shadow-lg">
              <div className="flex items-center gap-1.5">
                <Feather className="w-3.5 h-3.5 text-amber-300" />
                <span className="font-display font-bold text-xs text-white">Ascenso angelical</span>
              </div>
              <div className="text-[10px] text-amber-300/90 font-mono-hud">Solo con Diamantes</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

