import { useEffect, useRef, useState } from 'react';
import { Check, Pencil, ShieldCheck, User, UserPlus, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { PlayerProfile } from '../game/types';
import { LinkedAccountsMap, OAuthProvider } from '../lib/oauthClient';
import { ModeratorCrestBadge } from './ModeratorCrestBadge';

export type BootStage = 'splash' | 'loading' | 'entry' | 'ready';

interface IntroSequenceProps {
  profile: PlayerProfile;
  savedAccounts?: PlayerProfile[];
  soundEnabled: boolean;
  hasSavedAccount?: boolean;
  initialStage?: 'splash' | 'entry';
  linkedAccounts?: LinkedAccountsMap;
  linkingProvider?: OAuthProvider | null;
  creatingAccount?: boolean;
  linkError?: string | null;
  onToggleSound: () => void;
  onUpdateNickname: (name: string) => void;
  onLinkProvider: (provider: OAuthProvider, enterAfter?: boolean) => void;
  onEnterLinkedProvider?: (provider: OAuthProvider) => void;
  onCompleteEntry: () => void;
  onGuestEntry: () => void;
  onCreateNewAccount: (nickname?: string) => void;
  onSelectSavedAccount?: (playerId: string) => void;
}

function getLoadingLabel(progress: number): string {
  if (progress < 16) return 'CARGANDO...';
  if (progress < 74) return `${Math.round(progress)}%`;
  if (progress < 96) return 'RECURSOS CARGANDO, POR FAVOR ESPERA...';
  return 'LISTO PARA DESPLEGAR';
}

export function IntroSequence({
  profile,
  savedAccounts = [],
  soundEnabled,
  hasSavedAccount = false,
  initialStage = 'splash',
  linkedAccounts,
  linkingProvider,
  creatingAccount = false,
  linkError,
  onToggleSound,
  onUpdateNickname,
  onLinkProvider,
  onEnterLinkedProvider,
  onCompleteEntry,
  onGuestEntry,
  onCreateNewAccount,
  onSelectSavedAccount,
}: IntroSequenceProps) {
  const [stage, setStage] = useState<'splash' | 'loading' | 'entry'>(initialStage);
  const [splashOpacity, setSplashOpacity] = useState(0);
  const [loadProgress, setLoadProgress] = useState(0);
  const [acceptedRules, setAcceptedRules] = useState(true);
  const [acceptedAge, setAcceptedAge] = useState(true);
  const [showAccountInfo, setShowAccountInfo] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.nickname);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hasSavedAccountRef = useRef(hasSavedAccount);
  hasSavedAccountRef.current = hasSavedAccount;
  const onCompleteEntryRef = useRef(onCompleteEntry);
  onCompleteEntryRef.current = onCompleteEntry;

  useEffect(() => {
    setStage(initialStage);
  }, [initialStage]);

  // Stage 1: Black Crimson Brand Splash
  useEffect(() => {
    if (stage !== 'splash') return;
    const fast = hasSavedAccountRef.current;
    const tIn = window.setTimeout(() => setSplashOpacity(1), 60);
    const tOut = window.setTimeout(() => setSplashOpacity(0), fast ? 1150 : 1750);
    const tNext = window.setTimeout(() => setStage('loading'), fast ? 1550 : 2280);
    return () => {
      window.clearTimeout(tIn);
      window.clearTimeout(tOut);
      window.clearTimeout(tNext);
    };
  }, [stage]);

  // Stage 2: Full-Screen Battle Royale Loading Bar (auto-enters Lobby if user already has an account)
  useEffect(() => {
    if (stage !== 'loading') return;
    let raf = 0;
    let doneTimer = 0;
    const start = performance.now();
    const duration = hasSavedAccountRef.current ? 2100 : 3100;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Natural staged loading curve (fast -> pause near 45% -> finish smoothly)
      let pct = 0;
      if (t < 0.35) {
        pct = (t / 0.35) * 45;
      } else if (t < 0.55) {
        pct = 45 + ((t - 0.35) / 0.2) * 8;
      } else {
        pct = 53 + ((t - 0.55) / 0.45) * 47;
      }
      setLoadProgress(Math.min(100, pct));

      if (t < 1) {
        raf = window.requestAnimationFrame(tick);
      } else {
        doneTimer = window.setTimeout(() => {
          if (hasSavedAccountRef.current) {
            onCompleteEntryRef.current();
          } else {
            setStage('entry');
          }
        }, 180);
      }
    };

    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [stage]);

  // Animated embers & energy particles on the Loading artwork canvas
  useEffect(() => {
    if (stage !== 'loading') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const embers = Array.from({ length: 46 }, (_, i) => ({
      x: (i * 73) % 1000,
      y: (i * 137) % 560,
      vx: -0.6 - (i % 4) * 0.35,
      vy: -1.1 - (i % 5) * 0.45,
      r: 1.4 + (i % 3) * 1.1,
      alpha: 0.45 + (i % 5) * 0.1,
    }));

    let raf = 0;
    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      for (const p of embers) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.y < -10) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        if (p.x < -10) p.x = w + 10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(251, 191, 36, ${p.alpha})`;
        ctx.fill();
      }
      raf = window.requestAnimationFrame(draw);
    };
    raf = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(raf);
  }, [stage]);

  const authBusy = creatingAccount || Boolean(linkingProvider);

  const handleEnterGame = () => {
    if (authBusy) return;
    if (!acceptedRules || !acceptedAge) {
      setAcceptedRules(true);
      setAcceptedAge(true);
    }
    soundEngine.unlock();
    soundEngine.playPickup();
    onCompleteEntry();
  };

  const handleGuestStart = () => {
    if (authBusy) return;
    if (!acceptedRules || !acceptedAge) {
      setAcceptedRules(true);
      setAcceptedAge(true);
    }
    soundEngine.unlock();
    soundEngine.playPickup();
    onGuestEntry();
  };

  const handleConfirmNewAccount = (customName?: string) => {
    if (authBusy) return;
    if (!acceptedRules || !acceptedAge) {
      setAcceptedRules(true);
      setAcceptedAge(true);
    }
    soundEngine.unlock();
    soundEngine.playPickup();
    onCreateNewAccount(customName);
  };

  // ===== STAGE 1: BLACK BRAND SPLASH =====
  if (stage === 'splash') {
    return (
      <div
        onClick={() => {
          if (hasSavedAccount) {
            handleEnterGame();
          } else {
            setStage('loading');
          }
        }}
        className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center select-none cursor-pointer"
      >
        {hasSavedAccount && (
          <div
            style={{ opacity: splashOpacity }}
            className="absolute top-3 sm:top-4 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-full bg-[#1a1f29] border border-emerald-400/35 flex items-center gap-2 shadow-xl transition-opacity duration-300"
          >
            <span className="w-5 h-5 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-[10px] font-black flex items-center justify-center">
              {profile.nickname.slice(0, 1).toUpperCase()}
            </span>
            <div className="leading-tight">
              <div className="text-[10px] font-bold text-white flex items-center gap-1">
                <span>Hola, {profile.nickname}</span>
                <ModeratorCrestBadge className="w-3.5 h-3.5 shrink-0" />
              </div>
              <div className="text-[9px] font-mono-hud text-emerald-300">
                Nivel {profile.level} · Sesión activa
              </div>
            </div>
          </div>
        )}

        <div
          style={{ opacity: splashOpacity }}
          className="flex flex-col items-center gap-3 transition-opacity duration-500"
        >
          {/* Stylized Crimson Flame Crest SVG */}
          <svg
            viewBox="0 0 120 110"
            className="w-24 h-22 sm:w-28 sm:h-26 drop-shadow-[0_0_24px_rgba(220,38,38,0.55)]"
          >
            <path
              d="M62 12 C42 12, 24 28, 22 50 C20 74, 38 94, 62 94 C82 94, 98 80, 98 62 C98 46, 84 36, 68 38 C56 40, 48 48, 49 59 C50 69, 59 75, 68 73 C76 71, 80 64, 78 57 C76 51, 70 49, 64 51 C68 55, 68 62, 62 64 C55 66, 51 60, 54 52 C57 44, 67 42, 77 45 C89 49, 92 65, 84 76 C74 88, 52 88, 40 76 C29 64, 30 42, 44 30 C54 21, 70 18, 86 22 C79 15, 71 12, 62 12 Z"
              fill="#dc2626"
            />
            <path
              d="M36 22 L12 16 L28 31 L8 32 L26 42 L14 48 L31 48"
              fill="#dc2626"
            />
          </svg>
          <div className="font-display font-bold tracking-[0.14em] text-2xl sm:text-3xl text-[#dc2626]">
            BERMUDA
          </div>
          <div className="font-mono-hud text-[10px] tracking-[0.35em] text-red-400/75 uppercase">
            FIRE STUDIOS
          </div>
        </div>
      </div>
    );
  }

  // ===== STAGE 2: FULLSCREEN KEY-ART LOADING SCREEN =====
  if (stage === 'loading') {
    return (
      <div
        onClick={() => {
          if (hasSavedAccount) handleEnterGame();
        }}
        className={`absolute inset-0 z-50 bg-[#120d16] overflow-hidden select-none flex flex-col justify-between ${
          hasSavedAccount ? 'cursor-pointer' : ''
        }`}
      >
        {/* Dramatic Illustrated Battle Key Art (SVG + Atmospheric Gradients) */}
        <svg
          viewBox="0 0 1280 720"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full"
        >
          <defs>
            <radialGradient id="fireCore" cx="50%" cy="42%" r="58%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="28%" stopColor="#f97316" />
              <stop offset="68%" stopColor="#7c2d12" />
              <stop offset="100%" stopColor="#140f1d" />
            </radialGradient>
            <linearGradient id="skyWash" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1e293b" />
              <stop offset="45%" stopColor="#7c2d12" />
              <stop offset="100%" stopColor="#0f172a" />
            </linearGradient>
            <linearGradient id="auraOrange" x1="0%" y1="100%" x2="0%" y2="0%">
              <stop offset="0%" stopColor="#ea580c" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="auraCyan" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#67e8f9" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>

          {/* Sky backdrop */}
          <rect width="1280" height="720" fill="url(#skyWash)" />
          <circle cx="640" cy="300" r="500" fill="url(#fireCore)" opacity="0.82" />

          {/* Diagonal Action Speed Lines */}
          <g stroke="#fde68a" strokeOpacity="0.16" strokeWidth="3">
            <line x1="120" y1="0" x2="540" y2="720" />
            <line x1="280" y1="0" x2="620" y2="720" />
            <line x1="980" y1="0" x2="680" y2="720" />
            <line x1="1160" y1="0" x2="780" y2="720" />
          </g>

          {/* Towering Guardian Titan Silhouette in Center-Back */}
          <g opacity="0.92">
            <path
              d="M460 660 L430 430 L340 250 L465 300 L540 165 L605 245 L680 120 L740 250 L845 190 L805 340 L930 270 L835 450 L820 660 Z"
              fill="url(#auraOrange)"
            />
            {/* Glowing Eyes */}
            <polygon points="585,255 615,263 590,270" fill="#fef08a" />
            <polygon points="695,255 665,263 690,270" fill="#fef08a" />
          </g>

          {/* Left Striker Hero Silhouette + Energy Sphere */}
          <g>
            <path
              d="M365 720 L405 510 L355 435 L425 365 L495 365 L545 450 L505 540 L545 720 Z"
              fill="#0f172a"
            />
            <path d="M402 455 L485 455 L500 545 L392 545 Z" fill="#ea580c" />
            {/* Glowing Blue Sphere */}
            <circle cx="368" cy="488" r="56" fill="#38bdf8" opacity="0.32" />
            <circle cx="368" cy="488" r="34" fill="url(#auraCyan)" />
            <circle cx="368" cy="488" r="16" fill="#e0f2fe" />
          </g>

          {/* Right Striker Hero Silhouette + Twin Energy Strikes */}
          <g>
            <path
              d="M785 720 L815 515 L775 435 L835 375 L900 380 L945 455 L905 550 L935 720 Z"
              fill="#1e1b4b"
            />
            <circle cx="775" cy="472" r="42" fill="#38bdf8" opacity="0.34" />
            <circle cx="775" cy="472" r="22" fill="#7dd3fc" />
            <circle cx="918" cy="500" r="32" fill="#38bdf8" opacity="0.28" />
          </g>

          {/* Flanking Silhouettes & Shattered Stone Debris */}
          <path d="M120 720 L185 490 L265 510 L290 720 Z" fill="#090d16" opacity="0.9" />
          <path d="M1010 720 L1065 445 L1165 475 L1190 720 Z" fill="#090d16" opacity="0.92" />
          <polygon points="80,680 210,605 260,720" fill="#1e293b" />
          <polygon points="1030,720 1120,610 1245,720" fill="#1e293b" />
          <polygon points="240,190 280,175 265,215" fill="#1e293b" opacity="0.85" />
          <polygon points="995,210 1045,195 1020,242" fill="#1e293b" opacity="0.85" />
        </svg>

        {/* Flying Embers Overlay */}
        <canvas
          ref={canvasRef}
          width={1000}
          height={560}
          className="absolute inset-0 w-full h-full pointer-events-none"
        />

        {/* Subtle Top/Bottom Vignettes for UI Readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/40 pointer-events-none" />

        {/* Top-Right Angled Metallic Game Wordmark */}
        <div className="relative z-10 flex items-start justify-end px-5 sm:px-8 pt-4 sm:pt-6">
          <div className="flex items-center gap-1.5 drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)]">
            <span className="font-display font-black italic tracking-wider text-xl sm:text-3xl text-white">
              BERMUDA
            </span>
            <span className="font-display font-black italic tracking-wider text-xl sm:text-3xl text-amber-400">
              FIRE
            </span>
          </div>
        </div>

        {/* Bottom Center Progress Bar (Matches Video Loading Bar) */}
        <div className="relative z-10 w-full max-w-2xl mx-auto px-6 pb-5 sm:pb-7 space-y-1.5">
          <div className="text-center font-mono-hud text-[11px] sm:text-xs font-bold tracking-wider text-white drop-shadow">
            {hasSavedAccount && loadProgress >= 85
              ? `ENTRANDO COMO ${profile.nickname.toUpperCase()}...`
              : getLoadingLabel(loadProgress)}
          </div>
          <div className="h-2.5 sm:h-3 w-full rounded-sm bg-black/75 border border-white/20 overflow-hidden shadow-lg">
            <div
              style={{ width: `${Math.max(4, loadProgress)}%` }}
              className="h-full bg-gradient-to-r from-amber-700 via-amber-400 to-yellow-200 transition-[width] duration-75 shadow-[0_0_12px_rgba(251,191,36,0.85)]"
            />
          </div>
        </div>
      </div>
    );
  }

  // ===== STAGE 3: ENTRY SCREEN OVER LIVE 3D CYBER-ARENA =====
  return (
    <div className="absolute inset-0 z-40 select-none flex flex-col justify-between overflow-hidden bg-gradient-to-b from-[#090d1c]/55 via-transparent to-[#070a14]/82">
      {/* Floating Dark Arena Crystal Shards (Matching Video Entry Frame) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-4 top-[38%] w-16 h-32 bg-gradient-to-b from-slate-800 to-slate-950 border border-sky-400/25 rotate-12 opacity-85 shadow-2xl" />
        <div className="absolute left-[11%] top-[24%] w-12 h-24 bg-gradient-to-b from-indigo-950 to-slate-950 border border-purple-400/35 -rotate-12 opacity-80 shadow-xl" />
        <div className="absolute right-[10%] top-[28%] w-12 h-24 bg-gradient-to-b from-indigo-950 to-slate-950 border border-purple-400/35 rotate-12 opacity-80 shadow-xl" />
        <div className="absolute -right-4 top-[42%] w-16 h-32 bg-gradient-to-b from-slate-800 to-slate-950 border border-sky-400/25 -rotate-12 opacity-85 shadow-2xl" />
      </div>

      {/* Top Row: Version + Account Recovery / Brand Wordmark */}
      <header className="relative z-10 flex items-start justify-between px-4 sm:px-6 pt-3 sm:pt-4">
        <div className="space-y-1">
          <div className="font-mono-hud text-[10px] sm:text-xs text-slate-300 font-semibold">
            1.132.21 · T1
          </div>
          <button
            onClick={() => setShowAccountInfo((v) => !v)}
            className="px-2.5 py-1 rounded-sm bg-black/55 hover:bg-black/75 border border-white/15 text-[10px] sm:text-[11px] font-display font-bold tracking-wide text-slate-200 flex items-center gap-1.5"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-sky-400" />
            <span>RECUPERACIÓN DE CUENTA</span>
          </button>

          {showAccountInfo && (
            <div className="mt-1.5 p-2.5 rounded-sm bg-[#0b101d]/95 border border-sky-400/40 text-[11px] text-slate-200 max-w-[260px] space-y-1.5 shadow-xl">
              {savedAccounts.length > 0 ? (
                <>
                  <div className="font-display font-bold text-amber-300">
                    Cuentas Guardadas ({savedAccounts.length})
                  </div>
                  <div className="max-h-32 overflow-y-auto space-y-1 pr-0.5">
                    {savedAccounts.map((acc) => (
                      <button
                        key={acc.playerId}
                        type="button"
                        onClick={() => {
                          setShowAccountInfo(false);
                          soundEngine.unlock();
                          soundEngine.playPickup();
                          onSelectSavedAccount?.(acc.playerId);
                        }}
                        className="w-full text-left px-2 py-1 rounded bg-white/8 hover:bg-sky-500/20 border border-white/10 transition-colors"
                      >
                        <div className="font-display font-bold text-[11px] text-white truncate">
                          {acc.nickname}
                        </div>
                        <div className="font-mono-hud text-[9px] text-sky-300">
                          ID: {acc.playerId} · Nv.{acc.level}
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-display font-bold text-amber-300">
                    Nuevo Jugador
                  </div>
                  <div className="font-mono-hud text-[10px] text-slate-300 leading-snug">
                    Al crear tu cuenta, el sistema asignará automáticamente tu ID único consecutivo.
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSound}
            className="w-8 h-8 rounded-sm bg-black/55 hover:bg-black/75 border border-white/15 flex items-center justify-center text-slate-200"
            aria-label="Alternar audio"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          <div className="flex items-center gap-1.5 drop-shadow-[0_3px_12px_rgba(0,0,0,0.85)]">
            <span className="font-display font-black italic tracking-wider text-xl sm:text-2xl text-white">
              BERMUDA
            </span>
            <span className="font-display font-black italic tracking-wider text-xl sm:text-2xl text-amber-400">
              FIRE
            </span>
          </div>
        </div>
      </header>

      {/* Bottom Row: Acceptance Checkboxes + Entry Action Buttons */}
      <footer className="relative z-10 flex items-end justify-between gap-3 px-4 sm:px-6 pb-3 sm:pb-5">
        {/* Left Checkboxes (Matches Video Bottom-Left) */}
        <div className="space-y-1 max-w-[230px] sm:max-w-[270px]">
          <button
            onClick={() => setAcceptedRules((v) => !v)}
            className="flex items-center gap-1.5 text-left text-[10px] text-slate-200 hover:text-white"
          >
            <span
              className={`w-3.5 h-3.5 rounded-[2px] border flex items-center justify-center shrink-0 ${
                acceptedRules
                  ? 'bg-sky-500 border-sky-300 text-slate-950'
                  : 'bg-black/50 border-white/40'
              }`}
            >
              {acceptedRules && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span className="truncate">He leído y acepto las reglas del juego</span>
          </button>

          <button
            onClick={() => setAcceptedAge((v) => !v)}
            className="flex items-center gap-1.5 text-left text-[10px] text-slate-200 hover:text-white"
          >
            <span
              className={`w-3.5 h-3.5 rounded-[2px] border flex items-center justify-center shrink-0 ${
                acceptedAge
                  ? 'bg-sky-500 border-sky-300 text-slate-950'
                  : 'bg-black/50 border-white/40'
              }`}
            >
              {acceptedAge && <Check className="w-2.5 h-2.5 stroke-[3]" />}
            </span>
            <span className="truncate">
              {profile.playerId
                ? `Confirmo mi perfil ID ${profile.playerId}`
                : 'Se asignará un ID único automático'}
            </span>
          </button>
        </div>

        {/* Center Entry Buttons (Matches Video's Facebook/Google/Guest Stack) */}
        <div className="flex flex-col items-center gap-1.5 mx-auto">
          {editingName && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (nameDraft.trim()) {
                  onUpdateNickname(nameDraft);
                }
                setEditingName(false);
              }}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-[#0c1222]/95 border border-amber-400/60 shadow-xl"
            >
              <input
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                maxLength={18}
                placeholder="Tu nombre"
                autoFocus
                className="w-32 px-2 py-1 rounded-sm bg-black/50 border border-white/20 text-xs text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="px-2.5 py-1 rounded-sm bg-amber-500 text-slate-950 font-bold text-xs"
              >
                OK
              </button>
            </form>
          )}

          {linkError && (
            <div className="max-w-[300px] px-3 py-1.5 rounded-sm bg-red-950/95 border border-red-400/60 text-[10px] text-red-100 text-center shadow-lg">
              {linkError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={() => {
                if (authBusy) return;
                if (linkedAccounts?.facebook) {
                  if (onEnterLinkedProvider) {
                    soundEngine.unlock();
                    soundEngine.playPickup();
                    onEnterLinkedProvider('facebook');
                  } else {
                    handleEnterGame();
                  }
                } else {
                  onLinkProvider('facebook', true);
                }
              }}
              disabled={authBusy}
              className="min-w-[168px] sm:min-w-[196px] h-9 px-3.5 rounded-sm bg-[#1877F2] hover:bg-[#1e83ff] active:scale-[0.98] text-white font-display font-bold text-xs tracking-wide flex items-center justify-center gap-2 shadow-[0_4px_18px_rgba(24,119,242,0.5)] transition-all disabled:opacity-60"
            >
              <span className="w-4 h-4 rounded-full bg-white text-[#1877F2] font-black text-[11px] flex items-center justify-center shrink-0">
                f
              </span>
              <span className="truncate">
                {linkingProvider === 'facebook'
                  ? 'Conectando...'
                  : linkedAccounts?.facebook
                    ? `Facebook · ${linkedAccounts.facebook.name}`
                    : 'Entrar con Facebook'}
              </span>
            </button>

            <button
              onClick={() => {
                if (authBusy) return;
                if (linkedAccounts?.google) {
                  if (onEnterLinkedProvider) {
                    soundEngine.unlock();
                    soundEngine.playPickup();
                    onEnterLinkedProvider('google');
                  } else {
                    handleEnterGame();
                  }
                } else {
                  onLinkProvider('google', true);
                }
              }}
              disabled={authBusy}
              className="min-w-[168px] sm:min-w-[196px] h-9 px-3.5 rounded-sm bg-white hover:bg-slate-100 active:scale-[0.98] text-slate-900 font-display font-bold text-xs tracking-wide flex items-center justify-center gap-2 shadow-[0_4px_18px_rgba(255,255,255,0.28)] transition-all disabled:opacity-60"
            >
              <span className="w-4 h-4 rounded-full bg-gradient-to-br from-red-500 via-amber-400 to-emerald-500 text-white font-black text-[10px] flex items-center justify-center shrink-0">
                G
              </span>
              <span className="truncate">
                {linkingProvider === 'google'
                  ? 'Conectando...'
                  : linkedAccounts?.google
                    ? `Google · ${linkedAccounts.google.name}`
                    : 'Entrar con Google'}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {profile.playerId && (
              <button
                onClick={handleEnterGame}
                disabled={authBusy}
                className="h-8 px-3.5 rounded-sm bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5 shadow disabled:opacity-60"
              >
                <ModeratorCrestBadge className="w-4 h-4 shrink-0" />
                <span>Entrar ({profile.nickname})</span>
              </button>
            )}

            <button
              onClick={() => {
                setEditingName(false);
                handleConfirmNewAccount();
              }}
              disabled={authBusy}
              className="h-8 px-3 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs flex items-center gap-1.5 shadow disabled:opacity-60"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{creatingAccount ? 'Asignando ID...' : 'Crear Cuenta Nueva'}</span>
            </button>

            <button
              onClick={handleGuestStart}
              disabled={authBusy}
              className="h-8 px-3 rounded-sm bg-white/90 hover:bg-white text-slate-900 font-display font-bold text-xs flex items-center gap-1.5 shadow disabled:opacity-60"
            >
              <User className="w-3.5 h-3.5" />
              <span>{creatingAccount ? 'Creando...' : 'Invitado'}</span>
            </button>

            {profile.playerId && (
              <button
                onClick={() => {
                  setNameDraft(profile.nickname);
                  setEditingName((v) => !v);
                }}
                className="h-8 px-2.5 rounded-sm bg-white/90 hover:bg-white text-slate-900 font-display font-bold text-xs flex items-center gap-1 shadow"
                title="Cambiar nombre"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right Balance Spacer */}
        <div className="hidden sm:flex items-center justify-end min-w-[140px]">
          <button
            onClick={() => setStage('splash')}
            className="px-2.5 py-1 rounded-sm bg-black/50 hover:bg-black/75 border border-white/15 text-[10px] font-mono-hud text-slate-300"
          >
            Repetir Intro
          </button>
        </div>
      </footer>
    </div>
  );
}
