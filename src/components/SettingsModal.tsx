import { useEffect, useState } from 'react';
import { Gamepad2, Keyboard, RotateCcw, Sliders, X } from 'lucide-react';
import { DEFAULT_KEYBINDS } from '../game/constants';
import { AimMode, GameSettings, KeybindAction } from '../game/types';

const AIM_MODE_OPTIONS: Array<{ id: AimMode; label: string; desc: string }> = [
  {
    id: 'default',
    label: 'Por defecto',
    desc: 'La mira se pega al pecho y subes manualmente para dar a la cabeza.',
  },
  {
    id: 'precise_scope',
    label: 'Preciso al mira',
    desc: 'Al apuntar con mira disparas y apuntas tú mismo sin pegado automático.',
  },
  {
    id: 'full_control',
    label: 'Control total',
    desc: 'Cero asistencia: apuntas tú mismo completamente en todo momento.',
  },
];

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
  onOpenHudEditor: () => void;
  inMatch?: boolean;
  onExitMatch?: () => void;
}

const KEYBIND_LABELS: Array<{ action: KeybindAction; label: string }> = [
  { action: 'jump', label: 'Saltar' },
  { action: 'crouch', label: 'Agacharse' },
  { action: 'reload', label: 'Recargar' },
  { action: 'gloo', label: 'Pared Gloo' },
  { action: 'medkit', label: 'Botiquín' },
  { action: 'skill', label: 'Habilidad' },
  { action: 'interact', label: 'Recoger / Avión' },
  { action: 'view3d', label: 'Cámara 3D / 1P' },
];

export function formatKeyCode(code: string): string {
  if (code === 'Space') return 'ESPACIO';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code === 'ShiftLeft' || code === 'ShiftRight') return 'SHIFT';
  if (code === 'ControlLeft' || code === 'ControlRight') return 'CTRL';
  return code.toUpperCase();
}

export function SettingsModal({
  settings,
  onChange,
  onClose,
  onOpenHudEditor,
  inMatch,
  onExitMatch,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'general' | 'controls'>('general');
  const [listeningAction, setListeningAction] = useState<KeybindAction | null>(null);

  const keybinds = { ...DEFAULT_KEYBINDS, ...(settings.keybinds || {}) };

  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  useEffect(() => {
    if (!listeningAction) return;
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      onChange({
        ...settings,
        keybinds: {
          ...keybinds,
          [listeningAction]: e.code,
        },
      });
      setListeningAction(null);
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [listeningAction, keybinds, onChange, settings]);

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-3">
      <div className="w-full max-w-[430px] max-h-[88%] flex flex-col rounded-2xl bg-[#111622] border border-white/15 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 shrink-0">
          <h2 className="font-display text-base font-bold tracking-wide text-white">
            Ajustes y Controles
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            aria-label="Cerrar ajustes"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="grid grid-cols-2 gap-2 px-4 pt-2.5 shrink-0">
          <button
            onClick={() => setTab('general')}
            className={`py-1.5 rounded-xl text-xs font-display font-bold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'general'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0B0F17] text-slate-300 border border-white/10 hover:bg-white/5'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Sensibilidad y Gráficos</span>
          </button>
          <button
            onClick={() => setTab('controls')}
            className={`py-1.5 rounded-xl text-xs font-display font-bold flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'controls'
                ? 'bg-amber-500 text-slate-950'
                : 'bg-[#0B0F17] text-slate-300 border border-white/10 hover:bg-white/5'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Editar Controles</span>
          </button>
        </div>

        <div className="p-4 space-y-3 flex-1 min-h-0 overflow-y-auto text-xs sm:text-sm">
          {tab === 'general' ? (
            <>
              {/* Sensitivity Sliders */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-medium">Sensibilidad General</span>
                  <span className="font-mono-hud text-amber-400 font-bold">{settings.generalSens}</span>
                </div>
                <input
                  type="range"
                  min={20}
                  max={100}
                  value={settings.generalSens}
                  onChange={(e) => update('generalSens', Number(e.target.value))}
                  className="w-full h-1.5 accent-amber-500 cursor-pointer"
                />

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-slate-300 font-medium">Mira Punto Rojo (ADS)</span>
                  <span className="font-mono-hud text-amber-400 font-bold">{settings.adsSens}</span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={settings.adsSens}
                  onChange={(e) => update('adsSens', Number(e.target.value))}
                  className="w-full h-1.5 accent-amber-500 cursor-pointer"
                />

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-slate-300 font-medium">Mira 2x (Subfusiles)</span>
                  <span className="font-mono-hud text-amber-400 font-bold">
                    {settings.scope2xSens ?? 52}
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={settings.scope2xSens ?? 52}
                  onChange={(e) => update('scope2xSens', Number(e.target.value))}
                  className="w-full h-1.5 accent-amber-500 cursor-pointer"
                />

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-slate-300 font-medium">Mira 4x (Largo Alcance)</span>
                  <span className="font-mono-hud text-amber-400 font-bold">
                    {settings.scope4xSens ?? 44}
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={settings.scope4xSens ?? 44}
                  onChange={(e) => update('scope4xSens', Number(e.target.value))}
                  className="w-full h-1.5 accent-amber-500 cursor-pointer"
                />

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-slate-300 font-medium">Mira Francotirador (AWM / 6x)</span>
                  <span className="font-mono-hud text-amber-400 font-bold">{settings.scopeSens}</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={settings.scopeSens}
                  onChange={(e) => update('scopeSens', Number(e.target.value))}
                  className="w-full h-1.5 accent-amber-500 cursor-pointer"
                />

                <div className="flex items-center justify-between pt-0.5">
                  <span className="text-slate-300 font-medium">Cámara Libre</span>
                  <span className="font-mono-hud text-amber-400 font-bold">
                    {settings.freeLookSens ?? 65}
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  value={settings.freeLookSens ?? 65}
                  onChange={(e) => update('freeLookSens', Number(e.target.value))}
                  className="w-full h-1.5 accent-amber-500 cursor-pointer"
                />
              </div>

              <div className="h-px bg-white/10" />

              {/* Free Fire Aim Mode Selector */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-200 font-display font-bold text-xs uppercase tracking-wider">
                    Precisión de Apuntado (Tipo Free Fire)
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {AIM_MODE_OPTIONS.map((opt) => {
                    const active = (settings.aimMode ?? 'default') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          onChange({
                            ...settings,
                            aimMode: opt.id,
                            aimAssist: opt.id !== 'full_control',
                          })
                        }
                        className={`px-3 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-amber-500/20 border-amber-400 text-white'
                            : 'bg-[#0B0F17] border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-xs">{opt.label}</span>
                          <span
                            className={`font-mono-hud text-[10px] font-bold ${
                              active ? 'text-amber-300' : 'text-slate-500'
                            }`}
                          >
                            {active ? 'ACTIVO' : 'ELEGIR'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-snug mt-0.5">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="h-px bg-white/10" />

              {/* Screen Orientation (Horizontal Only) */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-slate-300 font-medium">Orientación de Pantalla</span>
                <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/50 text-[11px] font-semibold text-amber-300">
                  Solo Horizontal
                </span>
              </div>

              {/* Graphics Quality */}
              <div className="flex items-center justify-between gap-3">
                <span className="text-slate-300 font-medium">Gráficos (Android)</span>
                <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0B0F17] border border-white/10">
                  {(['suave', 'estandar', 'ultra'] as const).map((q) => (
                    <button
                      key={q}
                      onClick={() => update('graphicsQuality', q)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold capitalize transition-colors ${
                        settings.graphicsQuality === q
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
                <button
                  onClick={() => update('aimAssist', !settings.aimAssist)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/10 text-left"
                >
                  <span className="text-slate-200 font-medium">Asistencia de Apuntado</span>
                  <span className={`font-mono-hud text-[11px] font-bold ${settings.aimAssist ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {settings.aimAssist ? 'ACTIVO' : 'NO'}
                  </span>
                </button>

                <button
                  onClick={() => update('autoPickup', !settings.autoPickup)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/10 text-left"
                >
                  <span className="text-slate-200 font-medium">Recolección Automática</span>
                  <span className={`font-mono-hud text-[11px] font-bold ${settings.autoPickup ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {settings.autoPickup ? 'ACTIVO' : 'NO'}
                  </span>
                </button>

                <button
                  onClick={() => update('soundEnabled', !settings.soundEnabled)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/10 text-left"
                >
                  <span className="text-slate-200 font-medium">Efectos de Audio</span>
                  <span className={`font-mono-hud text-[11px] font-bold ${settings.soundEnabled ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {settings.soundEnabled ? 'ACTIVO' : 'MUDO'}
                  </span>
                </button>

                <button
                  onClick={() => update('musicEnabled', !(settings.musicEnabled ?? true))}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/10 text-left"
                >
                  <span className="text-slate-200 font-medium">Música Temática (Lobby)</span>
                  <span
                    className={`font-mono-hud text-[11px] font-bold ${
                      (settings.musicEnabled ?? true) ? 'text-emerald-400' : 'text-slate-500'
                    }`}
                  >
                    {(settings.musicEnabled ?? true) ? 'ACTIVO' : 'MUDO'}
                  </span>
                </button>

                <button
                  onClick={() => update('showDesktopHints', !settings.showDesktopHints)}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/10 text-left"
                >
                  <span className="text-slate-200 font-medium">Guía de Teclado (PC)</span>
                  <span className={`font-mono-hud text-[11px] font-bold ${settings.showDesktopHints ? 'text-emerald-400' : 'text-slate-500'}`}>
                    {settings.showDesktopHints ? 'VISIBLE' : 'OCULTA'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              {/* Custom Touch HUD Launch Card */}
              <div className="p-3 rounded-xl bg-gradient-to-r from-amber-500/15 to-sky-500/10 border border-amber-400/40 flex items-center justify-between gap-2.5">
                <div>
                  <div className="font-display font-bold text-xs sm:text-sm text-white">
                    Custom HUD (Botones Táctiles)
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Mueve, cambia tamaño y transparencia de disparo, gloo y joystick.
                  </div>
                </div>
                <button
                  onClick={onOpenHudEditor}
                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs shrink-0 shadow"
                >
                  Personalizar HUD
                </button>
              </div>

              {/* PC Keybindings */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-[11px] font-mono-hud uppercase tracking-wider text-slate-300">
                    <Keyboard className="w-3.5 h-3.5 text-sky-400" />
                    <span>Controles de Teclado (PC)</span>
                  </div>
                  <button
                    onClick={() => update('keybinds', { ...DEFAULT_KEYBINDS })}
                    className="px-2 py-1 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restablecer</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {KEYBIND_LABELS.map(({ action, label }) => {
                    const isListening = listeningAction === action;
                    return (
                      <button
                        key={action}
                        onClick={() => setListeningAction(isListening ? null : action)}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-left transition-colors ${
                          isListening
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-[#0B0F17] border-white/10 text-slate-200 hover:border-white/25'
                        }`}
                      >
                        <span className="text-xs font-medium">{label}</span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono-hud text-[11px] font-bold ${
                            isListening
                              ? 'bg-amber-500 text-slate-950'
                              : 'bg-white/10 text-sky-300'
                          }`}
                        >
                          {isListening ? 'Pulsa tecla...' : formatKeyCode(keybinds[action])}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#0B0F17] border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
          {inMatch && onExitMatch ? (
            <button
              onClick={onExitMatch}
              className="px-3.5 py-2 rounded-xl bg-red-600/20 border border-red-500/40 text-red-300 hover:bg-red-600/30 font-semibold text-xs transition-colors"
            >
              Volver al Lobby
            </button>
          ) : (
            <button
              onClick={onOpenHudEditor}
              className="px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 font-semibold text-xs transition-colors flex items-center gap-1.5"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Editar HUD</span>
            </button>
          )}
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm transition-colors"
          >
            Guardar y Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
