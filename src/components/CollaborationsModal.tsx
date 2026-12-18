import { useState } from 'react';
import { Music, PartyPopper, Sparkles, X } from 'lucide-react';
import { CollabThemeId, LiveOpsCollabConfig, LiveOpsSnapshot } from '../game/types';
import { updateCollabOnServer } from '../lib/liveOpsClient';

interface CollaborationsModalProps {
  actorPlayerId: string;
  liveOps: LiveOpsSnapshot | null;
  onUpdated: (next: LiveOpsSnapshot) => void;
  onClose: () => void;
}

const THEME_OPTIONS: Array<{ id: CollabThemeId; label: string; desc: string; swatch: string }> = [
  {
    id: 'navidad',
    label: 'Navidad',
    desc: 'Luces, árboles gigantes, nieve cayendo, renos y música navideña',
    swatch: '#dc2626',
  },
  {
    id: 'halloween',
    label: 'Halloween',
    desc: 'Calabazas brillantes, neblina oscura y melodía de misterio',
    swatch: '#f97316',
  },
  {
    id: 'verano',
    label: 'Verano',
    desc: 'Sombrillas tropicales, brisa dorada y ritmo playero',
    swatch: '#0ea5e9',
  },
  {
    id: 'cyberpunk',
    label: 'Cyberpunk',
    desc: 'Arcos neón magenta y cian con pulso sintético',
    swatch: '#a855f7',
  },
  {
    id: 'none',
    label: 'Sin Tema',
    desc: 'Lobby y mapas en apariencia clásica normal',
    swatch: '#475569',
  },
];

export function CollaborationsModal({
  actorPlayerId,
  liveOps,
  onUpdated,
  onClose,
}: CollaborationsModalProps) {
  const initial: LiveOpsCollabConfig = liveOps?.collab ?? {
    active: false,
    name: '',
    theme: 'none',
    decorateLobby: false,
    decorateMaps: false,
    musicEnabled: false,
    specialItemsSummary: '',
    updatedAt: Date.now(),
    updatedBy: '',
  };

  const [name, setName] = useState(initial.name);
  const [theme, setTheme] = useState<CollabThemeId>(initial.theme);
  const [decorateLobby, setDecorateLobby] = useState(initial.decorateLobby);
  const [decorateMaps, setDecorateMaps] = useState(initial.decorateMaps);
  const [musicEnabled, setMusicEnabled] = useState(initial.musicEnabled);
  const [summary, setSummary] = useState(initial.specialItemsSummary);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSave = async (active: boolean) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await updateCollabOnServer({
        actorPlayerId,
        env: 'production',
        active,
        name: name.trim() || 'Colaboración Especial',
        theme: active ? theme : 'none',
        decorateLobby,
        decorateMaps,
        musicEnabled,
        specialItemsSummary: summary.trim(),
      });
      if (!res.ok || !res.bundle) {
        setFeedback({ ok: false, text: res.error || 'No se pudo activar la colaboración.' });
        return;
      }
      onUpdated(res.bundle.production);
      setFeedback({
        ok: true,
        text: active
          ? `¡Colaboración "${name.trim() || 'Especial'}" activada en vivo en lobby y mapas!`
          : 'Colaboración desactivada. Lobby y mapas volvieron al modo normal.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-[540px] max-w-[92%] h-[420px] max-h-[80%] min-h-0 shrink-0 flex flex-col rounded-sm bg-[#0c1120] border border-fuchsia-400/55 shadow-2xl overflow-hidden text-slate-100"
      >
        <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#2c1238] via-[#13182a] to-[#0f2636] border-b border-fuchsia-400/35 flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <PartyPopper className="w-4 h-4 text-fuchsia-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-black text-sm sm:text-base tracking-wide text-white truncate">
                COLABORACIONES
              </h2>
              <p className="text-[10px] font-mono-hud text-fuchsia-200/85 truncate">
                Decora lobby, mapas y música · Solo Staff
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar colaboraciones"
            className="h-8 px-2.5 rounded-sm bg-red-600/85 hover:bg-red-500 border border-red-300/60 flex items-center gap-1 text-white font-display font-bold text-xs shrink-0 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Salir</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3 text-xs">
          {feedback && (
            <div
              className={`p-2.5 rounded-sm border ${
                feedback.ok
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-red-500/15 border-red-400/50 text-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="font-display font-bold uppercase tracking-wider text-slate-300 block">
              Nombre de la Colaboración
            </label>
            <input
              type="text"
              maxLength={48}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej: Navidad Bermuda, Halloween Nocturno, Verano Solar..."
              className="w-full px-3 py-2 rounded-sm bg-black/50 border border-white/15 text-sm text-white focus:outline-none focus:border-fuchsia-400"
            />
          </div>

          <div className="space-y-2">
            <label className="font-display font-bold uppercase tracking-wider text-slate-300 block">
              Tema Visual y Musical
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {THEME_OPTIONS.map((opt) => {
                const active = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTheme(opt.id)}
                    className={`p-2.5 rounded-sm border text-left transition-colors ${
                      active
                        ? 'bg-fuchsia-500/20 border-fuchsia-300 text-white'
                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        style={{ backgroundColor: opt.swatch }}
                        className="w-3.5 h-3.5 rounded-sm shrink-0"
                      />
                      <span className="font-display font-bold text-xs">{opt.label}</span>
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => setDecorateLobby((v) => !v)}
              className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                decorateLobby
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              <span className="inline-flex items-center gap-1 font-semibold">
                <Sparkles className="w-3.5 h-3.5" /> Lobby
              </span>
              <span className="font-mono-hud text-[10px] font-bold">
                {decorateLobby ? 'SÍ' : 'NO'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setDecorateMaps((v) => !v)}
              className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                decorateMaps
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              <span className="inline-flex items-center gap-1 font-semibold">
                <Sparkles className="w-3.5 h-3.5" /> Mapas
              </span>
              <span className="font-mono-hud text-[10px] font-bold">
                {decorateMaps ? 'SÍ' : 'NO'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMusicEnabled((v) => !v)}
              className={`p-2.5 rounded-sm border flex items-center justify-between gap-2 ${
                musicEnabled
                  ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                  : 'bg-white/5 border-white/10 text-slate-400'
              }`}
            >
              <span className="inline-flex items-center gap-1 font-semibold">
                <Music className="w-3.5 h-3.5" /> Música
              </span>
              <span className="font-mono-hud text-[10px] font-bold">
                {musicEnabled ? 'SÍ' : 'NO'}
              </span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="font-display font-bold uppercase tracking-wider text-slate-300 block">
              Resumen de Objetos de la Colaboración
            </label>
            <input
              type="text"
              maxLength={140}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Ej: Ropas, mascotas, skins evolutivas y emotes especiales"
              className="w-full px-3 py-2 rounded-sm bg-black/50 border border-white/15 text-xs text-white"
            />
          </div>
        </div>

        <div className="px-4 py-3 bg-[#070b14] border-t border-white/10 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSave(false)}
            className="px-3.5 py-2 rounded-sm bg-white/10 hover:bg-red-600/35 border border-white/15 text-xs font-bold text-slate-200"
          >
            Desactivar Tema
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSave(true)}
            className="px-5 py-2 rounded-sm bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950 font-display font-black text-xs uppercase tracking-wider"
          >
            {busy ? 'Activando...' : 'Activar Colaboración'}
          </button>
        </div>
      </div>
    </div>
  );
}
