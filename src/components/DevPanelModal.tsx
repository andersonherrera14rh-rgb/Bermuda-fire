import { useEffect, useState } from 'react';
import {
  Crown,
  FlaskConical,
  Flame,
  Gift,
  PartyPopper,
  Rocket,
  RotateCcw,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  CollabThemeId,
  LiveOpsBundle,
  LiveOpsSnapshot,
  WeaponId,
} from '../game/types';
import {
  createCustomEvoOnServer,
  createDevEventOnServer,
  createDevMissionOnServer,
  fetchStaffLiveOps,
  publishStagingOnServer,
  resetStagingOnServer,
  updateCollabOnServer,
  updateLuckConfigOnServer,
} from '../lib/liveOpsClient';

interface DevPanelModalProps {
  actorPlayerId: string;
  onLiveOpsUpdated: (prod: LiveOpsSnapshot) => void;
  onOpenOwnerPanel: () => void;
  onClose: () => void;
}

type DevTab = 'evo' | 'luck' | 'collab' | 'events' | 'owner';

export function DevPanelModal({
  actorPlayerId,
  onLiveOpsUpdated,
  onOpenOwnerPanel,
  onClose,
}: DevPanelModalProps) {
  const [env, setEnv] = useState<'staging' | 'production'>('staging');
  const [tab, setTab] = useState<DevTab>('evo');
  const [bundle, setBundle] = useState<LiveOpsBundle | null>(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Custom Evo draft
  const [evoName, setEvoName] = useState('M4A1 Fénix Glacial');
  const [evoWeaponId, setEvoWeaponId] = useState<WeaponId>('m4a1');
  const [evoPrimary, setEvoPrimary] = useState('#38bdf8');
  const [evoAccent, setEvoAccent] = useState('#fbbf24');
  const [evoFireFx, setEvoFireFx] = useState('Ráfaga de hielo estelar');
  const [evoKillFx, setEvoKillFx] = useState('Vórtice de escarcha y oro');
  const [evoEmote, setEvoEmote] = useState('Aura del Fénix');
  const [evoAttrLabel, setEvoAttrLabel] = useState('Daño');
  const [evoAttrDelta, setEvoAttrDelta] = useState('++');

  // Luck Royale draft
  const [luckName, setLuckName] = useState('Luck Royale Especial');
  const [luckTheme, setLuckTheme] = useState<CollabThemeId>('none');
  const [luckDiamondCost, setLuckDiamondCost] = useState('40');
  const [luckTicketCost, setLuckTicketCost] = useState('1');
  const [luckPity, setLuckPity] = useState('10');

  // Collab draft
  const [collabName, setCollabName] = useState('');
  const [collabTheme, setCollabTheme] = useState<CollabThemeId>('none');
  const [collabSummary, setCollabSummary] = useState('');

  // Event & Mission drafts
  const [evTitle, setEvTitle] = useState('');
  const [evKind, setEvKind] = useState<'event' | 'mission' | 'crate' | 'pass'>('event');
  const [evDesc, setEvDesc] = useState('');
  const [evReward, setEvReward] = useState('Tokens Evo + Cajas');

  const [msPeriod, setMsPeriod] = useState<'daily' | 'weekly'>('daily');
  const [msTitle, setMsTitle] = useState('');
  const [msGoal, setMsGoal] = useState('3');
  const [msMetric, setMsMetric] = useState<'matches' | 'kills' | 'damage' | 'wins' | 'headshots'>('kills');
  const [msTokens, setMsTokens] = useState('25');
  const [msCrates, setMsCrates] = useState('1');
  const [msDiamonds, setMsDiamonds] = useState('50');

  useEffect(() => {
    void (async () => {
      const res = await fetchStaffLiveOps(actorPlayerId);
      if (res.ok && res.bundle) {
        setBundle(res.bundle);
        const snap = res.bundle.staging;
        setLuckName(snap.luckRoyale.name);
        setLuckTheme(snap.luckRoyale.theme);
        setLuckDiamondCost(String(snap.luckRoyale.diamondCost));
        setLuckTicketCost(String(snap.luckRoyale.ticketCost));
        setLuckPity(String(snap.luckRoyale.pitySpins));
        setCollabName(snap.collab.name);
        setCollabTheme(snap.collab.theme);
        setCollabSummary(snap.collab.specialItemsSummary);
      }
    })();
  }, [actorPlayerId]);

  const activeSnap = bundle ? bundle[env] : null;

  const applyBundle = (nextBundle: LiveOpsBundle, msg: string) => {
    setBundle(nextBundle);
    onLiveOpsUpdated(nextBundle.production);
    setFeedback({ ok: true, text: msg });
  };

  const runAction = async (
    task: () => Promise<{ ok: boolean; error?: string; bundle?: LiveOpsBundle }>,
    okMsg: string
  ) => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await task();
      if (!res.ok || !res.bundle) {
        setFeedback({ ok: false, text: res.error || 'Error al guardar cambios.' });
        return;
      }
      applyBundle(res.bundle, okMsg);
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
        className="w-[600px] max-w-[92%] h-[440px] max-h-[82%] min-h-0 shrink-0 flex flex-col rounded-sm bg-[#090d18] border border-cyan-400/55 shadow-2xl overflow-hidden text-slate-100"
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 bg-gradient-to-r from-[#0a1d2e] via-[#111827] to-[#1e1233] border-b border-cyan-400/35 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Wrench className="w-4 h-4 text-cyan-300 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display font-black text-sm tracking-wide text-white truncate">
                DEV PANEL
              </h2>
              <p className="text-[10px] font-mono-hud text-cyan-200/85 truncate">
                Pruebas · Armas Evo · Luck · Eventos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setEnv('staging')}
              className={`px-2 py-1 rounded-sm text-[10px] font-bold flex items-center gap-1 border ${
                env === 'staging'
                  ? 'bg-amber-500 text-slate-950 border-amber-200'
                  : 'bg-white/6 text-slate-300 border-white/12'
              }`}
            >
              <FlaskConical className="w-3 h-3" /> Prueba
            </button>
            <button
              type="button"
              onClick={() => setEnv('production')}
              className={`px-2 py-1 rounded-sm text-[10px] font-bold flex items-center gap-1 border ${
                env === 'production'
                  ? 'bg-emerald-500 text-slate-950 border-emerald-200'
                  : 'bg-white/6 text-slate-300 border-white/12'
              }`}
            >
              <Rocket className="w-3 h-3" /> En Vivo
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel de desarrolladores"
              className="h-8 px-2.5 rounded-sm bg-red-600/85 hover:bg-red-500 border border-red-300/60 flex items-center gap-1 text-white font-display font-bold text-xs shrink-0 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>

        {/* Staging Publish Bar */}
        <div className="px-4 py-2 bg-[#060b14] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
          <div className="font-mono-hud text-slate-300">
            Editando:{' '}
            <strong className={env === 'staging' ? 'text-amber-300' : 'text-emerald-300'}>
              {env === 'staging' ? 'SERVIDOR DE PRUEBA' : 'SERVIDOR EN VIVO (TODOS LOS JUGADORES)'}
            </strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => resetStagingOnServer(actorPlayerId),
                  'Servidor de prueba reiniciado desde producción.'
                )
              }
              className="px-2.5 py-1 rounded-sm bg-white/8 hover:bg-white/15 border border-white/12 text-slate-200 inline-flex items-center gap-1 font-semibold"
            >
              <RotateCcw className="w-3 h-3" /> Reiniciar Pruebas
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                void runAction(
                  () => publishStagingOnServer(actorPlayerId),
                  '¡Cambios de prueba publicados en vivo para todos los jugadores!'
                )
              }
              className="px-3 py-1 rounded-sm bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold inline-flex items-center gap-1"
            >
              <Rocket className="w-3 h-3" /> Publicar Pruebas a Todos
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 p-2 bg-[#0a1020] border-b border-white/10 overflow-x-auto shrink-0">
          {(
            [
              { id: 'evo', label: 'Armas Evolutivas', Icon: Sparkles },
              { id: 'luck', label: 'Luck Royale', Icon: Flame },
              { id: 'collab', label: 'Colaboraciones', Icon: PartyPopper },
              { id: 'events', label: 'Eventos y Misiones', Icon: Gift },
              { id: 'owner', label: 'Panel Dueño', Icon: Crown },
            ] as const
          ).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 rounded-sm text-xs font-display font-bold flex items-center gap-1.5 whitespace-nowrap ${
                tab === id
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-white/6 text-slate-300 hover:bg-white/12'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-3 text-xs">
          {feedback && (
            <div
              className={`p-2.5 rounded-sm border ${
                feedback.ok
                  ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-200'
                  : 'bg-red-500/15 border-red-400/45 text-red-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {tab === 'evo' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3 rounded-sm bg-white/5 border border-white/12">
                <input
                  value={evoName}
                  onChange={(e) => setEvoName(e.target.value)}
                  placeholder="Nombre del arma evo"
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <select
                  value={evoWeaponId}
                  onChange={(e) => setEvoWeaponId(e.target.value as WeaponId)}
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                >
                  <option value="m4a1">M4A1</option>
                  <option value="ak47">AK-47</option>
                  <option value="scar">SCAR</option>
                  <option value="mp40">MP40</option>
                  <option value="awm">AWM</option>
                  <option value="m1887">M1887</option>
                </select>
                <div className="flex items-center gap-2">
                  <label className="text-slate-400">Color:</label>
                  <input
                    type="color"
                    value={evoPrimary}
                    onChange={(e) => setEvoPrimary(e.target.value)}
                    className="w-8 h-7 bg-transparent cursor-pointer"
                  />
                  <label className="text-slate-400">Brillo:</label>
                  <input
                    type="color"
                    value={evoAccent}
                    onChange={(e) => setEvoAccent(e.target.value)}
                    className="w-8 h-7 bg-transparent cursor-pointer"
                  />
                </div>
                <input
                  value={evoFireFx}
                  onChange={(e) => setEvoFireFx(e.target.value)}
                  placeholder="Efecto de disparo (Nv.4)"
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <input
                  value={evoKillFx}
                  onChange={(e) => setEvoKillFx(e.target.value)}
                  placeholder="Efecto de eliminación (Nv.6)"
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <input
                  value={evoEmote}
                  onChange={(e) => setEvoEmote(e.target.value)}
                  placeholder="Nombre emote exclusivo (Nv.7)"
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <input
                  value={evoAttrLabel}
                  onChange={(e) => setEvoAttrLabel(e.target.value)}
                  placeholder="Atributo (Daño / Cadencia)"
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <input
                  value={evoAttrDelta}
                  onChange={(e) => setEvoAttrDelta(e.target.value)}
                  placeholder="Bonus (++, +)"
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () =>
                        createCustomEvoOnServer({
                          actorPlayerId,
                          env,
                          name: evoName,
                          weaponId: evoWeaponId,
                          primaryColor: evoPrimary,
                          accentColor: evoAccent,
                          emissiveColor: evoAccent,
                          fireEffectLabel: evoFireFx,
                          killEffectLabel: evoKillFx,
                          emoteName: evoEmote,
                          attrLabel: evoAttrLabel,
                          attrDelta: evoAttrDelta,
                        }),
                      `Arma evolutiva "${evoName}" guardada en ${env === 'staging' ? 'Prueba' : 'En Vivo'}.`
                    )
                  }
                  className="px-3 py-1.5 rounded-sm bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-black"
                >
                  Crear / Subir Arma Evo
                </button>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-display font-bold uppercase text-slate-300">
                  Armas Evo creadas en {env === 'staging' ? 'Prueba' : 'En Vivo'} (
                  {activeSnap?.customEvos.length ?? 0})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(activeSnap?.customEvos ?? []).map((w) => (
                    <div
                      key={w.id}
                      className="p-2.5 rounded-sm bg-white/5 border border-white/12 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-display font-bold text-white truncate">{w.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {w.weaponId.toUpperCase()} · {w.fireEffectLabel} · Emote: {w.emoteName}
                        </div>
                      </div>
                      <span
                        style={{ backgroundColor: w.primaryColor, borderColor: w.accentColor }}
                        className="w-6 h-6 rounded-sm border-2 shrink-0"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'luck' && (
            <div className="space-y-3 p-3 rounded-sm bg-white/5 border border-white/12">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={luckName}
                  onChange={(e) => setLuckName(e.target.value)}
                  placeholder="Nombre del Luck Royale"
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <select
                  value={luckTheme}
                  onChange={(e) => setLuckTheme(e.target.value as CollabThemeId)}
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                >
                  <option value="navidad">Navidad</option>
                  <option value="halloween">Halloween</option>
                  <option value="verano">Verano</option>
                  <option value="cyberpunk">Cyberpunk</option>
                  <option value="none">Clásico</option>
                </select>
                <label className="flex items-center justify-between gap-2 bg-black/35 px-2.5 py-1.5 rounded-sm border border-white/10">
                  <span>Costo Diamantes</span>
                  <input
                    type="number"
                    min={1}
                    value={luckDiamondCost}
                    onChange={(e) => setLuckDiamondCost(e.target.value)}
                    className="w-20 px-1.5 py-0.5 rounded-sm bg-black/60 border border-white/15 text-white font-mono-hud"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 bg-black/35 px-2.5 py-1.5 rounded-sm border border-white/10">
                  <span>Tickets por giro</span>
                  <input
                    type="number"
                    min={1}
                    value={luckTicketCost}
                    onChange={(e) => setLuckTicketCost(e.target.value)}
                    className="w-20 px-1.5 py-0.5 rounded-sm bg-black/60 border border-white/15 text-white font-mono-hud"
                  />
                </label>
                <label className="flex items-center justify-between gap-2 bg-black/35 px-2.5 py-1.5 rounded-sm border border-white/10">
                  <span>Giro garantizado (Pity)</span>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={luckPity}
                    onChange={(e) => setLuckPity(e.target.value)}
                    className="w-20 px-1.5 py-0.5 rounded-sm bg-black/60 border border-white/15 text-white font-mono-hud"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      () =>
                        updateLuckConfigOnServer({
                          actorPlayerId,
                          env,
                          name: luckName,
                          theme: luckTheme,
                          diamondCost: Number(luckDiamondCost) || 40,
                          ticketCost: Number(luckTicketCost) || 1,
                          pitySpins: Number(luckPity) || 10,
                          active: true,
                        }),
                      `Luck Royale guardado en ${env === 'staging' ? 'Prueba' : 'En Vivo'}.`
                    )
                  }
                  className="px-3 py-1.5 rounded-sm bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black"
                >
                  Guardar Luck Royale
                </button>
              </div>
            </div>
          )}

          {tab === 'collab' && (
            <div className="space-y-3 p-3 rounded-sm bg-white/5 border border-white/12">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  value={collabName}
                  onChange={(e) => setCollabName(e.target.value)}
                  placeholder="Nombre de la colaboración"
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <select
                  value={collabTheme}
                  onChange={(e) => setCollabTheme(e.target.value as CollabThemeId)}
                  className="px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                >
                  <option value="navidad">Navidad</option>
                  <option value="halloween">Halloween</option>
                  <option value="verano">Verano</option>
                  <option value="cyberpunk">Cyberpunk</option>
                  <option value="none">Ninguno</option>
                </select>
              </div>
              <input
                value={collabSummary}
                onChange={(e) => setCollabSummary(e.target.value)}
                placeholder="Resumen de ropas, skins, emotes y mascotas"
                className="w-full px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void runAction(
                    () =>
                      updateCollabOnServer({
                        actorPlayerId,
                        env,
                        active: collabTheme !== 'none',
                        name: collabName,
                        theme: collabTheme,
                        decorateLobby: true,
                        decorateMaps: true,
                        musicEnabled: true,
                        specialItemsSummary: collabSummary,
                      }),
                    `Colaboración actualizada en ${env === 'staging' ? 'Prueba' : 'En Vivo'}.`
                  )
                }
                className="px-4 py-2 rounded-sm bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950 font-display font-black"
              >
                Activar / Guardar Colaboración
              </button>
            </div>
          )}

          {tab === 'events' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* New Event / Crate / Pass */}
              <div className="p-3 rounded-sm bg-white/5 border border-white/12 space-y-2">
                <h4 className="font-display font-bold text-amber-300 uppercase">
                  Crear Evento / Caja / Pase
                </h4>
                <input
                  value={evTitle}
                  onChange={(e) => setEvTitle(e.target.value)}
                  placeholder="Título del evento"
                  className="w-full px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <select
                  value={evKind}
                  onChange={(e) =>
                    setEvKind(e.target.value as 'event' | 'mission' | 'crate' | 'pass')
                  }
                  className="w-full px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                >
                  <option value="event">Evento Especial</option>
                  <option value="crate">Caja Nueva</option>
                  <option value="pass">Pase Élite</option>
                  <option value="mission">Reto</option>
                </select>
                <input
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  placeholder="Descripción breve"
                  className="w-full px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <input
                  value={evReward}
                  onChange={(e) => setEvReward(e.target.value)}
                  placeholder="Premios"
                  className="w-full px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <button
                  type="button"
                  disabled={busy || !evTitle.trim()}
                  onClick={() => {
                    void runAction(
                      () =>
                        createDevEventOnServer({
                          actorPlayerId,
                          env,
                          title: evTitle.trim(),
                          kind: evKind,
                          description: evDesc.trim() || 'Nuevo contenido del juego',
                          rewardSummary: evReward.trim(),
                        }),
                      `Evento "${evTitle.trim()}" creado.`
                    );
                    setEvTitle('');
                    setEvDesc('');
                  }}
                  className="w-full py-1.5 rounded-sm bg-amber-400 hover:bg-amber-300 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-display font-bold"
                >
                  Crear Contenido
                </button>
              </div>

              {/* New Mission */}
              <div className="p-3 rounded-sm bg-white/5 border border-white/12 space-y-2">
                <h4 className="font-display font-bold text-sky-300 uppercase">
                  Crear Misión Diaria o Semanal
                </h4>
                <input
                  value={msTitle}
                  onChange={(e) => setMsTitle(e.target.value)}
                  placeholder="Ej: Consigue 5 bajas con AK-47"
                  className="w-full px-2.5 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={msPeriod}
                    onChange={(e) => setMsPeriod(e.target.value as 'daily' | 'weekly')}
                    className="px-2 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                  >
                    <option value="daily">Diaria</option>
                    <option value="weekly">Semanal</option>
                  </select>
                  <select
                    value={msMetric}
                    onChange={(e) =>
                      setMsMetric(
                        e.target.value as 'matches' | 'kills' | 'damage' | 'wins' | 'headshots'
                      )
                    }
                    className="px-2 py-1.5 rounded-sm bg-black/50 border border-white/15 text-white"
                  >
                    <option value="kills">Bajas</option>
                    <option value="matches">Partidas</option>
                    <option value="damage">Daño</option>
                    <option value="wins">Booyahs</option>
                    <option value="headshots">Headshots</option>
                  </select>
                </div>
                <div className="grid grid-cols-4 gap-1.5 font-mono-hud">
                  <input
                    type="number"
                    min={1}
                    value={msGoal}
                    onChange={(e) => setMsGoal(e.target.value)}
                    placeholder="Meta"
                    title="Meta"
                    className="px-2 py-1 rounded-sm bg-black/50 border border-white/15 text-white"
                  />
                  <input
                    type="number"
                    min={0}
                    value={msTokens}
                    onChange={(e) => setMsTokens(e.target.value)}
                    placeholder="Tok"
                    title="Tokens Evo"
                    className="px-2 py-1 rounded-sm bg-black/50 border border-white/15 text-white"
                  />
                  <input
                    type="number"
                    min={0}
                    value={msCrates}
                    onChange={(e) => setMsCrates(e.target.value)}
                    placeholder="Caj"
                    title="Cajas Navideñas"
                    className="px-2 py-1 rounded-sm bg-black/50 border border-white/15 text-white"
                  />
                  <input
                    type="number"
                    min={0}
                    value={msDiamonds}
                    onChange={(e) => setMsDiamonds(e.target.value)}
                    placeholder="Dia"
                    title="Diamantes"
                    className="px-2 py-1 rounded-sm bg-black/50 border border-white/15 text-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={busy || !msTitle.trim()}
                  onClick={() => {
                    void runAction(
                      () =>
                        createDevMissionOnServer({
                          actorPlayerId,
                          env,
                          period: msPeriod,
                          title: msTitle.trim(),
                          goal: Math.max(1, Number(msGoal) || 1),
                          metric: msMetric,
                          rewardTokens: Math.max(0, Number(msTokens) || 0),
                          rewardCrates: Math.max(0, Number(msCrates) || 0),
                          rewardDiamonds: Math.max(0, Number(msDiamonds) || 0),
                        }),
                      `Misión "${msTitle.trim()}" añadida.`
                    );
                    setMsTitle('');
                  }}
                  className="w-full py-1.5 rounded-sm bg-sky-400 hover:bg-sky-300 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-display font-bold"
                >
                  Agregar Misión
                </button>
              </div>
            </div>
          )}

          {tab === 'owner' && (
            <div className="p-6 rounded-sm bg-white/5 border border-amber-400/35 text-center space-y-3">
              <Crown className="w-10 h-10 text-amber-400 mx-auto" />
              <h3 className="font-display font-black text-base text-amber-300">
                Herramientas del Dueño Integradas
              </h3>
              <p className="text-xs text-slate-300 max-w-md mx-auto">
                Abre el Panel del Dueño independiente para dar o quitar diamantes, oro, tokens
                evolutivos, cajas navideñas, tickets Luck, skins, ropas, emotes, insignias ✅ / M /
                D y banear cuentas.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOwnerPanel();
                }}
                className="px-5 py-2 rounded-sm bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-black text-xs uppercase tracking-wider"
              >
                Abrir Panel del Dueño
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
