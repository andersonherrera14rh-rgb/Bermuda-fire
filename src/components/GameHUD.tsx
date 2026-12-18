import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Backpack,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  Eye,
  Feather,
  HeartPulse,
  LogOut,
  Moon,
  Plane,
  Play,
  RotateCw,
  Settings,
  Shield,
  ShieldAlert,
  ShoppingBag,
  Skull,
  Smile,
  Sparkles,
  Sun,
  Trash2,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  BR_TEAM_SIZE_META,
  canEquipScope,
  DEFAULT_HUD_LAYOUT,
  DEFAULT_KEYBINDS,
  DEFAULT_PROFILE,
  EMOTE_DEFS,
  EQUIPPABLE_WEAPONS,
  getCompatibleScopes,
  getDefaultScopeForWeapon,
  getScopeCompatHint,
  LOOTABLE_SCOPES,
  resolveSlotScope,
  SCOPE_BAG_MAX,
  SCOPES,
  SKILLS_CATALOG,
  WEAPON_SKINS,
  WEAPONS,
} from '../game/constants';
import { BattleRoyaleEngine } from '../game/engine';
import { getEvoLevelForSkin, getEvoSkinForEmote, hasUnlockedEmote } from '../game/evoWeapons';
import {
  CharacterId,
  EmoteId,
  EquippedWeaponSkins,
  FloatingDamage,
  GameSettings,
  HudControlId,
  HudSnapshot,
  MapId,
  PlayerBadgesState,
  ScopeId,
  SkillLoadout,
  WeaponCategory,
  WeaponId,
} from '../game/types';
import { BrVendingModal } from './BrVendingModal';
import { ClashShopModal } from './ClashShopModal';
import { Minimap } from './Minimap';
import { PlayerBadges } from './PlayerBadges';
import { EvoHoloSightOverlay, EvoKillBanner } from './EvoHoloSightOverlay';
import { ScopeOverlay } from './ScopeOverlay';
import { SniperScopeOverlay } from './SniperScopeOverlay';
import { formatKeyCode } from './SettingsModal';

interface GameHUDProps {
  hud: HudSnapshot;
  playerName: string;
  playerAvatarUrl?: string;
  playerBadges?: PlayerBadgesState | null;
  selectedChar: CharacterId;
  skillLoadout?: SkillLoadout;
  rankPoints: number;
  clashStars?: number;
  hasAscensoEmote?: boolean;
  ownedEmotes?: EmoteId[];
  equippedEmotes?: EmoteId[];
  ownedWeaponSkinIds?: string[];
  equippedWeaponSkins?: EquippedWeaponSkins;
  evoLevels?: Record<string, number>;
  mapId?: MapId;
  settings: GameSettings;
  isLandscapeLayout: boolean;
  rotated90: boolean;
  floatingDamages: FloatingDamage[];
  engineRef: React.RefObject<BattleRoyaleEngine | null>;
  onOpenSettings: () => void;
  onEquipWeapon: (slot: 0 | 1, id: WeaponId) => void;
}

export function GameHUD({
  hud,
  playerName,
  playerAvatarUrl,
  playerBadges,
  selectedChar: _selectedChar,
  skillLoadout,
  rankPoints: _rankPoints,
  clashStars: _clashStars = 0,
  hasAscensoEmote = false,
  ownedEmotes = ['booyah', 'saludo'],
  equippedEmotes = ['booyah', 'saludo'],
  ownedWeaponSkinIds = [],
  equippedWeaponSkins = {},
  evoLevels,
  mapId = 'bermuda',
  settings,
  isLandscapeLayout,
  rotated90,
  floatingDamages,
  engineRef,
  onOpenSettings,
  onEquipWeapon,
}: GameHUDProps) {
  const effectiveSkills = skillLoadout ?? DEFAULT_PROFILE.skillLoadout!;
  const activeSkillDef = effectiveSkills.active
    ? SKILLS_CATALOG[effectiveSkills.active]
    : null;
  const activeSlotObj = hud.slots[hud.activeSlot];
  const activeWep = activeSlotObj ? WEAPONS[activeSlotObj.weaponId] : WEAPONS.fists;
  const [showArmory, setShowArmory] = useState(false);
  const [armoryCat, setArmoryCat] = useState<'ALL' | 'SCOPES' | WeaponCategory>('ALL');
  const [showEmotes, setShowEmotes] = useState(false);
  const [showScopesBag, setShowScopesBag] = useState(false);
  const [clashShopOpen, setClashShopOpen] = useState(false);
  const [brShopOpen, setBrShopOpen] = useState(false);
  const lastOpenedClashRoundRef = useRef<number | null>(null);

  const stageRef = useRef<HTMLDivElement>(null);
  const aimSurfaceRef = useRef<HTMLDivElement>(null);

  // Virtual Joystick state
  const joyRef = useRef<{
    pointerId: number | null;
    originX: number;
    originY: number;
  }>({ pointerId: null, originX: 0, originY: 0 });
  const [joyKnob, setJoyKnob] = useState<{ active: boolean; x: number; y: number; originX: number; originY: number }>({
    active: false,
    x: 0,
    y: 0,
    originX: 0,
    originY: 0,
  });

  // Camera Aim Touch/Mouse drag state
  const aimRef = useRef<{ pointerId: number | null; lastX: number; lastY: number }>({
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });

  // Fire button drag-to-headshot state
  const fireDragRef = useRef<{ pointerId: number | null; lastX: number; lastY: number }>({
    pointerId: null,
    lastX: 0,
    lastY: 0,
  });

  // Track all simultaneously held multi-touch buttons by pointerId
  const activeBtnPointersRef = useRef<Map<number, string>>(new Map());
  const [pressedBtns, setPressedBtns] = useState<Record<string, boolean>>({});

  const syncPressedBtns = useCallback(() => {
    const next: Record<string, boolean> = {};
    activeBtnPointersRef.current.forEach((btnId) => {
      next[btnId] = true;
    });
    setPressedBtns(next);
  }, []);

  const latestRef = useRef({ rotated90, engineRef });
  latestRef.current = { rotated90, engineRef };

  const toStagePoint = useCallback((clientX: number, clientY: number) => {
    if (latestRef.current.rotated90) {
      return { x: clientY, y: window.innerWidth - clientX };
    }
    const rect = stageRef.current?.getBoundingClientRect();
    if (rect) {
      return { x: clientX - rect.left, y: clientY - rect.top };
    }
    return { x: clientX, y: clientY };
  }, []);

  const toStageDelta = useCallback((rawDx: number, rawDy: number) => {
    if (!latestRef.current.rotated90) return { dx: rawDx, dy: rawDy };
    return { dx: rawDy, dy: -rawDx };
  }, []);

  const resetAllInputs = useCallback(() => {
    const engine = latestRef.current.engineRef.current;
    if (joyRef.current.pointerId !== null) {
      joyRef.current.pointerId = null;
      setJoyKnob({ active: false, x: 0, y: 0, originX: 0, originY: 0 });
    }
    engine?.setMoveAxis(0, 0, false);

    if (fireDragRef.current.pointerId !== null) {
      fireDragRef.current.pointerId = null;
    }
    engine?.setFiring(false);

    aimRef.current.pointerId = null;

    if (activeBtnPointersRef.current.size > 0) {
      activeBtnPointersRef.current.clear();
      setPressedBtns({});
    }
  }, []);

  // Global window pointer tracking so multi-touch fingers never get stuck or dropped
  useEffect(() => {
    const onWinPointerMove = (e: PointerEvent) => {
      const engine = latestRef.current.engineRef.current;

      if (e.pointerType === 'mouse' && document.pointerLockElement === aimSurfaceRef.current) {
        engine?.addLookDelta(e.movementX, e.movementY);
        return;
      }

      if (joyRef.current.pointerId === e.pointerId) {
        const pt = toStagePoint(e.clientX, e.clientY);
        const maxR = 46;
        const dx = pt.x - joyRef.current.originX;
        const dy = pt.y - joyRef.current.originY;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(dist, maxR);
        const angle = Math.atan2(dy, dx);
        const kx = Math.cos(angle) * clamped;
        const ky = Math.sin(angle) * clamped;

        setJoyKnob((prev) => (prev.active ? { ...prev, x: kx, y: ky } : prev));
        const normX = kx / maxR;
        const normY = -ky / maxR;
        const sprintLock = -ky / maxR > 0.88;
        engine?.setMoveAxis(normX, normY, sprintLock);
      }

      if (fireDragRef.current.pointerId === e.pointerId) {
        const rawDx = e.clientX - fireDragRef.current.lastX;
        const rawDy = e.clientY - fireDragRef.current.lastY;
        fireDragRef.current.lastX = e.clientX;
        fireDragRef.current.lastY = e.clientY;
        const { dx, dy } = toStageDelta(rawDx, rawDy);
        engine?.addLookDelta(dx, dy);
      }

      if (aimRef.current.pointerId === e.pointerId) {
        const rawDx = e.clientX - aimRef.current.lastX;
        const rawDy = e.clientY - aimRef.current.lastY;
        aimRef.current.lastX = e.clientX;
        aimRef.current.lastY = e.clientY;
        const { dx, dy } = toStageDelta(rawDx, rawDy);
        engine?.addLookDelta(dx, dy);
      }
    };

    const onWinPointerEnd = (e: PointerEvent) => {
      const engine = latestRef.current.engineRef.current;

      if (e.pointerType === 'mouse' && document.pointerLockElement === aimSurfaceRef.current) {
        if (e.button === 0) engine?.setFiring(false);
        else if (e.button === 2) engine?.toggleAds(false);
      }

      if (joyRef.current.pointerId === e.pointerId) {
        joyRef.current.pointerId = null;
        setJoyKnob({ active: false, x: 0, y: 0, originX: 0, originY: 0 });
        engine?.setMoveAxis(0, 0, false);
      }

      if (fireDragRef.current.pointerId === e.pointerId) {
        fireDragRef.current.pointerId = null;
        engine?.setFiring(false);
      }

      if (aimRef.current.pointerId === e.pointerId) {
        aimRef.current.pointerId = null;
      }

      if (activeBtnPointersRef.current.delete(e.pointerId)) {
        syncPressedBtns();
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) resetAllInputs();
    };

    const onPointerLockChange = () => {
      if (!document.pointerLockElement) {
        latestRef.current.engineRef.current?.setFiring(false);
      }
    };

    window.addEventListener('pointermove', onWinPointerMove, { passive: true });
    window.addEventListener('pointerup', onWinPointerEnd);
    window.addEventListener('pointercancel', onWinPointerEnd);
    window.addEventListener('blur', resetAllInputs);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    return () => {
      window.removeEventListener('pointermove', onWinPointerMove);
      window.removeEventListener('pointerup', onWinPointerEnd);
      window.removeEventListener('pointercancel', onWinPointerEnd);
      window.removeEventListener('blur', resetAllInputs);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      resetAllInputs();
    };
  }, [resetAllInputs, syncPressedBtns, toStageDelta, toStagePoint]);

  // Clear phase-dependent holds if phase changes while holding a button
  useEffect(() => {
    if (hud.phase !== 'combat') {
      setShowScopesBag(false);
      if (fireDragRef.current.pointerId !== null) {
        fireDragRef.current.pointerId = null;
        engineRef.current?.setFiring(false);
      }
    }
    if (hud.phase === 'plane' || hud.phase === 'lobby' || hud.phase === 'victory' || hud.phase === 'eliminated') {
      if (joyRef.current.pointerId !== null) {
        joyRef.current.pointerId = null;
        setJoyKnob({ active: false, x: 0, y: 0, originX: 0, originY: 0 });
        engineRef.current?.setMoveAxis(0, 0, false);
      }
    }
  }, [hud.phase, engineRef]);

  // Toggle Miras / Mochila drawer with Tab or M during combat
  useEffect(() => {
    if (hud.phase !== 'combat' || hud.spectating?.active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Tab' || e.code === 'KeyM') {
        if (clashShopOpen || brShopOpen || showArmory) return;
        e.preventDefault();
        setShowScopesBag((prev) => {
          const next = !prev;
          if (next) {
            resetAllInputs();
            setShowEmotes(false);
            if (document.pointerLockElement) {
              try {
                document.exitPointerLock?.();
              } catch {
                // ignore
              }
            }
          }
          return next;
        });
      } else if (e.code === 'Escape' && showScopesBag) {
        setShowScopesBag(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hud.phase, hud.spectating?.active, clashShopOpen, brShopOpen, showArmory, showScopesBag, resetAllInputs]);

  const isClashBuyPhase =
    hud.mode === 'clash_squad' && hud.phase === 'combat' && hud.clash?.phase === 'buy';
  const clashRoundNum = hud.squadScore?.round ?? null;

  // Auto-open Clash Squad shop once at the start of every buy phase; close automatically when combat begins
  useEffect(() => {
    if (hud.mode !== 'clash_squad' || hud.phase !== 'combat') {
      setClashShopOpen(false);
      lastOpenedClashRoundRef.current = null;
      return;
    }
    if (isClashBuyPhase && clashRoundNum !== null) {
      if (lastOpenedClashRoundRef.current !== clashRoundNum) {
        lastOpenedClashRoundRef.current = clashRoundNum;
        resetAllInputs();
        setShowEmotes(false);
        setShowScopesBag(false);
        if (document.pointerLockElement) {
          try {
            document.exitPointerLock?.();
          } catch {
            // ignore
          }
        }
        setClashShopOpen(true);
      }
    } else if (!isClashBuyPhase) {
      setClashShopOpen(false);
    }
  }, [hud.mode, hud.phase, isClashBuyPhase, clashRoundNum, resetAllInputs]);

  // Keyboard shortcuts for Clash Squad buy shop (B to toggle, Escape to close)
  useEffect(() => {
    if (!isClashBuyPhase) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyB') {
        e.preventDefault();
        setClashShopOpen((prev) => {
          const next = !prev;
          if (next) {
            resetAllInputs();
            setShowEmotes(false);
            setShowScopesBag(false);
            if (document.pointerLockElement) {
              try {
                document.exitPointerLock?.();
              } catch {
                // ignore
              }
            }
          }
          return next;
        });
      } else if (e.code === 'Escape') {
        setClashShopOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isClashBuyPhase, resetAllInputs]);

  const canUseBrVending =
    hud.mode === 'br_bermuda' &&
    hud.phase === 'combat' &&
    hud.hp > 0 &&
    !hud.spectating?.active &&
    !hud.finishing &&
    Boolean(hud.brVending?.nearby);
  const interactKeyCode = settings.keybinds?.interact ?? DEFAULT_KEYBINDS.interact;
  const hasFinishOrLoot = Boolean(hud.finishTarget) || hud.nearbyLoot.length > 0;

  const openBrShop = useCallback(() => {
    resetAllInputs();
    setShowEmotes(false);
    setShowScopesBag(false);
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock?.();
      } catch {
        // ignore
      }
    }
    setBrShopOpen(true);
  }, [resetAllInputs]);

  useEffect(() => {
    if (!canUseBrVending) {
      setBrShopOpen(false);
    }
  }, [canUseBrVending]);

  useEffect(() => {
    if (!canUseBrVending && !brShopOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && brShopOpen) {
        e.preventDefault();
        setBrShopOpen(false);
      } else if (e.code === 'KeyB' && canUseBrVending) {
        e.preventDefault();
        setBrShopOpen((prev) => {
          if (!prev) {
            resetAllInputs();
            setShowEmotes(false);
            setShowScopesBag(false);
            if (document.pointerLockElement) {
              try {
                document.exitPointerLock?.();
              } catch {
                // ignore
              }
            }
          }
          return !prev;
        });
      } else if (e.code === interactKeyCode && canUseBrVending && !brShopOpen && !hasFinishOrLoot) {
        e.preventDefault();
        openBrShop();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canUseBrVending, brShopOpen, interactKeyCode, hasFinishOrLoot, openBrShop, resetAllInputs]);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    if (joyRef.current.pointerId !== null) return;
    const pt = toStagePoint(e.clientX, e.clientY);
    joyRef.current = {
      pointerId: e.pointerId,
      originX: pt.x,
      originY: pt.y,
    };
    setJoyKnob({ active: true, x: 0, y: 0, originX: pt.x, originY: pt.y });
  };

  // Aim surface handlers (supports Android multi-touch drag + PC PointerLock / mouse drag)
  const handleAimDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (showScopesBag) {
      setShowScopesBag(false);
      return;
    }
    if (clashShopOpen || brShopOpen || showArmory) return;
    if (e.pointerType === 'mouse') {
      if (document.pointerLockElement === e.currentTarget) {
        if (e.button === 0) engineRef.current?.setFiring(true);
        else if (e.button === 2) engineRef.current?.toggleAds(true);
        return;
      }
      if (e.button !== 0) return;
      try {
        e.currentTarget.requestPointerLock?.();
      } catch {
        // ignore
      }
    }
    if (aimRef.current.pointerId !== null) return;
    aimRef.current = { pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
  };

  // Fire button (supports hold + drag upward for Free Fire drag-headshots simultaneously with other buttons!)
  const handleFireDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    activeBtnPointersRef.current.set(e.pointerId, 'fire');
    syncPressedBtns();
    if (fireDragRef.current.pointerId === null) {
      fireDragRef.current = { pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
    }
    engineRef.current?.setFiring(true);
  };

  // Instant multi-touch action button helper (triggers immediately on touch, never blocked by other held fingers)
  const makeActionBtn = (btnId: string, onTrigger: () => void) => ({
    tabIndex: -1,
    onContextMenu: (e: React.SyntheticEvent) => e.preventDefault(),
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      activeBtnPointersRef.current.set(e.pointerId, btnId);
      syncPressedBtns();
      onTrigger();
    },
  });

  const activeSkinId = equippedWeaponSkins?.[activeWep.id];
  const isEvoAwm = activeWep.id === 'awm' && activeSkinId === 'skin_awm_agujero_negro';
  const isEvoMp40 = activeWep.id === 'mp40' && activeSkinId === 'skin_mp40_cromatica';
  const isSpectating = Boolean(hud.spectating?.active);
  const equippedActiveScope: ScopeId | null =
    activeSlotObj && activeWep.category !== 'MELEE' ? resolveSlotScope(activeSlotObj) : null;
  const isCombatAds =
    hud.phase === 'combat' &&
    hud.isAds &&
    activeWep.category !== 'MELEE' &&
    !isSpectating &&
    !hud.finishing &&
    !hud.activeEmote;
  const adsScopeId: ScopeId | null = isCombatAds
    ? (hud.activeScope ?? equippedActiveScope ?? 'red_dot')
    : null;
  const isEvoAwmAds =
    isCombatAds && isEvoAwm && (adsScopeId === '6x' || adsScopeId === 'red_dot');
  const isEvoMp40Ads = isCombatAds && isEvoMp40 && adsScopeId === 'red_dot';
  const isStandardScopeAds = isCombatAds && !isEvoAwmAds && !isEvoMp40Ads && adsScopeId !== null;
  const scopeBag = hud.scopeBag ?? [];
  const hudOpacity = settings.hudOpacity ?? 0.92;
  const kb = { ...DEFAULT_KEYBINDS, ...(settings.keybinds || {}) };
  const hudLayout = { ...DEFAULT_HUD_LAYOUT, ...(settings.hudLayout || {}) };
  const ctrlStyle = (id: HudControlId): React.CSSProperties => {
    const c = hudLayout[id];
    return {
      left: `${c.x}%`,
      top: `${c.y}%`,
      opacity: hudOpacity,
      transform: `translate(-50%, -50%) scale(${c.scale})`,
    };
  };

  return (
    <div
      ref={stageRef}
      onContextMenu={(e) => e.preventDefault()}
      className="absolute inset-0 z-20 pointer-events-none select-none touch-none overflow-hidden"
    >
      {/* Fullscreen Aim Drag Surface */}
      <div
        ref={aimSurfaceRef}
        onPointerDown={handleAimDown}
        onContextMenu={(e) => {
          e.preventDefault();
          if (clashShopOpen || brShopOpen || showArmory || showScopesBag) return;
          if (document.pointerLockElement !== aimSurfaceRef.current) {
            engineRef.current?.toggleAds();
          }
        }}
        className="absolute inset-0 pointer-events-auto touch-none"
      />

      {/* Left Virtual Joystick Touch Area */}
      {hud.phase !== 'plane' && !isSpectating && (
        <>
          <div
            onPointerDown={handleJoyDown}
            onContextMenu={(e) => e.preventDefault()}
            className="absolute left-0 bottom-0 w-[42%] h-[54%] pointer-events-auto touch-none"
          />
          {/* Anchored Visual Guide (positioned by Custom HUD) */}
          <div
            style={ctrlStyle('joystick')}
            className="absolute w-24 h-24 rounded-full border border-white/20 bg-black/25 flex items-center justify-center pointer-events-none"
          >
            {!joyKnob.active && (
              <div className="w-10 h-10 rounded-full bg-white/25 border border-white/40" />
            )}
          </div>
        </>
      )}

      {/* Active Floating Joystick Ring */}
      {joyKnob.active && (
        <div
          style={{ left: joyKnob.originX - 48, top: joyKnob.originY - 48 }}
          className="absolute w-24 h-24 rounded-full border-2 border-amber-400/70 bg-black/35 pointer-events-none"
        >
          <div
            style={{
              transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
            }}
            className="w-10 h-10 rounded-full bg-amber-400/90 border border-white shadow-lg absolute left-7 top-7"
          />
        </div>
      )}

      {/* Safe Zone Red Edge Tint */}
      {hud.outsideZone && hud.phase === 'combat' && (
        <div className="absolute inset-0 border-[6px] border-sky-500/45 pointer-events-none" />
      )}

      {/* Evolutionary AWM Agujero Negro Unique Cosmic Scope */}
      {isEvoAwmAds && <SniperScopeOverlay variant="evo_awm_blackhole" />}

      {/* Evolutionary MP40 Cromática Unique Holographic Reflex Sight */}
      {isEvoMp40Ads && <EvoHoloSightOverlay isFiring={Boolean(hud.isFiringVisual)} />}

      {/* Free Fire Optical Scopes (Punto Rojo, 2x, 4x, 6x, Térmica, Nocturna) */}
      {isStandardScopeAds && adsScopeId && (
        <ScopeOverlay
          scopeId={adsScopeId}
          isFiring={Boolean(hud.isFiringVisual)}
          targets={hud.scopeTargets ?? []}
        />
      )}

      {/* Center Dynamic Crosshair */}
      {hud.phase === 'combat' && !isCombatAds && !isSpectating && !hud.finishing && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
          <div className={`relative transition-all duration-100 ${hud.isAds ? 'w-5 h-5' : 'w-8 h-8'}`}>
            <div
              className={`absolute left-1/2 top-0 -translate-x-1/2 w-0.5 h-2 shadow ${
                isEvoMp40 ? 'bg-cyan-300' : isEvoAwm ? 'bg-purple-300' : 'bg-white'
              }`}
            />
            <div
              className={`absolute left-1/2 bottom-0 -translate-x-1/2 w-0.5 h-2 shadow ${
                isEvoMp40 ? 'bg-fuchsia-400' : isEvoAwm ? 'bg-purple-300' : 'bg-white'
              }`}
            />
            <div
              className={`absolute top-1/2 left-0 -translate-y-1/2 h-0.5 w-2 shadow ${
                isEvoMp40 ? 'bg-cyan-300' : isEvoAwm ? 'bg-purple-300' : 'bg-white'
              }`}
            />
            <div
              className={`absolute top-1/2 right-0 -translate-y-1/2 h-0.5 w-2 shadow ${
                isEvoMp40 ? 'bg-fuchsia-400' : isEvoAwm ? 'bg-purple-300' : 'bg-white'
              }`}
            />
            <div
              className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 ${
                isEvoMp40
                  ? 'w-1.5 h-1.5 rotate-45 bg-white border border-cyan-300'
                  : isEvoAwm
                    ? 'w-1.5 h-1.5 rotate-45 bg-fuchsia-400 border border-white'
                    : 'w-1 h-1 rounded-full bg-amber-400'
              }`}
            />
          </div>
        </div>
      )}

      {/* Hitmarker Pop */}
      {hud.lastHitmarker && (
        <div
          key={hud.lastHitmarker.time}
          className="absolute left-1/2 top-1/2 pointer-events-none animate-hitmarker"
        >
          <div
            className={`w-7 h-7 border-2 rotate-45 ${
              hud.lastHitmarker.headshot
                ? isEvoMp40
                  ? 'border-amber-300 shadow-[0_0_12px_rgba(244,114,182,0.9)]'
                  : isEvoAwm
                    ? 'border-rose-400 shadow-[0_0_12px_rgba(168,85,247,0.95)]'
                    : 'border-red-500'
                : isEvoMp40
                  ? 'border-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.85)]'
                  : isEvoAwm
                    ? 'border-purple-300 shadow-[0_0_10px_rgba(192,132,252,0.9)]'
                    : 'border-white'
            }`}
          />
        </div>
      )}

      {/* Damage Direction Indicator */}
      {hud.hitDirectionDeg !== null && (
        <div
          style={{ transform: `translate(-50%, -50%) rotate(${hud.hitDirectionDeg}deg)` }}
          className="absolute left-1/2 top-1/2 w-36 h-36 pointer-events-none flex justify-center"
        >
          <div className="w-12 h-2.5 rounded-full bg-red-500/85 shadow-lg" />
        </div>
      )}

      {/* Floating Damage Numbers */}
      {floatingDamages.map((d) => (
        <div
          key={d.id}
          style={{ left: d.screenX, top: d.screenY }}
          className={`absolute pointer-events-none font-display font-bold animate-float-dmg drop-shadow ${
            d.headshot ? 'text-red-500 text-2xl' : 'text-white text-lg'
          }`}
        >
          {d.amount}
        </div>
      ))}

      {/* World-Projected Standing Ally Markers (BR Dúo / Escuadra) */}
      {(hud.phase === 'combat' || hud.phase === 'skydiving' || hud.phase === 'parachute') &&
        hud.allyMarkers &&
        hud.allyMarkers.map((m) => (
          <div
            key={m.id}
            style={{ left: m.screenX, top: m.screenY }}
            className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center z-10"
          >
            <div className="px-1.5 py-0.5 rounded-sm bg-[#0B0F17]/82 border border-white/15 flex items-center gap-1 text-[9px] font-mono-hud text-white whitespace-nowrap shadow">
              <span
                style={{ backgroundColor: m.color }}
                className="w-3 h-3 rounded-[2px] text-[8px] font-bold text-slate-950 flex items-center justify-center shrink-0"
              >
                {m.slotNumber}
              </span>
              <span className="font-display font-bold max-w-[68px] truncate">{m.name}</span>
              <span className="text-slate-300 tabular-nums">{m.distance}m</span>
            </div>
            <div
              style={{ borderTopColor: m.color }}
              className="w-0 h-0 border-l-[4px] border-l-transparent border-r-[4px] border-r-transparent border-t-[5px]"
            />
          </div>
        ))}

      {/* World-Projected Nearby BR Vending Machine Markers */}
      {hud.mode === 'br_bermuda' &&
        (hud.phase === 'combat' || hud.phase === 'skydiving' || hud.phase === 'parachute') &&
        !brShopOpen &&
        hud.brVending?.markers.map((m) => (
          <div
            key={m.id}
            style={{ left: m.screenX, top: m.screenY }}
            className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center z-10"
          >
            <div
              className={`px-1.5 py-0.5 rounded-sm bg-[#0B0F17]/86 border flex items-center gap-1 text-[10px] font-mono-hud whitespace-nowrap shadow ${
                m.inRange
                  ? 'border-amber-400 text-amber-200'
                  : 'border-amber-400/45 text-amber-300/95'
              }`}
            >
              <ShoppingBag className="w-2.5 h-2.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="font-display font-bold">Tienda</span>
              <span className="text-slate-300 tabular-nums">{m.distance}m</span>
            </div>
          </div>
        ))}

      {/* World-Projected Downed Enemy / Ally Markers */}
      {hud.phase === 'combat' &&
        hud.downedMarkers &&
        hud.downedMarkers.map((m) => (
          <div
            key={m.id}
            style={{ left: m.screenX, top: m.screenY }}
            className="absolute -translate-x-1/2 -translate-y-full pointer-events-none flex flex-col items-center gap-0.5 z-10"
          >
            <div
              className={`px-1.5 py-0.5 rounded bg-[#0B0F17]/92 border text-[9px] font-mono-hud font-bold flex items-center gap-1 whitespace-nowrap shadow-md ${
                m.team === 'ally'
                  ? 'border-sky-400/80 text-sky-200'
                  : m.inRange || m.beingFinished
                    ? 'border-amber-400 text-amber-200'
                    : 'border-red-500/80 text-red-200'
              }`}
            >
              <Skull className="w-2.5 h-2.5 shrink-0" />
              <span>
                {m.beingFinished ? 'REMATANDO' : m.team === 'ally' ? 'CAÍDO' : 'DERRIBADO'}
              </span>
              <span className="text-slate-300">{m.distance.toFixed(1)}m</span>
            </div>
            <div className="w-12 h-1 rounded-full bg-black/75 border border-white/15 overflow-hidden">
              <div
                style={{ width: `${Math.round(m.bleedRatio * 100)}%` }}
                className={m.team === 'ally' ? 'h-full bg-sky-400' : 'h-full bg-red-500'}
              />
            </div>
          </div>
        ))}

      {/* TOP-LEFT: Minimap + Player Tag + Kill Feed */}
      <div className="absolute top-3 left-3 flex flex-col gap-1.5 pointer-events-none">
        <Minimap hud={hud} isLandscapeLayout={isLandscapeLayout} mapId={mapId} />

        {/* In-Match Player Plate (Photo + Name + ✅ / M / D Badges) */}
        <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded-sm bg-[#0B0F17]/88 border border-white/15 max-w-[230px]">
          {hud.mode === 'br_bermuda' && hud.brTeamSize && hud.brTeamSize !== 'solo' && (
            <span className="w-4 h-4 rounded-[2px] bg-amber-500 text-slate-950 font-mono-hud font-bold text-[10px] flex items-center justify-center shrink-0">
              1
            </span>
          )}
          <div className="w-5 h-5 rounded-sm overflow-hidden bg-amber-500/20 border border-amber-400/60 shrink-0 flex items-center justify-center">
            {playerAvatarUrl ? (
              <img
                src={playerAvatarUrl}
                alt={playerName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="font-display font-bold text-[10px] text-amber-300">
                {playerName.slice(0, 2).toUpperCase()}
              </span>
            )}
          </div>
          <span className="font-display font-bold text-xs text-white truncate">{playerName}</span>
          <PlayerBadges badges={playerBadges} size="xs" />
        </div>

        {/* BR Squad Teammates Status Panel (Dúo / Escuadra) */}
        {hud.mode === 'br_bermuda' &&
          hud.squadMembers &&
          hud.squadMembers.length > 0 &&
          !isSpectating && (
            <div className="flex flex-col gap-1 w-[168px] sm:w-[186px]">
              {hud.squadMembers.map((tm) => {
                const barPct = !tm.alive
                  ? 0
                  : tm.knocked
                    ? Math.round(tm.bleedRatio * 100)
                    : Math.round((tm.hp / Math.max(1, tm.maxHp)) * 100);
                return (
                  <div
                    key={tm.id}
                    className={`px-1.5 py-1 rounded-sm bg-[#0B0F17]/86 border ${
                      !tm.alive
                        ? 'border-white/8 opacity-55'
                        : tm.knocked
                          ? 'border-red-500/75'
                          : 'border-white/12'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[10px] leading-tight">
                      <div className="flex items-center gap-1 min-w-0">
                        <span
                          style={{ backgroundColor: tm.alive ? tm.color : '#475569' }}
                          className="w-3.5 h-3.5 rounded-[2px] text-[9px] font-mono-hud font-bold text-slate-950 flex items-center justify-center shrink-0"
                        >
                          {tm.slotNumber}
                        </span>
                        <span className="font-display font-bold text-white truncate">{tm.name}</span>
                      </div>
                      <span
                        className={`text-[9px] font-mono-hud shrink-0 tabular-nums ${
                          !tm.alive
                            ? 'text-slate-400'
                            : tm.knocked
                              ? 'text-red-400 font-bold'
                              : 'text-slate-300'
                        }`}
                      >
                        {!tm.alive
                          ? 'Eliminado'
                          : tm.knocked
                            ? 'Caído'
                            : hud.phase === 'plane'
                              ? hud.brDrop?.stage === 'waiting'
                                ? 'A bordo'
                                : 'Avión'
                              : `${tm.distance}m`}
                      </span>
                    </div>
                    <div className="h-1 mt-1 rounded-full bg-white/12 overflow-hidden">
                      <div
                        style={{ width: `${barPct}%` }}
                        className={`h-full transition-all duration-150 ${
                          tm.knocked ? 'bg-red-500' : 'bg-emerald-400'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

        {/* Kill Feed */}
        <div className="flex flex-col gap-1 max-w-[260px]">
          {hud.killFeed.map((kf) => {
            const killerIsSelf = kf.killer === 'Tú';
            const victimIsSelf = kf.victim === 'Tú';
            const isKnock = kf.eventType === 'knock';
            const isFinish = kf.eventType === 'finish';
            const isEvoAwmFeed = kf.weaponSkinId === 'skin_awm_agujero_negro';
            const isEvoMp40Feed = kf.weaponSkinId === 'skin_mp40_cromatica';
            return (
              <div
                key={kf.id}
                className={`px-2 py-1 rounded text-[11px] font-medium flex items-center gap-1 truncate ${
                  isEvoAwmFeed
                    ? 'bg-gradient-to-r from-[#0e071a]/95 via-purple-900/80 to-[#0e071a]/95 border border-purple-400/80 text-purple-100'
                    : isEvoMp40Feed
                      ? 'bg-gradient-to-r from-cyan-950/95 via-purple-900/80 to-fuchsia-950/95 border border-cyan-300/80 text-cyan-100'
                      : isFinish && kf.isPlayerInvolved
                        ? 'bg-red-600/35 border border-red-400/75 text-red-100'
                        : kf.isPlayerInvolved
                          ? 'bg-amber-500/25 border border-amber-400/50 text-amber-100'
                          : 'bg-[#0B0F17]/80 border border-white/10 text-slate-300'
                }`}
              >
                <span className="inline-flex items-center gap-1 font-bold text-white shrink-0">
                  <span>{killerIsSelf ? playerName : kf.killer}</span>
                  {killerIsSelf && <PlayerBadges badges={playerBadges} size="xs" />}
                </span>
                {isEvoAwmFeed || isEvoMp40Feed ? (
                  <span
                    className={`font-display font-bold shrink-0 ${
                      isEvoAwmFeed ? 'text-purple-300' : 'text-cyan-300'
                    }`}
                  >
                    [EVO · {kf.weaponName}]
                  </span>
                ) : isFinish ? (
                  <span className="text-red-300 font-bold shrink-0">[REMATÓ]</span>
                ) : isKnock ? (
                  <span className="text-amber-300 shrink-0">[DERRIBÓ · {kf.weaponName}]</span>
                ) : (
                  <span className="text-slate-400 shrink-0">[{kf.weaponName}]</span>
                )}
                <span
                  className={`inline-flex items-center gap-1 truncate ${
                    kf.headshot || isFinish ? 'text-red-400 font-bold' : 'text-slate-200'
                  }`}
                >
                  <span className="truncate">{victimIsSelf ? playerName : kf.victim}</span>
                  {victimIsSelf && <PlayerBadges badges={playerBadges} size="xs" />}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* TOP-CENTER: Clash Squad Scoreboard (Free Fire style: 4 round-win bars + timer + buy controls) */}
      {hud.squadScore && hud.clash && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-1.5 pointer-events-none select-none">
          <div className="px-2.5 sm:px-3.5 py-1.5 rounded-sm bg-[#090e1a]/92 border border-white/15 flex items-center gap-2 sm:gap-3 shadow-xl whitespace-nowrap">
            {/* Allies */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="hidden sm:flex flex-col items-end leading-none gap-1">
                <span className="font-display font-bold text-[11px] text-sky-400 uppercase tracking-wide">
                  {hud.squadScore.allyName}
                </span>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: hud.clash.allyTotal }).map((_, idx) => (
                    <span
                      key={`aa_${idx}`}
                      className={`w-1.5 h-1.5 rounded-xs ${
                        idx < hud.clash!.allyAlive ? 'bg-sky-400' : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: hud.clash.maxWins }).map((_, idx) => (
                  <span
                    key={`aw_${idx}`}
                    className={`w-1.5 sm:w-2 h-3.5 sm:h-4 rounded-xs border ${
                      idx < hud.squadScore!.ally
                        ? 'bg-sky-400 border-sky-200'
                        : 'bg-white/8 border-white/15'
                    }`}
                  />
                ))}
              </div>
              <span className="font-mono-hud font-extrabold text-base sm:text-lg text-sky-300 tabular-nums leading-none min-w-[14px] text-center">
                {hud.squadScore.ally}
              </span>
            </div>

            {/* Center Timer & Round */}
            <div className="px-2 sm:px-2.5 py-0.5 border-x border-white/12 flex flex-col items-center leading-tight min-w-[76px] sm:min-w-[104px]">
              <span
                className={`font-mono-hud font-extrabold text-sm sm:text-base tabular-nums leading-none ${
                  hud.clash.phase === 'buy'
                    ? hud.clash.timerSec <= 5
                      ? 'text-red-400'
                      : 'text-amber-300'
                    : hud.clash.phase === 'combat' && hud.clash.timerSec <= 15
                      ? 'text-red-400'
                      : 'text-white'
                }`}
              >
                {hud.clash.phase === 'round_end'
                  ? 'FIN'
                  : `${Math.floor(hud.clash.timerSec / 60)}:${(hud.clash.timerSec % 60)
                      .toString()
                      .padStart(2, '0')}`}
              </span>
              <span className="text-[9px] sm:text-[10px] font-mono-hud text-slate-400 mt-0.5 truncate max-w-[116px]">
                {hud.clash.phase === 'buy'
                  ? `Compra · R${hud.squadScore.round}`
                  : `R${hud.squadScore.round} · ${hud.clash.arenaName}`}
              </span>
            </div>

            {/* Enemies */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <span className="font-mono-hud font-extrabold text-base sm:text-lg text-red-300 tabular-nums leading-none min-w-[14px] text-center">
                {hud.squadScore.enemy}
              </span>
              <div className="flex items-center gap-0.5">
                {Array.from({ length: hud.clash.maxWins }).map((_, idx) => (
                  <span
                    key={`ew_${idx}`}
                    className={`w-1.5 sm:w-2 h-3.5 sm:h-4 rounded-xs border ${
                      idx < hud.squadScore!.enemy
                        ? 'bg-red-500 border-red-200'
                        : 'bg-white/8 border-white/15'
                    }`}
                  />
                ))}
              </div>
              <div className="hidden sm:flex flex-col items-start leading-none gap-1">
                <span className="font-display font-bold text-[11px] text-red-400 uppercase tracking-wide">
                  {hud.squadScore.enemyName}
                </span>
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: hud.clash.enemyTotal }).map((_, idx) => (
                    <span
                      key={`ea_${idx}`}
                      className={`w-1.5 h-1.5 rounded-xs ${
                        idx < hud.clash!.enemyAlive ? 'bg-red-400' : 'bg-white/15'
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Buy Phase Action Bar / Compact Cash Readout */}
          {hud.phase === 'combat' && isClashBuyPhase ? (
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <div className="px-2.5 min-h-[36px] rounded-sm bg-[#090e1a]/92 border border-emerald-400/35 flex items-center text-xs sm:text-sm font-mono-hud font-extrabold text-emerald-400 tabular-nums whitespace-nowrap">
                ${hud.clash.cash.toLocaleString('es-ES')}
              </div>
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  resetAllInputs();
                  setShowEmotes(false);
                  if (document.pointerLockElement) {
                    try {
                      document.exitPointerLock?.();
                    } catch {
                      // ignore
                    }
                  }
                  setClashShopOpen(true);
                }}
                className="min-h-[36px] px-3 rounded-sm bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-extrabold text-xs tracking-wide flex items-center gap-1.5 whitespace-nowrap shadow-lg transition-colors"
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                <span>Tienda (B)</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setClashShopOpen(false);
                  engineRef.current?.startClashCombatNow();
                }}
                className="min-h-[36px] px-3 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-extrabold text-xs tracking-wide flex items-center gap-1 whitespace-nowrap shadow-lg transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                <span>Listo</span>
              </button>
            </div>
          ) : (
            hud.phase === 'combat' && (
              <div className="flex items-center gap-2 text-[11px] font-mono-hud text-slate-200 px-2 py-0.5 rounded-sm bg-[#090e1a]/82 border border-white/10 whitespace-nowrap">
                <span className="font-bold text-emerald-400 tabular-nums">
                  ${hud.clash.cash.toLocaleString('es-ES')}
                </span>
                <span className="sm:hidden text-slate-400 tabular-nums">
                  · {hud.clash.allyAlive}v{hud.clash.enemyAlive}
                </span>
                {hud.clash.lastReward && hud.clash.phase === 'combat' && (
                  <span className="text-amber-300 font-semibold tabular-nums">
                    +${hud.clash.lastReward.amount} {hud.clash.lastReward.label}
                  </span>
                )}
              </div>
            )
          )}
        </div>
      )}

      {/* FIGHT BANNER WHEN CLASH SQUAD BARRIER DROPS */}
      {hud.mode === 'clash_squad' &&
        hud.phase === 'combat' &&
        hud.clash?.fightBannerActive &&
        !hud.squadScore?.roundWinner && (
          <div className="absolute top-28 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-6 py-2 rounded-sm bg-[#090e1a]/94 border border-amber-400/80 shadow-2xl text-center">
            <div className="font-display font-extrabold text-xl sm:text-2xl tracking-widest text-amber-300">
              ¡A PELEAR!
            </div>
            <div className="text-[11px] font-mono-hud text-slate-300">
              Ronda {hud.squadScore?.round ?? 1} · {hud.clash.arenaName}
            </div>
          </div>
        )}

      {/* ROUND WINNER BANNER BETWEEN CLASH SQUAD ROUNDS */}
      {hud.squadScore?.roundWinner && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-6 py-3 rounded-sm bg-[#090e1a]/96 border border-amber-400/85 shadow-2xl text-center min-w-[230px]">
          <div className="text-[10px] font-mono-hud uppercase tracking-widest text-amber-300">
            Ronda {hud.squadScore.round}
            {hud.squadScore.roundReason ? ` · ${hud.squadScore.roundReason}` : ''}
          </div>
          <div
            className={`font-display font-extrabold text-xl sm:text-2xl tracking-wide mt-0.5 ${
              hud.squadScore.roundWinner === 'ally' ? 'text-sky-400' : 'text-red-400'
            }`}
          >
            {hud.squadScore.roundWinner === 'ally' ? '¡VICTORIA!' : 'DERROTA'}
          </div>
          <div className="text-xs font-display text-slate-200">
            Ronda para{' '}
            {hud.squadScore.roundWinner === 'ally'
              ? hud.squadScore.allyName
              : hud.squadScore.enemyName}
          </div>
          {hud.clash?.lastReward && (
            <div className="text-xs font-mono-hud font-bold text-emerald-400 mt-1 tabular-nums">
              +${hud.clash.lastReward.amount.toLocaleString('es-ES')} · {hud.clash.lastReward.label}
            </div>
          )}
          <div className="text-[10px] font-mono-hud text-slate-400 mt-1">
            Siguiente ronda...
          </div>
        </div>
      )}

      {/* ANTI-CHEAT SHIELD BLOCK BANNER (only shown when an active cheat attempt is blocked) */}
      {hud.antiCheatAlert && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 pointer-events-none px-4 py-2 rounded-xl bg-red-950/95 border border-red-400/70 shadow-2xl flex items-center gap-2 text-xs font-mono-hud whitespace-nowrap">
          <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
          <span className="font-bold text-red-300 uppercase">Anti-Trampas:</span>
          <span className="text-white">{hud.antiCheatAlert.label} bloqueado</span>
        </div>
      )}

      {/* BR PERFORMANCE RANK EVENT POPUP */}
      {hud.mode === 'br_bermuda' && hud.rankEvent && (
        <div className="absolute top-12 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3.5 py-1.5 rounded-xl bg-[#0B0F17]/92 border border-emerald-400/50 shadow-xl flex items-center gap-2 text-xs font-mono-hud whitespace-nowrap">
          <span className="font-bold text-emerald-400">+{hud.rankEvent.amount} PTS</span>
          <span className="text-slate-200">{hud.rankEvent.label}</span>
        </div>
      )}

      {/* BR TEAMMATE REVIVE BANNER */}
      {hud.mode === 'br_bermuda' && hud.brVending?.reviveBanner && (
        <div
          key={`revive_${hud.brVending.reviveBanner.time}`}
          className={`absolute ${
            hud.combatBanner ? 'top-[122px]' : hud.rankEvent ? 'top-[86px]' : 'top-12'
          } left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-1.5 rounded-sm bg-[#071829]/95 border border-sky-400/75 shadow-xl flex items-center gap-2 text-xs whitespace-nowrap`}
        >
          <UserPlus className="w-4 h-4 text-sky-300 shrink-0" aria-hidden="true" />
          <span className="font-display font-bold text-white">
            ¡{hud.brVending.reviveBanner.allyName} ha sido revivido!
          </span>
          <span className="text-sky-200 font-mono-hud">
            · {hud.brVending.reviveBanner.droppedByParachute ? 'Regresa en paracaídas' : 'De vuelta en pie'}
          </span>
        </div>
      )}

      {/* KNOCKDOWN / FINISHER / EVOLUTIONARY ELIMINATION BANNER */}
      {hud.phase === 'combat' && hud.combatBanner && !hud.squadScore?.roundWinner && (
        hud.combatBanner.type === 'evo_kill' ? (
          <div
            key={`evo_${hud.combatBanner.time}`}
            className="absolute top-[74px] left-1/2 z-30 pointer-events-none"
          >
            <EvoKillBanner
              skinId={hud.combatBanner.weaponSkinId}
              killerName={playerName}
              victimName={hud.combatBanner.victimName}
              headshot={hud.combatBanner.headshot}
            />
          </div>
        ) : (
          <div
            key={`${hud.combatBanner.type}_${hud.combatBanner.time}`}
            className={`absolute top-[78px] left-1/2 -translate-x-1/2 z-30 pointer-events-none animate-finisher-pop px-4 py-1.5 rounded-lg border shadow-xl flex items-center gap-2 whitespace-nowrap ${
              hud.combatBanner.type === 'finish'
                ? 'bg-[#1a070b]/95 border-amber-400/85'
                : 'bg-[#160b09]/95 border-red-400/75'
            }`}
          >
            <Skull
              className={`w-4 h-4 shrink-0 ${
                hud.combatBanner.type === 'finish' ? 'text-amber-300' : 'text-red-400'
              }`}
            />
            <span
              className={`font-display font-extrabold text-sm tracking-wider ${
                hud.combatBanner.type === 'finish' ? 'text-amber-300' : 'text-red-300'
              }`}
            >
              {hud.combatBanner.type === 'finish' ? 'REMATADO' : 'DERRIBADO'}
            </span>
            <span className="text-xs font-semibold text-white">{hud.combatBanner.victimName}</span>
          </div>
        )
      )}

      {/* TOP-RIGHT: Alive / Kills / Assists / BR Points / Orientation / 3D View / Miras / Settings */}
      <div className="absolute top-3 left-[136px] right-3 flex flex-col items-end gap-1.5 pointer-events-none z-30">
        <div className="flex flex-wrap items-center justify-end gap-1.5 pointer-events-none">
          <div className="px-2.5 py-1.5 rounded-xl bg-[#0B0F17]/88 border border-white/15 flex items-center gap-2 text-xs font-mono-hud pointer-events-none">
            {hud.mode === 'br_bermuda' && hud.brTeamSize && (
              <>
                <span className="font-display font-bold text-[11px] tracking-wide text-amber-300 whitespace-nowrap">
                  {BR_TEAM_SIZE_META[hud.brTeamSize].shortLabel}
                </span>
                <div className="w-px h-4 bg-white/15" />
              </>
            )}
            <div className="flex items-center gap-1">
              <span className="text-slate-400">VIVOS</span>
              <span className="text-white font-bold text-sm tabular-nums">{hud.aliveCount}</span>
            </div>
            {hud.mode === 'br_bermuda' &&
              hud.brTeamSize &&
              hud.brTeamSize !== 'solo' &&
              typeof hud.teamsAlive === 'number' && (
                <>
                  <div className="w-px h-4 bg-white/15" />
                  <div className="flex items-center gap-1">
                    <span className="text-slate-400">EQ</span>
                    <span className="text-sky-300 font-bold text-sm tabular-nums">
                      {hud.teamsAlive}
                    </span>
                  </div>
                </>
              )}
            <div className="w-px h-4 bg-white/15" />
            <div className="flex items-center gap-1">
              <span className="text-slate-400">BAJAS</span>
              <span className="text-amber-400 font-bold text-sm tabular-nums">{hud.kills}</span>
            </div>
            {hud.mode === 'br_bermuda' && (
              <>
                <div className="w-px h-4 bg-white/15" />
                <div className="flex items-center gap-1">
                  <span className="text-slate-400">ASIST</span>
                  <span className="text-sky-400 font-bold text-sm">{hud.assists}</span>
                </div>
                <div className="w-px h-4 bg-white/15" />
                <div className="flex items-center gap-1">
                  <span className="text-slate-400">PTS</span>
                  <span className="text-emerald-400 font-bold text-sm">+{hud.liveRankGain}</span>
                </div>
              </>
            )}
          </div>

          <button
            {...makeActionBtn('view3d', () => engineRef.current?.toggleFirstPerson())}
            className={`pointer-events-auto touch-none min-w-[40px] min-h-[40px] px-2 rounded-xl border text-xs font-mono-hud font-bold flex items-center justify-center transition-transform ${
              pressedBtns.view3d ? 'scale-95 ' : ''
            }${
              hud.firstPerson
                ? 'bg-sky-500 text-slate-950 border-sky-300'
                : 'bg-[#0B0F17]/88 border-white/15 text-slate-200 hover:bg-[#1a2234]'
            }`}
            title="Cambiar cámara 3D (3ª / 1ª Persona · Tecla V)"
          >
            {hud.firstPerson ? '1P' : '3D'}
          </button>

          {hud.phase === 'combat' && !isSpectating && (
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.stopPropagation();
                setShowScopesBag((prev) => {
                  const next = !prev;
                  if (next) {
                    resetAllInputs();
                    setShowEmotes(false);
                    if (document.pointerLockElement) {
                      try {
                        document.exitPointerLock?.();
                      } catch {
                        // ignore
                      }
                    }
                  }
                  return next;
                });
              }}
              className={`pointer-events-auto touch-none min-w-[40px] min-h-[40px] px-2.5 rounded-xl border flex items-center gap-1.5 justify-center text-xs font-display font-bold transition-colors ${
                showScopesBag
                  ? 'bg-sky-500 text-slate-950 border-sky-300'
                  : 'bg-[#0B0F17]/88 border-sky-400/35 text-sky-300 hover:bg-[#1a2234]'
              }`}
              title="Miras equipadas y mochila (M / Tab)"
              aria-label="Abrir mochila de miras"
            >
              <Crosshair className="w-4 h-4 shrink-0" />
              <span className="whitespace-nowrap">Miras</span>
              {scopeBag.length > 0 && (
                <span className="font-mono-hud tabular-nums text-[11px]">{scopeBag.length}</span>
              )}
            </button>
          )}

          {hud.phase === 'combat' && (
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.toggleNightMode();
              }}
              className={`pointer-events-auto touch-none min-w-[40px] min-h-[40px] px-2 rounded-xl border flex items-center justify-center transition-colors ${
                hud.isNightMode
                  ? 'bg-emerald-500/25 text-emerald-300 border-emerald-400/60'
                  : 'bg-[#0B0F17]/88 border-white/15 text-slate-200 hover:bg-[#1a2234]'
              }`}
              title={hud.isNightMode ? 'Cambiar a modo Día' : 'Cambiar a modo Noche (Mira Nocturna)'}
              aria-label={hud.isNightMode ? 'Cambiar a día' : 'Cambiar a noche'}
            >
              {hud.isNightMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          )}

          {hud.mode === 'training' && hud.phase === 'combat' && (
            <button
              tabIndex={-1}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => {
                resetAllInputs();
                const next = !showArmory;
                setShowArmory(next);
                if (next) {
                  setShowEmotes(false);
                  setShowScopesBag(false);
                  engineRef.current?.cancelEmote();
                }
              }}
              className="pointer-events-auto touch-none min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1 justify-center shadow-lg"
              title="Añadir armas y miras a tu equipamiento"
            >
              <Backpack className="w-4 h-4" />
              <span>+ Armas</span>
            </button>
          )}

          {hud.phase === 'combat' && hud.activeEmote && (
            <button
              type="button"
              tabIndex={-1}
              onPointerDown={(e) => {
                e.stopPropagation();
                engineRef.current?.cancelEmote();
                setShowEmotes(false);
              }}
              className="pointer-events-auto touch-none min-w-[40px] min-h-[40px] px-2.5 rounded-xl bg-rose-600/92 hover:bg-rose-500 border border-rose-300/70 text-white font-display font-bold text-xs flex items-center gap-1 justify-center shadow-lg transition-colors"
              title="Cancelar emote"
              aria-label="Cancelar emote"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Emote</span>
            </button>
          )}

          {hud.phase === 'combat' && (
            <div className="relative pointer-events-auto">
              <button
                tabIndex={-1}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  setShowScopesBag(false);
                  setShowEmotes((v) => !v);
                }}
                className={`touch-none min-w-[40px] min-h-[40px] px-2 rounded-xl border flex items-center justify-center transition-colors ${
                  showEmotes
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-[#0B0F17]/88 border-white/15 text-amber-300 hover:bg-[#1a2234]'
                }`}
                title="Menú de Emotes"
                aria-label="Menú de Emotes"
              >
                <Smile className="w-4 h-4" />
              </button>

              {showEmotes && (
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  className="absolute top-full right-0 mt-1.5 w-48 rounded-xl bg-[#0B0F17]/95 border border-amber-400/50 p-1.5 shadow-2xl space-y-1 z-40"
                >
                  {hud.activeEmote && (
                    <button
                      type="button"
                      onClick={() => {
                        engineRef.current?.cancelEmote();
                        setShowEmotes(false);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg text-left flex items-center gap-1.5 text-xs font-semibold bg-rose-600/25 hover:bg-rose-600/40 text-rose-200 border border-rose-400/50"
                    >
                      <X className="w-3.5 h-3.5 shrink-0" />
                      <span>Cancelar emote</span>
                    </button>
                  )}
                  {EMOTE_DEFS.filter((em) => {
                    if (em.id === 'ascenso_angelical' && !hasAscensoEmote) return false;
                    const linkedSkin = getEvoSkinForEmote(em.id);
                    const unlockedByEvo =
                      linkedSkin !== null &&
                      ownedWeaponSkinIds.includes(linkedSkin) &&
                      getEvoLevelForSkin(linkedSkin, evoLevels) >= 7;
                    if (em.source === 'store' && !hasUnlockedEmote(em.id, ownedEmotes, ownedWeaponSkinIds, evoLevels)) {
                      return false;
                    }
                    return equippedEmotes.includes(em.id) || unlockedByEvo;
                  }).map((em) => (
                    <button
                      key={em.id}
                      onClick={() => {
                        engineRef.current?.triggerEmote(em.id);
                        setShowEmotes(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-1 text-xs font-semibold ${
                        em.id === 'abismo_cosmico_awm'
                          ? 'bg-gradient-to-r from-zinc-900/90 via-purple-700/40 to-fuchsia-600/30 hover:via-purple-600/55 text-purple-100 border border-purple-400/60'
                          : em.id === 'cromatico_mp40'
                            ? 'bg-gradient-to-r from-teal-500/20 to-purple-600/30 hover:from-teal-500/35 hover:to-purple-600/45 text-purple-100 border border-purple-400/50'
                            : em.id === 'ascenso_angelical'
                              ? 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border border-amber-400/50'
                              : 'bg-white/8 hover:bg-white/15 text-white'
                      }`}
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        {em.id === 'ascenso_angelical' && <Feather className="w-3.5 h-3.5 shrink-0" />}
                        {em.name}
                      </span>
                    </button>
                  ))}
                  {EMOTE_DEFS.filter((em) => {
                    const linkedSkin = getEvoSkinForEmote(em.id);
                    const unlockedByEvo =
                      linkedSkin !== null &&
                      ownedWeaponSkinIds.includes(linkedSkin) &&
                      getEvoLevelForSkin(linkedSkin, evoLevels) >= 7;
                    return (
                      (em.id !== 'ascenso_angelical' || hasAscensoEmote) &&
                      (em.source !== 'store' || hasUnlockedEmote(em.id, ownedEmotes, ownedWeaponSkinIds, evoLevels)) &&
                      (equippedEmotes.includes(em.id) || unlockedByEvo)
                    );
                  }).length === 0 && (
                    <div className="px-2 py-2 text-[11px] text-slate-400 text-center">
                      Sin emotes equipados en Inventario
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            tabIndex={-1}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              setShowEmotes(false);
              setShowScopesBag(false);
              onOpenSettings();
            }}
            className="pointer-events-auto touch-none min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-[#0B0F17]/88 border border-white/15 text-slate-200 hover:bg-[#1a2234]"
            aria-label="Ajustes en partida"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>

        {/* Miras & Backpack Drawer (pinned to outer top-right edge so it never clips on mobile) */}
        {hud.phase === 'combat' && !isSpectating && showScopesBag && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className="pointer-events-auto w-[292px] sm:w-[310px] rounded-sm bg-[#0B0F17]/96 border border-sky-400/30 p-3 shadow-2xl space-y-2.5 z-40"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <div className="flex items-center gap-1.5">
                <Crosshair className="w-4 h-4 text-sky-400 shrink-0" />
                <span className="font-display font-bold text-sm text-white">Miras</span>
                <span className="text-[11px] font-mono-hud text-slate-400 tabular-nums">
                  {scopeBag.length}/{SCOPE_BAG_MAX}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowScopesBag(false)}
                className="min-w-[30px] min-h-[30px] rounded-sm bg-white/8 hover:bg-white/16 text-slate-300 flex items-center justify-center"
                aria-label="Cerrar miras"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Equipped weapons */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-hud uppercase tracking-wider text-slate-400">
                Equipadas
              </div>
              {([0, 1] as const).map((slotIdx) => {
                const slot = hud.slots[slotIdx];
                const wDef = slot ? WEAPONS[slot.weaponId] : null;
                const resScope = slot ? resolveSlotScope(slot) : null;
                const scDef = resScope ? SCOPES[resScope] : null;
                const defScope = slot ? getDefaultScopeForWeapon(slot.weaponId) : undefined;
                const canDetach = Boolean(slot && slot.scope && slot.scope !== 'red_dot' && slot.scope !== defScope);
                const compatText = slot
                  ? getCompatibleScopes(slot.weaponId)
                      .map((sid) => SCOPES[sid].shortName)
                      .join(' · ')
                  : '';
                return (
                  <div
                    key={slotIdx}
                    className="px-2.5 py-2 rounded-sm bg-white/[0.04] border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 leading-tight">
                      <div className="text-xs font-display font-bold text-white truncate">
                        {slotIdx + 1}. {wDef ? wDef.name : 'Ranura vacía'}
                      </div>
                      <div
                        className="text-[11px] font-mono-hud truncate"
                        style={{ color: scDef ? scDef.color : '#64748b' }}
                      >
                        {scDef ? `${scDef.name} (${scDef.zoomLabel})` : 'Sin arma'}
                      </div>
                      {compatText && (
                        <div className="text-[9px] font-mono-hud text-slate-400 truncate mt-0.5">
                          Acepta: {compatText}
                        </div>
                      )}
                    </div>
                    {canDetach && (
                      <button
                        type="button"
                        onClick={() => engineRef.current?.unequipScopeFromSlot(slotIdx)}
                        className="min-h-[30px] px-2 rounded-sm bg-white/8 hover:bg-rose-500/25 border border-white/12 text-[11px] font-semibold text-slate-200 hover:text-rose-200 shrink-0"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Backpack scopes */}
            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-hud uppercase tracking-wider text-slate-400">
                En mochila
              </div>
              {scopeBag.length === 0 ? (
                <div className="px-2.5 py-3 rounded-sm bg-white/[0.025] border border-white/8 text-[11px] text-slate-400 text-center">
                  Recoge miras por el mapa o cómpralas en la pestaña Miras de la tienda.
                </div>
              ) : (
                <div className="max-h-48 overflow-y-auto touch-pan-y space-y-1.5 pr-0.5">
                  {scopeBag.map((entry) => {
                    const sc = SCOPES[entry.scopeId];
                    const s0 = hud.slots[0];
                    const s1 = hud.slots[1];
                    const same0 = Boolean(s0 && resolveSlotScope(s0) === entry.scopeId);
                    const same1 = Boolean(s1 && resolveSlotScope(s1) === entry.scopeId);
                    const ok0 = Boolean(s0 && !same0 && canEquipScope(s0.weaponId, entry.scopeId));
                    const ok1 = Boolean(s1 && !same1 && canEquipScope(s1.weaponId, entry.scopeId));
                    return (
                      <div
                        key={entry.uid}
                        className="px-2 py-1.5 rounded-sm bg-white/[0.04] border border-white/10 flex items-center justify-between gap-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Crosshair
                            className="w-3.5 h-3.5 shrink-0"
                            style={{ color: sc.color }}
                          />
                          <div className="min-w-0 leading-tight">
                            <div className="text-xs font-display font-bold text-white truncate">
                              {sc.name}
                            </div>
                            <div className="text-[10px] font-mono-hud text-slate-400 truncate">
                              {getScopeCompatHint(entry.scopeId)}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={!ok0}
                            onClick={() => engineRef.current?.equipScopeFromBag(entry.uid, 0)}
                            className={`min-w-[30px] min-h-[30px] px-1.5 rounded-sm text-[10px] font-mono-hud font-bold border ${
                              ok0
                                ? 'bg-amber-500/20 hover:bg-amber-500 text-amber-200 hover:text-slate-950 border-amber-400/50'
                                : 'bg-white/[0.02] text-slate-600 border-white/6 cursor-not-allowed'
                            }`}
                            title={
                              same0
                                ? 'Ya equipada en Arma 1'
                                : ok0
                                  ? 'Equipar en Arma 1'
                                  : `No compatible (${getScopeCompatHint(entry.scopeId)})`
                            }
                          >
                            {same0 ? '✓1' : '→1'}
                          </button>
                          <button
                            type="button"
                            disabled={!ok1}
                            onClick={() => engineRef.current?.equipScopeFromBag(entry.uid, 1)}
                            className={`min-w-[30px] min-h-[30px] px-1.5 rounded-sm text-[10px] font-mono-hud font-bold border ${
                              ok1
                                ? 'bg-sky-500/20 hover:bg-sky-500 text-sky-200 hover:text-slate-950 border-sky-400/50'
                                : 'bg-white/[0.02] text-slate-600 border-white/6 cursor-not-allowed'
                            }`}
                            title={
                              same1
                                ? 'Ya equipada en Arma 2'
                                : ok1
                                  ? 'Equipar en Arma 2'
                                  : `No compatible (${getScopeCompatHint(entry.scopeId)})`
                            }
                          >
                            {same1 ? '✓2' : '→2'}
                          </button>
                          <button
                            type="button"
                            onClick={() => engineRef.current?.dropScopeFromBag(entry.uid)}
                            className="min-w-[30px] min-h-[30px] rounded-sm bg-white/5 hover:bg-rose-500/25 border border-white/10 text-slate-400 hover:text-rose-200 flex items-center justify-center"
                            title="Soltar mira"
                            aria-label={`Soltar ${sc.name}`}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* BR FF Coins Balance */}
        {hud.mode === 'br_bermuda' && hud.brVending && (
          <div className="px-2.5 py-1 rounded-sm bg-[#0B0F17]/90 border border-amber-400/40 flex items-center gap-1.5 text-xs font-mono-hud shadow pointer-events-none">
            <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="font-bold text-amber-300 tabular-nums">
              ${hud.brVending.coins.toLocaleString('es-ES')}
            </span>
            {hud.brVending.lastCoinEvent && (
              <>
                <span className="text-white/20" aria-hidden="true">·</span>
                <span className="text-[11px] font-semibold text-emerald-400 tabular-nums whitespace-nowrap">
                  +${hud.brVending.lastCoinEvent.amount} {hud.brVending.lastCoinEvent.label}
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* BR DROP PLANE BOARDING / ON-BOARD STATUS (Battle Royale only) */}
      {hud.mode === 'br_bermuda' && hud.phase === 'plane' && hud.brDrop && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none ${
            isLandscapeLayout ? 'top-3' : 'top-[108px]'
          }`}
        >
          {hud.brDrop.stage === 'waiting' ? (
            <div className="w-[248px] sm:w-[296px] rounded-sm bg-[#0B0F17]/92 border border-amber-400/55 shadow-2xl px-3.5 py-2">
              <div className="flex items-center justify-between text-[10px] font-display font-bold tracking-wider uppercase">
                <span className="flex items-center gap-1.5 text-amber-300">
                  <Plane className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Avión de salto
                </span>
                <span className="flex items-center gap-1 font-mono-hud text-white tabular-nums">
                  <Users className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                  {hud.brDrop.joinedCount} / {hud.brDrop.targetCount}
                </span>
              </div>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-slate-200 truncate">
                  {hud.brDrop.waitSecLeft <= 5
                    ? 'Prepárate para saltar'
                    : hud.brDrop.joinedCount >= hud.brDrop.targetCount
                      ? 'Sala completa · Despegando'
                      : 'Esperando jugadores'}
                </span>
                <span
                  className={`font-display font-extrabold text-xl leading-none tabular-nums ${
                    hud.brDrop.waitSecLeft <= 5 ? 'text-amber-300' : 'text-white'
                  }`}
                >
                  {hud.brDrop.waitSecLeft}s
                </span>
              </div>
              <div className="mt-1.5 h-1 bg-white/12 overflow-hidden">
                <div
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(
                        100,
                        ((hud.brDrop.waitTotalSec - hud.brDrop.waitSecLeft) /
                          Math.max(1, hud.brDrop.waitTotalSec)) *
                          100
                      )
                    )}%`,
                  }}
                  className={`h-full transition-[width] duration-300 ${
                    hud.brDrop.waitSecLeft <= 5 ? 'bg-orange-400' : 'bg-amber-400'
                  }`}
                />
              </div>
            </div>
          ) : (
            <div className="px-3.5 py-1.5 rounded-sm bg-[#0B0F17]/90 border border-amber-400/55 shadow-xl flex items-center gap-2 text-xs font-mono-hud text-slate-100 whitespace-nowrap">
              <Plane className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="font-display font-bold uppercase tracking-wide text-slate-300">
                En el avión
              </span>
              <span className="font-bold text-white tabular-nums">{hud.brDrop.onBoardCount}</span>
              <span className="text-white/25" aria-hidden="true">·</span>
              <span className="font-display font-bold uppercase text-emerald-400">Rampa abierta</span>
            </div>
          )}
        </div>
      )}

      {/* BR ICONIC TAGLINE BANNER (Battle Royale only) */}
      {hud.mode === 'br_bermuda' && hud.brDrop?.taglineVisible && (
        <div
          key={`br-tagline-${hud.brDrop.stage}`}
          className={`absolute left-1/2 z-30 pointer-events-none animate-evo-banner-in w-[min(92vw,680px)] ${
            isLandscapeLayout ? 'top-[22%]' : 'top-[32%]'
          }`}
        >
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-amber-400/90 to-transparent" />
          <div className="bg-gradient-to-r from-transparent via-[#0B0F17]/92 to-transparent px-6 sm:px-12 py-3 sm:py-3.5 text-center">
            <div className="text-[10px] sm:text-[11px] font-display font-bold uppercase tracking-[0.28em] text-amber-300">
              Bermuda · {hud.brDrop.targetCount} jugadores
            </div>
            <div className="mt-0.5 font-display font-extrabold text-lg sm:text-2xl md:text-3xl tracking-wide text-white [text-wrap:balance] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
              Battle Royale, es tu estilo de la batalla
            </div>
          </div>
          <div className="h-[1px] w-full bg-gradient-to-r from-transparent via-orange-500/85 to-transparent" />
        </div>
      )}

      {/* PLANE / SKYDIVING / PARACHUTE CTA */}
      {(hud.phase === 'plane' || hud.phase === 'skydiving' || hud.phase === 'parachute') && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2.5 pointer-events-none">
          <div className="px-3.5 py-1.5 rounded-sm bg-[#0B0F17]/88 border border-white/15 text-xs font-mono-hud text-slate-200 whitespace-nowrap tabular-nums">
            {hud.phase === 'plane'
              ? hud.brDrop?.stage === 'waiting'
                ? 'ESPERA EN VUELO · '
                : 'EN VUELO · '
              : hud.phase === 'skydiving'
                ? 'TABLA ACTIVA · '
                : 'PARACAÍDAS · '}
            ALTITUD {hud.altitude}m · VELOCIDAD {hud.speedKmh} km/h
          </div>
          {hud.phase === 'plane' && hud.brDrop?.stage === 'waiting' && (
            <div className="px-3 py-1 rounded-sm bg-[#0B0F17]/82 border border-amber-400/30 text-[11px] font-medium text-amber-100/95 text-center max-w-[90vw]">
              Todos saltan del avión al llegar a 0 · Arrastra para ver alrededor
            </div>
          )}
          {hud.phase === 'plane' && hud.canJumpFromPlane && (
            <button
              {...makeActionBtn('plane_jump', () => engineRef.current?.jumpFromPlane())}
              className={`pointer-events-auto touch-none min-h-[50px] px-7 py-2.5 rounded-sm bg-amber-500 hover:bg-amber-400 border border-amber-200/70 text-slate-950 font-display font-extrabold text-base tracking-wide shadow-2xl whitespace-nowrap transition-transform ${
                pressedBtns.plane_jump ? 'scale-95' : ''
              }`}
            >
              SALTAR DEL AVIÓN ({formatKeyCode(kb.interact)})
            </button>
          )}
          {hud.phase === 'skydiving' && (
            <button
              {...makeActionBtn('open_para', () => engineRef.current?.openParachute())}
              className={`pointer-events-auto touch-none min-h-[48px] px-7 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-base tracking-wide shadow-xl whitespace-nowrap transition-transform ${
                pressedBtns.open_para ? 'scale-95' : ''
              }`}
            >
              ABRIR PARACAÍDAS
            </button>
          )}
        </div>
      )}

      {/* RELOAD / HEALING PROGRESS BAR */}
      {(hud.isReloading || hud.isHealing) && !hud.finishing && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 w-48 px-3 py-2 rounded-xl bg-[#0B0F17]/90 border border-white/15 pointer-events-none ${
            isLandscapeLayout ? 'bottom-32' : 'bottom-[296px]'
          }`}
        >
          <div className="flex justify-between text-[11px] font-semibold text-white mb-1">
            <span>{hud.isHealing ? 'Curando con Botiquín...' : 'Recargando...'}</span>
            <span className="font-mono-hud">
              {Math.round((hud.isHealing ? hud.healProgress : hud.reloadProgress) * 100)}%
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
            <div
              style={{ width: `${(hud.isHealing ? hud.healProgress : hud.reloadProgress) * 100}%` }}
              className={`h-full ${hud.isHealing ? 'bg-emerald-400' : 'bg-amber-400'}`}
            />
          </div>
        </div>
      )}

      {/* ACTIVE FINISHER (REMATE) PROGRESS BAR */}
      {hud.phase === 'combat' && hud.finishing && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 z-30 w-60 px-3 py-2 rounded-xl bg-[#14070a]/95 border border-red-400/80 shadow-2xl pointer-events-none ${
            isLandscapeLayout ? 'bottom-32' : 'bottom-[296px]'
          }`}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-white mb-1.5">
            <span className="inline-flex items-center gap-1.5 truncate">
              <Skull className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="truncate">Rematando a {hud.finishing.targetName}</span>
            </span>
            {hud.finishing.canCancel && (
              <button
                {...makeActionBtn('cancel_finish', () => engineRef.current?.cancelFinisher())}
                className="pointer-events-auto touch-none px-2 py-0.5 rounded bg-white/12 hover:bg-white/22 border border-white/20 text-[10px] font-bold text-slate-100 shrink-0"
              >
                Cancelar
              </button>
            )}
          </div>
          <div className="h-1.5 rounded-full bg-red-950 overflow-hidden">
            <div
              style={{ width: `${Math.round(hud.finishing.progress * 100)}%` }}
              className="h-full bg-gradient-to-r from-red-500 to-amber-400"
            />
          </div>
        </div>
      )}

      {/* NEARBY BR VENDING MACHINE PROMPT */}
      {hud.mode === 'br_bermuda' &&
        hud.phase === 'combat' &&
        !isSpectating &&
        !hud.finishing &&
        hud.brVending?.nearby &&
        !brShopOpen && (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none ${
              isLandscapeLayout
                ? hud.nearbyLoot.length > 0
                  ? 'bottom-[164px]'
                  : 'bottom-28'
                : hud.finishTarget
                  ? 'bottom-[402px]'
                  : hud.nearbyLoot.length > 0
                    ? 'bottom-[340px]'
                    : 'bottom-[290px]'
            }`}
          >
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.preventDefault();
                openBrShop();
              }}
              onClick={(e) => {
                e.stopPropagation();
                openBrShop();
              }}
              className="pointer-events-auto touch-none min-h-[44px] px-4 py-2 rounded-sm bg-[#0b1222]/96 hover:bg-[#131f38] active:scale-95 border border-amber-400/85 text-white shadow-xl flex items-center gap-2 whitespace-nowrap transition-transform"
            >
              <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="font-display font-bold text-xs sm:text-sm">
                Tienda · {hud.brVending.nearby.name}
              </span>
              {hud.brVending.fallenAllies.length > 0 && (
                <span className="text-xs font-mono-hud font-bold text-sky-300 tabular-nums">
                  · Revivir ({hud.brVending.fallenAllies.length})
                </span>
              )}
              <span className="text-[11px] font-mono-hud text-amber-300">
                (B / {formatKeyCode(kb.interact)})
              </span>
            </button>
          </div>
        )}

      {/* SCOPE EQUIP / PICKUP TOAST */}
      {hud.phase === 'combat' && hud.scopeToast && !isSpectating && (
        <div
          key={hud.scopeToast.time}
          className={`absolute left-1/2 -translate-x-1/2 pointer-events-none z-30 px-3 py-1 rounded-sm bg-[#0B0F17]/94 border text-xs font-mono-hud font-semibold whitespace-nowrap shadow-lg ${
            isLandscapeLayout ? 'bottom-40' : 'bottom-[338px]'
          }`}
          style={{
            borderColor: `${SCOPES[hud.scopeToast.scopeId]?.color ?? '#38bdf8'}88`,
            color: SCOPES[hud.scopeToast.scopeId]?.color ?? '#e2e8f0',
          }}
        >
          {hud.scopeToast.label}
        </div>
      )}

      {/* NEARBY LOOT PICKUP STRIP */}
      {hud.phase === 'combat' && !isSpectating && !hud.finishing && hud.nearbyLoot.length > 0 && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 flex items-center gap-2 pointer-events-none max-w-[92%] overflow-x-auto ${
            isLandscapeLayout ? 'bottom-28' : 'bottom-[290px]'
          }`}
        >
          {hud.nearbyLoot.map((item) => {
            const sc = item.type === 'scope' && item.scopeId ? SCOPES[item.scopeId] : null;
            return (
              <button
                key={item.id}
                {...makeActionBtn(`loot_${item.id}`, () => engineRef.current?.pickupLootById(item.id))}
                style={sc ? { borderColor: `${sc.color}b3`, color: sc.color } : undefined}
                className={`pointer-events-auto touch-none min-h-[40px] px-3.5 py-2 rounded-xl bg-[#0B0F17]/92 border text-xs font-semibold hover:bg-amber-500/20 shadow-lg whitespace-nowrap transition-transform ${
                  sc
                    ? ''
                    : item.type === 'coin'
                      ? 'border-yellow-400/80 text-yellow-200 tabular-nums'
                      : 'border-amber-400/60 text-amber-200'
                } ${pressedBtns[`loot_${item.id}`] ? 'scale-95' : ''}`}
              >
                + {item.label}
                {sc ? ` · ${sc.idealLabel}` : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* CONTEXTUAL SPECIAL "REMATAR" FINISHER BUTTON */}
      {hud.phase === 'combat' && !isSpectating && hud.finishTarget && !hud.finishing && (() => {
        const radius = 38;
        const circumference = 2 * Math.PI * radius;
        const dashOffset = circumference * (1 - hud.finishTarget.bleedRatio);
        return (
          <div
            key={hud.finishTarget.id}
            style={{ opacity: Math.min(1, hudOpacity + 0.08) }}
            className={`absolute z-30 flex flex-col items-center gap-1 pointer-events-none animate-finisher-pop ${
              isLandscapeLayout
                ? 'left-[62%] top-[59%] -translate-x-1/2 -translate-y-1/2'
                : 'left-1/2 -translate-x-1/2 bottom-[346px]'
            }`}
          >
            <div className="relative">
              <svg
                viewBox="0 0 84 84"
                className="absolute -inset-[5px] w-[calc(100%+10px)] h-[calc(100%+10px)] -rotate-90 pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="rgba(69, 10, 10, 0.85)"
                  strokeWidth="4"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={radius}
                  fill="none"
                  stroke="#fbbf24"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <button
                {...makeActionBtn('finish', () => engineRef.current?.tryFinishNearbyEnemy())}
                className={`relative pointer-events-auto touch-none w-[70px] h-[70px] sm:w-[76px] sm:h-[76px] rounded-full bg-gradient-to-b from-red-500 via-red-600 to-red-900 border-2 border-amber-300 text-white flex flex-col items-center justify-center gap-0.5 shadow-[0_6px_22px_rgba(220,38,38,0.55)] transition-transform ${
                  pressedBtns.finish ? 'scale-95 from-red-400' : 'hover:from-red-400'
                }`}
                title={`Rematar enemigo caído (${formatKeyCode(kb.interact)})`}
                aria-label={`Rematar a ${hud.finishTarget.name}`}
              >
                <Skull className="w-6 h-6 sm:w-7 sm:h-7 text-amber-100 drop-shadow" />
                <span className="text-[10px] font-display font-extrabold tracking-wider leading-none">
                  REMATAR
                </span>
              </button>
              {settings.showDesktopHints && (
                <span className="hidden md:flex absolute -top-1 -right-1 min-w-[20px] h-[20px] px-1 rounded bg-[#0B0F17] border border-amber-300 text-[10px] font-mono-hud font-bold text-amber-300 items-center justify-center pointer-events-none shadow">
                  {formatKeyCode(kb.interact)}
                </span>
              )}
            </div>
            <div className="px-2 py-0.5 rounded bg-[#0B0F17]/92 border border-red-400/60 text-[10px] font-mono-hud text-amber-100 whitespace-nowrap shadow">
              {hud.finishTarget.name} · {hud.finishTarget.distance.toFixed(1)}m
            </div>
          </div>
        );
      })()}

      {/* CUSTOMIZABLE COMBAT TOUCH CONTROLS */}
      {hud.phase === 'combat' && !isSpectating && (
        <>
          {activeSkillDef && (
            <button
              {...makeActionBtn('skill', () => engineRef.current?.activateSkill())}
              disabled={hud.skillCooldownLeft > 0}
              style={ctrlStyle('skill')}
              className={`absolute pointer-events-auto touch-none min-w-[48px] min-h-[48px] px-2.5 rounded-full border flex flex-col items-center justify-center text-[10px] font-bold transition-transform ${
                pressedBtns.skill ? 'scale-95 ' : ''
              }${
                hud.skillActiveLeft > 0
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : hud.skillCooldownLeft > 0
                    ? 'bg-[#0B0F17]/80 text-slate-400 border-white/15'
                    : 'bg-[#0B0F17]/90 text-cyan-300 border-cyan-400/60'
              }`}
              title={`${activeSkillDef.name} (${formatKeyCode(kb.skill)})`}
            >
              <Sparkles className="w-4 h-4" />
              <span>
                {hud.skillActiveLeft > 0
                  ? `${Math.ceil(hud.skillActiveLeft)}s`
                  : hud.skillCooldownLeft > 0
                    ? `${Math.ceil(hud.skillCooldownLeft)}s`
                    : activeSkillDef.shortLabel}
              </span>
            </button>
          )}

          {/* Medkit */}
          <button
            {...makeActionBtn('medkit', () => engineRef.current?.useMedkit())}
            style={ctrlStyle('medkit')}
            className={`absolute pointer-events-auto touch-none min-w-[48px] min-h-[48px] rounded-full bg-[#0B0F17]/88 border border-emerald-400/50 text-emerald-300 flex flex-col items-center justify-center transition-transform ${
              pressedBtns.medkit ? 'scale-95 bg-emerald-500/30' : ''
            }`}
            title={`Botiquín (${formatKeyCode(kb.medkit)})`}
          >
            <HeartPulse className="w-4 h-4" />
            <span className="text-[10px] font-mono-hud font-bold">{hud.medkits}</span>
          </button>

          {/* Gloo Wall (Pared Gloo) */}
          <button
            {...makeActionBtn('gloo', () => engineRef.current?.deployGlooWall())}
            style={ctrlStyle('gloo')}
            className={`absolute pointer-events-auto touch-none min-w-[56px] min-h-[56px] rounded-full bg-sky-500/25 border-2 border-sky-400 text-sky-200 flex flex-col items-center justify-center shadow-lg transition-transform ${
              pressedBtns.gloo ? 'scale-95 bg-sky-400/45' : ''
            }`}
            title={`Pared Gloo (${formatKeyCode(kb.gloo)})`}
          >
            <Shield className="w-5 h-5" />
            <span className="text-[9px] font-display font-bold leading-none mt-0.5">
              GLOO {hud.glooWalls}
            </span>
          </button>

          {/* Crouch */}
          <button
            {...makeActionBtn('crouch', () => engineRef.current?.toggleCrouch())}
            style={ctrlStyle('crouch')}
            className={`absolute pointer-events-auto touch-none min-w-[46px] min-h-[46px] rounded-full border text-xs font-bold flex items-center justify-center transition-transform ${
              pressedBtns.crouch ? 'scale-95 ' : ''
            }${
              hud.isCrouching
                ? 'bg-amber-500 text-slate-950 border-amber-300'
                : 'bg-[#0B0F17]/88 text-slate-200 border-white/20'
            }`}
            title={`Agacharse (${formatKeyCode(kb.crouch)})`}
          >
            AG
          </button>

          {/* Reload */}
          <button
            {...makeActionBtn('reload', () => engineRef.current?.reload())}
            style={ctrlStyle('reload')}
            className={`absolute pointer-events-auto touch-none min-w-[46px] min-h-[46px] rounded-full bg-[#0B0F17]/88 border border-white/20 text-slate-200 flex items-center justify-center transition-transform ${
              pressedBtns.reload ? 'scale-95 bg-white/20' : ''
            }`}
            title={`Recargar (${formatKeyCode(kb.reload)})`}
          >
            <RotateCw className="w-5 h-5" />
          </button>

          {/* ADS */}
          <button
            {...makeActionBtn('ads', () => engineRef.current?.toggleAds())}
            disabled={activeWep.category === 'MELEE'}
            style={ctrlStyle('ads')}
            className={`absolute pointer-events-auto touch-none min-w-[52px] min-h-[52px] rounded-full border flex flex-col items-center justify-center transition-transform ${
              pressedBtns.ads ? 'scale-95 ' : ''
            }${
              activeWep.category === 'MELEE'
                ? 'bg-[#0B0F17]/55 text-slate-600 border-white/10 cursor-not-allowed'
                : hud.isAds
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-[#0B0F17]/88 text-white border-white/25'
            }`}
            title="Apuntar / Mira (Clic Derecho)"
          >
            <Crosshair className="w-5 h-5" />
            {equippedActiveScope && (
              <span
                className="text-[9px] font-mono-hud font-extrabold leading-none mt-0.5"
                style={
                  hud.isAds
                    ? undefined
                    : {
                        color:
                          equippedActiveScope === 'red_dot'
                            ? '#cbd5e1'
                            : SCOPES[equippedActiveScope].color,
                      }
                }
              >
                {SCOPES[equippedActiveScope].shortName}
              </span>
            )}
          </button>

          {/* Jump */}
          <button
            {...makeActionBtn('jump', () => engineRef.current?.jump())}
            style={ctrlStyle('jump')}
            className={`absolute pointer-events-auto touch-none min-w-[50px] min-h-[50px] rounded-full bg-[#0B0F17]/88 border border-white/25 text-white text-xs font-bold flex items-center justify-center transition-transform ${
              pressedBtns.jump ? 'scale-95 bg-white/20' : ''
            }`}
            title={`Saltar (${formatKeyCode(kb.jump)})`}
          >
            SALT
          </button>

          {/* Big Drag-to-Headshot Fire Button */}
          <button
            tabIndex={-1}
            onContextMenu={(e) => e.preventDefault()}
            onPointerDown={handleFireDown}
            style={ctrlStyle('fire')}
            className={`absolute pointer-events-auto touch-none w-[74px] h-[74px] sm:w-[82px] sm:h-[82px] rounded-full bg-amber-500/90 hover:bg-amber-400 border-4 border-amber-200/80 text-slate-950 flex flex-col items-center justify-center shadow-xl transition-transform ${
              pressedBtns.fire ? 'scale-95 bg-amber-400' : ''
            }`}
            title="Disparar (Clic Izq · Arrastra arriba para headshot)"
          >
            <Zap className="w-7 h-7 fill-slate-950" />
            <span className="text-[10px] font-display font-bold tracking-wider">FUEGO</span>
          </button>

          {/* WEAPON SWITCHER + EP + HP + ARMOR BAR */}
          <div
            style={ctrlStyle('weapons')}
            className="absolute w-[290px] sm:w-[300px] flex flex-col items-center gap-1.5 pointer-events-none"
          >
            <div className="w-full grid grid-cols-3 gap-1.5 pointer-events-none">
              {([0, 1, 2] as const).map((idx) => {
                const slot = hud.slots[idx];
                const isActive = !hud.activeEmote && hud.activeSlot === idx;
                const def = slot ? WEAPONS[slot.weaponId] : null;
                const eqSkinId = slot ? equippedWeaponSkins[slot.weaponId] : null;
                const eqSkin = eqSkinId
                  ? WEAPON_SKINS.find((s) => s.id === eqSkinId && s.weaponId === slot?.weaponId)
                  : null;
                return (
                  <button
                    key={idx}
                    {...makeActionBtn(`slot_${idx}`, () => engineRef.current?.switchSlot(idx))}
                    disabled={!slot}
                    style={
                      eqSkin && !isActive
                        ? { borderColor: `${eqSkin.accentColor}88` }
                        : undefined
                    }
                    className={`pointer-events-auto touch-none min-h-[42px] px-2 py-1 rounded-lg border text-left transition-transform ${
                      pressedBtns[`slot_${idx}`] ? 'scale-95 ' : ''
                    }${
                      isActive
                        ? 'bg-amber-500/22 border-amber-400 text-white'
                        : slot
                          ? 'bg-[#0B0F17]/88 border-white/15 text-slate-300'
                          : 'bg-[#0B0F17]/55 border-white/8 text-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-1 min-w-0">
                      {eqSkin && (
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: eqSkin.accentColor }}
                        />
                      )}
                      <span className="text-[11px] font-display font-bold truncate">
                        {eqSkin ? eqSkin.name : def ? def.name : 'Vacío'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono-hud text-slate-300">
                      <span className="tabular-nums truncate">
                        {slot && WEAPONS[slot.weaponId].category !== 'MELEE'
                          ? `${slot.magAmmo}/${slot.reserveAmmo}`
                          : slot
                            ? 'Cuerpo'
                            : '--'}
                      </span>
                      {slot && def && def.category !== 'MELEE' && (() => {
                        const slotScope = resolveSlotScope(slot);
                        return (
                          <span
                            className="text-[9px] font-extrabold shrink-0"
                            style={{
                              color:
                                slotScope === 'red_dot' ? '#94a3b8' : SCOPES[slotScope].color,
                            }}
                          >
                            {SCOPES[slotScope].shortName}
                          </span>
                        );
                      })()}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="w-full px-2.5 py-1.5 rounded-xl bg-[#0B0F17]/90 border border-white/15 pointer-events-none">
              <div className="flex items-center justify-between text-[10px] font-mono-hud text-slate-300 mb-1">
                <span>
                  HP <strong className="text-white">{hud.hp}</strong>/{hud.maxHp}
                </span>
                <span className="text-amber-300">EP {hud.ep}</span>
                <span>
                  Chaleco Nv.{hud.vestLevel} · Casco Nv.{hud.helmetLevel}
                </span>
              </div>
              <div className="h-1 rounded-full bg-white/10 mb-1 overflow-hidden">
                <div
                  style={{ width: `${(hud.ep / hud.maxEp) * 100}%` }}
                  className="h-full bg-amber-400"
                />
              </div>
              <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
                <div
                  style={{ width: `${(hud.hp / hud.maxHp) * 100}%` }}
                  className={`h-full transition-all duration-150 ${
                    hud.hp > 80 ? 'bg-slate-100' : 'bg-red-500'
                  }`}
                />
              </div>
            </div>

            {settings.showDesktopHints && (
              <div className="hidden md:block text-[10px] text-slate-300/85 bg-[#0B0F17]/80 px-2.5 py-0.5 rounded border border-white/10 whitespace-nowrap pointer-events-none">
                WASD Mover · {formatKeyCode(kb.jump)} Saltar · {formatKeyCode(kb.gloo)} Gloo · {formatKeyCode(kb.medkit)} Botiquín · {formatKeyCode(kb.reload)} Recargar · {formatKeyCode(kb.crouch)} Agachar{hud.finishTarget ? ` · ${formatKeyCode(kb.interact)} Rematar` : ''}
              </div>
            )}
          </div>
        </>
      )}

      {/* SPECTATOR MODE OVERLAY (when eliminated in Clash Squad while Vengadores teammates fight) */}
      {isSpectating && hud.spectating && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[94%] max-w-[460px] rounded-xl bg-[#0B0F17]/94 border border-sky-400/55 p-3 shadow-2xl space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="w-4 h-4 text-sky-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-[10px] font-mono-hud uppercase tracking-wider text-sky-300">
                  {hud.mode === 'br_bermuda'
                    ? `Espectando tu equipo · ${BR_TEAM_SIZE_META[hud.brTeamSize ?? 'duo'].label}`
                    : 'Espectando Equipo Vengadores'}
                </div>
                <div className="font-display font-bold text-sm text-white truncate">
                  {hud.spectating.targetName ?? 'Buscando compañero...'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {hud.spectating.teammates.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.cycleSpectate(-1)}
                    className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-white flex items-center gap-1"
                    title="Compañero anterior"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Anterior</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.cycleSpectate(1)}
                    className="h-8 px-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold flex items-center gap-1"
                    title="Siguiente compañero"
                  >
                    <span className="hidden sm:inline">Siguiente</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
              {hud.mode === 'br_bermuda' && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.leaveBrSpectate()}
                  className="h-8 px-2.5 rounded-lg bg-red-600/25 hover:bg-red-600/40 border border-red-400/55 text-xs font-semibold text-red-200 flex items-center gap-1"
                  title="Terminar y ver resultado"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Salir</span>
                </button>
              )}
            </div>
          </div>

          <div
            className={`grid gap-1.5 ${
              hud.spectating.teammates.length === 1
                ? 'grid-cols-1'
                : hud.spectating.teammates.length === 2
                  ? 'grid-cols-2'
                  : 'grid-cols-3'
            }`}
          >
            {hud.spectating.teammates.map((tm) => {
              const selected = hud.spectating?.targetId === tm.id;
              return (
                <button
                  key={tm.id}
                  disabled={!tm.alive}
                  onClick={() => engineRef.current?.spectateBot(tm.id)}
                  className={`p-1.5 rounded-lg border text-left transition-colors ${
                    !tm.alive
                      ? 'bg-white/4 border-white/8 text-slate-500 cursor-not-allowed'
                      : selected
                        ? 'bg-sky-500/25 border-sky-400 text-white'
                        : 'bg-white/8 border-white/15 text-slate-200 hover:bg-white/14'
                  }`}
                >
                  <div className="font-display font-bold text-[11px] truncate">{tm.name}</div>
                  <div className="text-[10px] font-mono-hud">
                    {tm.alive ? (tm.knocked ? 'Derribado' : `HP ${tm.hp}/${tm.maxHp}`) : 'Eliminado'}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* IN-ROUND CLASH SQUAD BUY SHOP */}
      {clashShopOpen && isClashBuyPhase && (
        <ClashShopModal
          hud={hud}
          equippedWeaponSkins={equippedWeaponSkins}
          onBuy={(itemId) =>
            engineRef.current?.buyClashItem(itemId) ?? {
              ok: false,
              message: 'Motor no disponible',
            }
          }
          onReady={() => {
            setClashShopOpen(false);
            engineRef.current?.startClashCombatNow();
          }}
          onClose={() => setClashShopOpen(false)}
        />
      )}

      {/* IN-MATCH BATTLE ROYALE VENDING MACHINE SHOP */}
      {brShopOpen && canUseBrVending && hud.brVending?.nearby && (
        <BrVendingModal
          hud={hud}
          equippedWeaponSkins={equippedWeaponSkins}
          onBuy={(itemId) =>
            engineRef.current?.buyBrVendingItem(itemId) ?? {
              ok: false,
              message: 'Motor no disponible',
            }
          }
          onRevive={(botId) =>
            engineRef.current?.reviveBrAlly(botId) ?? {
              ok: false,
              message: 'Motor no disponible',
            }
          }
          onClose={() => setBrShopOpen(false)}
        />
      )}

      {/* IN-GAME TRAINING EQUIPAMIENTO MODAL */}
      {showArmory && hud.phase === 'combat' && hud.mode === 'training' && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute inset-0 z-40 pointer-events-auto bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md max-h-[86vh] rounded-2xl bg-[#0F1522] border border-white/15 shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Backpack className="w-4 h-4 text-amber-400" />
                <h3 className="font-display font-bold text-base text-white">Añadir Armas al Equipamiento</h3>
              </div>
              <button
                onClick={() => setShowArmory(false)}
                className="min-w-[36px] min-h-[36px] rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-3 pt-2.5 pb-1.5 border-b border-white/10 flex items-center gap-1 overflow-x-auto shrink-0">
              {(
                [
                  { id: 'ALL', label: 'Todas' },
                  { id: 'SCOPES', label: 'Miras' },
                  { id: 'AR', label: 'AR' },
                  { id: 'SMG', label: 'SMG' },
                  { id: 'LMG', label: 'LMG' },
                  { id: 'SG', label: 'Escopetas' },
                  { id: 'SR', label: 'SR' },
                  { id: 'MARKSMAN', label: 'Tirador' },
                  { id: 'PISTOL', label: 'Pistolas' },
                  { id: 'MELEE', label: 'Cuerpo' },
                ] as const
              ).map((c) => (
                <button
                  key={c.id}
                  onClick={() => setArmoryCat(c.id)}
                  className={`px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap ${
                    armoryCat === c.id
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-white/8 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>

            <div className="p-3 overflow-y-auto space-y-2">
              {armoryCat === 'SCOPES'
                ? LOOTABLE_SCOPES.map((sid) => {
                    const sc = SCOPES[sid];
                    const s0 = hud.slots[0];
                    const s1 = hud.slots[1];
                    const ok0 = Boolean(s0 && canEquipScope(s0.weaponId, sid));
                    const ok1 = Boolean(s1 && canEquipScope(s1.weaponId, sid));
                    return (
                      <div
                        key={sid}
                        style={{ borderColor: `${sc.color}55` }}
                        className="p-2.5 rounded-xl bg-white/5 border flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Crosshair className="w-4 h-4 shrink-0" style={{ color: sc.color }} />
                            <span className="font-display font-bold text-sm text-white truncate">
                              {sc.name}
                            </span>
                            <span
                              className="text-[10px] font-mono-hud font-bold"
                              style={{ color: sc.color }}
                            >
                              {sc.zoomLabel}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono-hud text-slate-400">
                            {sc.hint}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={!ok0}
                            onClick={() => engineRef.current?.grantScopeToSlot(sid, 0)}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                              ok0
                                ? 'bg-amber-500/20 text-amber-200 border-amber-400/50 hover:bg-amber-500 hover:text-slate-950'
                                : 'bg-white/5 text-slate-600 border-white/8 cursor-not-allowed'
                            }`}
                          >
                            + Slot 1
                          </button>
                          <button
                            type="button"
                            disabled={!ok1}
                            onClick={() => engineRef.current?.grantScopeToSlot(sid, 1)}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-bold border ${
                              ok1
                                ? 'bg-sky-500/20 text-sky-200 border-sky-400/50 hover:bg-sky-500 hover:text-slate-950'
                                : 'bg-white/5 text-slate-600 border-white/8 cursor-not-allowed'
                            }`}
                          >
                            + Slot 2
                          </button>
                        </div>
                      </div>
                    );
                  })
                : EQUIPPABLE_WEAPONS.filter(
                    (wid) => armoryCat === 'ALL' || WEAPONS[wid].category === armoryCat
                  ).map((wid) => {
                const w = WEAPONS[wid];
                const inSlot1 = hud.slots[0]?.weaponId === wid;
                const inSlot2 = hud.slots[1]?.weaponId === wid;
                const eqSkinId = equippedWeaponSkins[wid];
                const eqSkin = eqSkinId
                  ? WEAPON_SKINS.find((s) => s.id === eqSkinId && s.weaponId === wid)
                  : null;
                return (
                  <div
                    key={wid}
                    style={eqSkin ? { borderColor: `${eqSkin.accentColor}66` } : undefined}
                    className="p-2.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        {eqSkin && (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: eqSkin.accentColor }}
                          />
                        )}
                        <span className="font-display font-bold text-sm text-white truncate">
                          {eqSkin ? eqSkin.name : w.name}
                        </span>
                        <span className="text-[10px] font-mono-hud text-amber-400">{w.category}</span>
                      </div>
                      <div className="text-[11px] font-mono-hud text-slate-400">
                        Daño {w.damage} · Carg. {w.magSize} · Alcance {w.range}m
                      </div>
                      {w.category !== 'MELEE' && (() => {
                        const defSc = getDefaultScopeForWeapon(wid);
                        const baseDef = SCOPES[defSc ?? 'red_dot'];
                        const compat = getCompatibleScopes(wid)
                          .map((sid) => SCOPES[sid].shortName)
                          .join(' · ');
                        return (
                          <div className="text-[10px] font-mono-hud text-slate-400 mt-0.5 truncate">
                            <span style={{ color: baseDef.color }} className="font-bold">
                              {defSc ? baseDef.name : 'Punto Rojo'}
                            </span>
                            <span> · Acepta {compat}</span>
                          </div>
                        );
                      })()}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => onEquipWeapon(0, wid)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                          inSlot1
                            ? 'bg-amber-500 text-slate-950 border-amber-400'
                            : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                        }`}
                      >
                        {inSlot1 ? 'Slot 1' : '+ Slot 1'}
                      </button>
                      <button
                        onClick={() => onEquipWeapon(1, wid)}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                          inSlot2
                            ? 'bg-sky-500 text-slate-950 border-sky-400'
                            : 'bg-white/10 text-slate-200 border-white/15 hover:bg-white/20'
                        }`}
                      >
                        {inSlot2 ? 'Slot 2' : '+ Slot 2'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
