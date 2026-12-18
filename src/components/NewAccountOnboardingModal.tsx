import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Crosshair,
  Flame,
  HelpCircle,
  Shuffle,
  UserCheck,
} from 'lucide-react';
import { soundEngine } from '../game/audio';
import { PlayerExperienceLevel } from '../game/types';

interface NewAccountOnboardingModalProps {
  initialNickname?: string;
  allowBack?: boolean;
  isExistingOAuthAccount?: boolean;
  submitting?: boolean;
  error?: string | null;
  onCancel?: () => void;
  onComplete: (result: {
    nickname: string;
    experienceLevel: PlayerExperienceLevel;
  }) => void;
}

interface LevelOption {
  id: PlayerExperienceLevel;
  title: string;
  description: string;
  outcome: string;
  accentBorder: string;
  accentBg: string;
  accentIcon: string;
  accentText: string;
  icon: typeof Compass;
}

interface QuizQuestion {
  id: string;
  prompt: string;
  options: { label: string; points: 0 | 1 | 2 }[];
}

const MIN_NICKNAME_LEN = 3;
const MAX_NICKNAME_LEN = 18;
const ALLOWED_NICKNAME_RE = /^[\p{L}\p{N}_\-. ]+$/u;

const SUGGESTED_NAMES = [
  'HalcónRojo',
  'SombraFF',
  'FénixSur',
  'Relámpago99',
  'Valkiria',
  'LoboÁrtico',
  'TormentaX',
  'CazadorPro',
  'RayoDorado',
  'TigreNegro',
  'FuriaNova',
  'Centinela',
  'Espectro7',
  'TitanBermuda',
  'ÁguilaReal',
  'NómadaZero',
];

const LEVEL_OPTIONS: LevelOption[] = [
  {
    id: 'novice',
    title: 'Nuevo',
    description: 'Es mi primera vez o estoy aprendiendo a moverme y disparar.',
    outcome: 'Activa el tutorial guiado',
    accentBorder: 'border-emerald-400',
    accentBg: 'bg-emerald-500/15',
    accentIcon: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300',
    accentText: 'text-emerald-300',
    icon: Compass,
  },
  {
    id: 'intermediate',
    title: 'Intermedio',
    description: 'Ya conozco lo básico: moverme, apuntar y recoger equipo.',
    outcome: 'Salta el tutorial · Entra directo',
    accentBorder: 'border-sky-400',
    accentBg: 'bg-sky-500/15',
    accentIcon: 'bg-sky-500/20 border-sky-400/50 text-sky-300',
    accentText: 'text-sky-300',
    icon: Crosshair,
  },
  {
    id: 'veteran',
    title: 'Veterano',
    description: 'Domino combates rápidos, paredes gloo y partidas en escuadra.',
    outcome: 'Salta el tutorial · Entra directo',
    accentBorder: 'border-amber-400',
    accentBg: 'bg-amber-500/15',
    accentIcon: 'bg-amber-500/20 border-amber-400/50 text-amber-300',
    accentText: 'text-amber-300',
    icon: Flame,
  },
];

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'experience',
    prompt: '1. ¿Cuánta experiencia tienes en juegos Battle Royale o disparos?',
    options: [
      { label: 'Ninguna o muy poca', points: 0 },
      { label: 'He jugado varias partidas', points: 1 },
      { label: 'Juego con frecuencia y en clasificatoria', points: 2 },
    ],
  },
  {
    id: 'gloo',
    prompt: '2. ¿Para qué sirve una pared gloo en combate?',
    options: [
      { label: 'No estoy seguro todavía', points: 0 },
      { label: 'Para cubrirme cuando me disparan', points: 1 },
      { label: 'Para cubrirme al instante, revivir o avanzar', points: 2 },
    ],
  },
  {
    id: 'under_fire',
    prompt: '3. Si te bajan mucha vida en campo abierto, ¿qué haces primero?',
    options: [
      { label: 'Me quedo quieto o no sé cómo reaccionar', points: 0 },
      { label: 'Busco cobertura y uso un botiquín', points: 1 },
      { label: 'Pongo pared gloo, me curo y reposiciono', points: 2 },
    ],
  },
];

function sanitizeInitialDraft(raw?: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (!cleaned || cleaned.toLowerCase() === 'sobreviviente') return '';
  return cleaned.slice(0, MAX_NICKNAME_LEN);
}

function validateNickname(raw: string): string | null {
  const trimmed = raw.trim();
  if (trimmed.length < MIN_NICKNAME_LEN) {
    return `Escribe al menos ${MIN_NICKNAME_LEN} caracteres para tu nombre.`;
  }
  if (trimmed.length > MAX_NICKNAME_LEN) {
    return `El nombre puede tener máximo ${MAX_NICKNAME_LEN} caracteres.`;
  }
  if (!ALLOWED_NICKNAME_RE.test(trimmed)) {
    return 'Usa solo letras, números, espacios, guiones o punto.';
  }
  return null;
}

function levelFromQuizScore(score: number): PlayerExperienceLevel {
  if (score <= 2) return 'novice';
  if (score <= 4) return 'intermediate';
  return 'veteran';
}

function getLevelLabel(level: PlayerExperienceLevel): string {
  if (level === 'novice') return 'Nuevo';
  if (level === 'intermediate') return 'Intermedio';
  return 'Veterano';
}

export function NewAccountOnboardingModal({
  initialNickname,
  allowBack = false,
  isExistingOAuthAccount = false,
  submitting = false,
  error = null,
  onCancel,
  onComplete,
}: NewAccountOnboardingModalProps) {
  const [step, setStep] = useState<'name' | 'level'>('name');
  const [nickname, setNickname] = useState(() => sanitizeInitialDraft(initialNickname));
  const [nameError, setNameError] = useState<string | null>(null);
  const [selectedLevel, setSelectedLevel] = useState<PlayerExperienceLevel | null>(null);
  const [showQuiz, setShowQuiz] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, 0 | 1 | 2>>({});
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setNickname((prev) => (prev ? prev : sanitizeInitialDraft(initialNickname)));
  }, [initialNickname]);

  useEffect(() => {
    if (step === 'name') {
      inputRef.current?.focus();
    }
  }, [step]);

  const cleanNickname = nickname.trim();

  const quizResult = useMemo(() => {
    const answeredCount = QUIZ_QUESTIONS.filter((q) => quizAnswers[q.id] !== undefined).length;
    if (answeredCount < QUIZ_QUESTIONS.length) {
      return { answeredCount, complete: false, level: null as PlayerExperienceLevel | null };
    }
    const total = QUIZ_QUESTIONS.reduce((sum, q) => sum + (quizAnswers[q.id] ?? 0), 0);
    return { answeredCount, complete: true, level: levelFromQuizScore(total) };
  }, [quizAnswers]);

  const handlePickRandomName = () => {
    if (submitting) return;
    soundEngine.unlock();
    soundEngine.playPickup();
    const candidates = SUGGESTED_NAMES.filter((name) => name !== cleanNickname);
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || SUGGESTED_NAMES[0];
    setNickname(chosen);
    setNameError(null);
    inputRef.current?.focus();
  };

  const handleSubmitName = (e: FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const validationError = validateNickname(nickname);
    if (validationError) {
      setNameError(validationError);
      inputRef.current?.focus();
      return;
    }
    soundEngine.unlock();
    soundEngine.playPickup();
    setNameError(null);
    setStep('level');
  };

  const handleSelectQuizOption = (questionId: string, points: 0 | 1 | 2) => {
    if (submitting) return;
    soundEngine.unlock();
    soundEngine.playPickup();
    const nextAnswers: Record<string, 0 | 1 | 2> = { ...quizAnswers, [questionId]: points };
    setQuizAnswers(nextAnswers);
    const allAnswered = QUIZ_QUESTIONS.every((q) => nextAnswers[q.id] !== undefined);
    if (allAnswered) {
      const total = QUIZ_QUESTIONS.reduce((sum, q) => sum + (nextAnswers[q.id] ?? 0), 0);
      setSelectedLevel(levelFromQuizScore(total));
    }
  };

  const handleConfirmLevel = () => {
    if (submitting || !selectedLevel) return;
    const validationError = validateNickname(nickname);
    if (validationError) {
      setNameError(validationError);
      setStep('name');
      return;
    }
    soundEngine.unlock();
    soundEngine.playPickup();
    onComplete({
      nickname: cleanNickname,
      experienceLevel: selectedLevel,
    });
  };

  const confirmButtonLabel = (() => {
    if (submitting) {
      return isExistingOAuthAccount ? 'Guardando cuenta...' : 'Creando cuenta...';
    }
    if (!selectedLevel) {
      return 'Elige tu nivel para continuar';
    }
    if (selectedLevel === 'novice') {
      return isExistingOAuthAccount ? 'Comenzar tutorial' : 'Crear cuenta e ir al tutorial';
    }
    return isExistingOAuthAccount ? 'Entrar directo al juego' : 'Crear cuenta y entrar';
  })();

  return (
    <div
      className="absolute inset-0 z-50 bg-[#060912]/88 flex items-center justify-center p-3 sm:p-5 select-none"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[calc(100%-0.5rem)] overflow-y-auto rounded-md bg-[#0c1324] border border-amber-400/35 shadow-2xl">
        {/* Header bar */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2 bg-[#090f1d]">
          <div className="flex items-center gap-2">
            <span className="font-display font-black italic tracking-wide text-lg sm:text-xl text-white">
              BERMUDA
            </span>
            <span className="font-display font-black italic tracking-wide text-lg sm:text-xl text-amber-400">
              FIRE
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-display font-semibold tabular-nums">
            <div
              className={`px-2.5 py-1 rounded-sm border flex items-center gap-1.5 ${
                step === 'name'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
              }`}
            >
              {step === 'level' ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <span>1.</span>
              )}
              <span>Nombre</span>
            </div>
            <span className="text-slate-600" aria-hidden="true">
              /
            </span>
            <div
              className={`px-2.5 py-1 rounded-sm border flex items-center gap-1.5 ${
                step === 'level'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              <span>2.</span>
              <span>Experiencia</span>
            </div>
          </div>
        </div>

        {/* Step 1: Choose Player Name */}
        {step === 'name' && (
          <form onSubmit={handleSubmitName} className="p-4 sm:p-6 space-y-5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-amber-300 text-xs font-display font-semibold">
                <UserCheck className="w-4 h-4 shrink-0" />
                <span>
                  {isExistingOAuthAccount ? 'Completa tu nueva cuenta' : 'Paso 1 de 2'}
                </span>
              </div>
              <h2
                id="onboarding-modal-title"
                className="font-display font-bold text-xl sm:text-2xl text-white tracking-tight"
              >
                Elige tu nombre de jugador
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Así te verán tus amigos y rivales en la arena. Después te asignaremos tu ID único.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="onboarding-nickname-input"
                  className="text-xs font-display font-semibold text-slate-200"
                >
                  Nombre en el juego
                </label>
                <span className="text-xs font-mono-hud text-slate-400 tabular-nums">
                  {nickname.length}/{MAX_NICKNAME_LEN}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  ref={inputRef}
                  id="onboarding-nickname-input"
                  type="text"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  maxLength={MAX_NICKNAME_LEN}
                  autoComplete="off"
                  spellCheck={false}
                  disabled={submitting}
                  placeholder="Ej. HalcónRojo"
                  className="flex-1 min-h-[44px] px-3.5 rounded-sm bg-[#070c17] border border-white/20 text-sm sm:text-base text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:border-amber-400 disabled:opacity-60"
                />
                <button
                  type="button"
                  onClick={handlePickRandomName}
                  disabled={submitting}
                  className="min-h-[44px] px-4 rounded-sm bg-[#162038] hover:bg-[#1d2a47] border border-white/15 text-slate-100 font-display font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
                >
                  <Shuffle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Aleatorio</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-400">
                Entre {MIN_NICKNAME_LEN} y {MAX_NICKNAME_LEN} caracteres. Letras, números, espacios, guiones o punto.
              </p>

              {(nameError || error) && (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-sm bg-red-950/90 border border-red-400/50 text-xs text-red-100"
                >
                  {nameError || error}
                </div>
              )}
            </div>

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
              {allowBack && onCancel ? (
                <button
                  type="button"
                  onClick={() => {
                    if (submitting) return;
                    onCancel();
                  }}
                  disabled={submitting}
                  className="min-h-[44px] px-4 rounded-sm bg-[#141d31] hover:bg-[#1b2742] border border-white/15 text-slate-200 font-display font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
                >
                  <ArrowLeft className="w-4 h-4 shrink-0" />
                  <span>Volver</span>
                </button>
              ) : (
                <div />
              )}

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-6 rounded-sm bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-display font-bold text-sm flex items-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:opacity-60"
              >
                <span>Continuar</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </form>
        )}

        {/* Step 2: Detect Experience Level */}
        {step === 'level' && (
          <div className="p-4 sm:p-6 space-y-4">
            <div className="space-y-1">
              <div className="text-amber-300 text-xs font-display font-semibold">
                Paso 2 de 2
              </div>
              <h2
                id="onboarding-modal-title"
                className="font-display font-bold text-xl sm:text-2xl text-white tracking-tight"
              >
                ¿Cuál es tu nivel de experiencia, {cleanNickname}?
              </h2>
              <p className="text-xs sm:text-sm text-slate-300">
                Si eres nuevo, te guiaremos con un tutorial rápido. Si ya tienes experiencia, entrarás directo al juego.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {LEVEL_OPTIONS.map((option) => {
                const Icon = option.icon;
                const isSelected = selectedLevel === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={submitting}
                    aria-pressed={isSelected}
                    onClick={() => {
                      soundEngine.unlock();
                      soundEngine.playPickup();
                      setSelectedLevel(option.id);
                    }}
                    className={`text-left p-3.5 rounded-md border transition-colors flex flex-col justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60 ${
                      isSelected
                        ? `${option.accentBorder} ${option.accentBg}`
                        : 'border-white/15 bg-[#10192e] hover:border-white/30 hover:bg-[#14203a]'
                    }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`w-9 h-9 rounded-sm border flex items-center justify-center shrink-0 ${option.accentIcon}`}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-sm bg-white text-slate-950 flex items-center justify-center shrink-0">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="font-display font-bold text-base text-white">
                          {option.title}
                        </div>
                        <p className="text-xs text-slate-300 leading-snug">
                          {option.description}
                        </p>
                      </div>
                    </div>

                    <div className={`text-[11px] font-display font-semibold pt-2 border-t border-white/10 ${option.accentText}`}>
                      {option.outcome}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Quick 3-question detector */}
            <div className="rounded-md border border-white/15 bg-[#090f1d]">
              <button
                type="button"
                disabled={submitting}
                aria-expanded={showQuiz}
                onClick={() => setShowQuiz((open) => !open)}
                className="w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between gap-2 text-left text-xs sm:text-sm font-display font-semibold text-slate-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>¿No estás seguro? Haz un test rápido (3 preguntas)</span>
                </span>
                {showQuiz ? (
                  <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                )}
              </button>

              {showQuiz && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-white/10 space-y-3">
                  {QUIZ_QUESTIONS.map((question) => {
                    const current = quizAnswers[question.id];
                    return (
                      <div key={question.id} className="space-y-1.5">
                        <div className="text-xs font-display font-semibold text-slate-200">
                          {question.prompt}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                          {question.options.map((choice) => {
                            const active = current === choice.points;
                            return (
                              <button
                                key={choice.label}
                                type="button"
                                disabled={submitting}
                                aria-pressed={active}
                                onClick={() => handleSelectQuizOption(question.id, choice.points)}
                                className={`min-h-[38px] px-2.5 py-1.5 rounded-sm border text-left text-[11px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                                  active
                                    ? 'bg-amber-500/20 border-amber-400 text-amber-100 font-semibold'
                                    : 'bg-[#10192e] border-white/10 text-slate-300 hover:border-white/25'
                                }`}
                              >
                                {choice.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  <div className="pt-1 text-xs font-display font-semibold tabular-nums">
                    {quizResult.complete && quizResult.level ? (
                      <div className="px-3 py-2 rounded-sm bg-emerald-500/15 border border-emerald-400/45 text-emerald-200">
                        Nivel detectado: {getLevelLabel(quizResult.level)} ·{' '}
                        {quizResult.level === 'novice'
                          ? 'Se activará el tutorial guiado.'
                          : 'Saltarás el tutorial y entrarás directo.'}
                      </div>
                    ) : (
                      <div className="text-slate-400">
                        Respondidas {quizResult.answeredCount} de {QUIZ_QUESTIONS.length} preguntas
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="px-3 py-2 rounded-sm bg-red-950/90 border border-red-400/50 text-xs text-red-100"
              >
                {error}
              </div>
            )}

            <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setStep('name')}
                className="min-h-[44px] px-4 rounded-sm bg-[#141d31] hover:bg-[#1b2742] border border-white/15 text-slate-200 font-display font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:opacity-60"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Cambiar nombre</span>
              </button>

              <button
                type="button"
                disabled={!selectedLevel || submitting}
                onClick={handleConfirmLevel}
                className={`min-h-[44px] px-5 rounded-sm font-display font-bold text-xs sm:text-sm flex items-center gap-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-200 disabled:opacity-50 disabled:cursor-not-allowed ${
                  selectedLevel === 'novice'
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                }`}
              >
                <span>{confirmButtonLabel}</span>
                {selectedLevel && !submitting && <ArrowRight className="w-4 h-4 shrink-0" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
