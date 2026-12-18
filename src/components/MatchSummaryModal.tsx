import { Trophy, RotateCcw, Home, Star, ShieldAlert } from 'lucide-react';
import { BR_TEAM_SIZE_META, getClashRankInfo, getRankInfo } from '../game/constants';
import { BrTeamSize, GameMode, MatchResultPlayerRow, PlayerBadgesState } from '../game/types';
import { PlayerBadges } from './PlayerBadges';

interface MatchSummaryModalProps {
  result: {
    victory: boolean;
    placement: number;
    kills: number;
    assists: number;
    damageDealt: number;
    headshots: number;
    survivalTimeSec: number;
    mode: GameMode;
    brTeamSize?: BrTeamSize;
    antiCheatBlocked?: boolean;
    antiCheatReason?: string | null;
    resultsTable?: MatchResultPlayerRow[];
  };
  playerName?: string;
  playerAvatarUrl?: string;
  playerBadges?: PlayerBadgesState | null;
  rankDelta: number;
  rankPoints: number;
  starsDelta: number;
  clashStars: number;
  goldEarned: number;
  xpEarned?: number;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export function MatchSummaryModal({
  result,
  playerName,
  playerAvatarUrl,
  playerBadges,
  rankDelta,
  rankPoints,
  starsDelta,
  clashStars,
  goldEarned,
  xpEarned = 0,
  onPlayAgain,
  onReturnLobby,
}: MatchSummaryModalProps) {
  const mins = Math.floor(result.survivalTimeSec / 60);
  const secs = result.survivalTimeSec % 60;
  const isClash = result.mode === 'clash_squad';
  const isBr = result.mode === 'br_bermuda';
  const isBlocked = Boolean(result.antiCheatBlocked);
  const rank = getRankInfo(rankPoints);
  const prevRank = getRankInfo(Math.max(0, rankPoints - rankDelta));
  const clashRank = getClashRankInfo(clashStars);
  const prevClashRank = getClashRankInfo(Math.max(0, clashStars - starsDelta));
  const promoted =
    !isBlocked &&
    (isClash
      ? clashRank.minStars > prevClashRank.minStars
      : rank.minPoints > prevRank.minPoints);
  const activeRankName = isClash ? clashRank.name : rank.name;

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div
        className={`w-full max-w-md rounded-2xl bg-[#111622] border shadow-2xl overflow-hidden ${
          isBlocked ? 'border-red-500/60' : 'border-white/15'
        }`}
      >
        <div
          className={`px-6 py-6 text-center border-b border-white/10 ${
            isBlocked
              ? 'bg-gradient-to-b from-red-600/35 to-transparent'
              : result.victory
                ? 'bg-gradient-to-b from-amber-500/25 to-transparent'
                : 'bg-gradient-to-b from-red-600/20 to-transparent'
          }`}
        >
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-black/40 border border-white/10 mb-3">
            {isBlocked ? (
              <ShieldAlert className="w-7 h-7 text-red-400" />
            ) : (
              <Trophy className={`w-7 h-7 ${result.victory ? 'text-amber-400' : 'text-slate-400'}`} />
            )}
          </div>
          <h1
            className={`font-display text-3xl sm:text-4xl font-bold tracking-wider ${
              isBlocked ? 'text-red-400' : result.victory ? 'text-amber-400' : 'text-red-400'
            }`}
          >
            {isBlocked ? 'PARTIDA BLOQUEADA' : result.victory ? '¡BOOYAH!' : 'ELIMINADO'}
          </h1>
          {playerName && (
            <div className="mt-2 inline-flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-sm bg-black/35 border border-white/10">
              {playerAvatarUrl && (
                <img
                  src={playerAvatarUrl}
                  alt={playerName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-sm object-cover shrink-0"
                />
              )}
              <span className="font-display font-bold text-xs text-white">{playerName}</span>
              <PlayerBadges badges={playerBadges} size="sm" />
            </div>
          )}
          {isBlocked ? (
            <div className="mt-2 space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-red-300">
                Sistema Anti-Trampas Activo
              </p>
              <p className="text-xs text-slate-300">
                Motivo: {result.antiCheatReason || 'Actividad ilegal detectada'}. Puntos y recompensas anulados para proteger a los jugadores.
              </p>
            </div>
          ) : (
            <p className="text-sm text-slate-300 mt-1">
              Puesto #{result.placement} ·{' '}
              {isBr
                ? `BR Clasificatoria · ${BR_TEAM_SIZE_META[result.brTeamSize ?? 'solo'].label}`
                : isClash
                  ? 'Duelo de Escuadras'
                  : 'Entrenamiento'}{' '}
              · {mins}:{secs.toString().padStart(2, '0')}
            </p>
          )}
          {promoted && (
            <div className="mt-2 inline-block px-3 py-1 rounded-lg bg-amber-500/20 border border-amber-400/60 text-xs font-display font-bold text-amber-300">
              ¡ASCENDISTE A {activeRankName.toUpperCase()}
              {isClash ? ' (DE)' : ''}!
            </div>
          )}
        </div>

        <div className="p-6 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-3.5">
            <div className="text-xs text-slate-400">Eliminaciones</div>
            <div className="font-mono-hud text-2xl font-bold text-white mt-0.5">{result.kills}</div>
          </div>
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-3.5">
            <div className="text-xs text-slate-400">Asistencias</div>
            <div className="font-mono-hud text-2xl font-bold text-sky-400 mt-0.5">{result.assists}</div>
          </div>
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-3.5">
            <div className="text-xs text-slate-400">Daño Infligido</div>
            <div className="font-mono-hud text-2xl font-bold text-white mt-0.5">{result.damageDealt}</div>
          </div>
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-3.5">
            <div className="text-xs text-slate-400">Tiros a la Cabeza</div>
            <div className="font-mono-hud text-2xl font-bold text-amber-400 mt-0.5">{result.headshots}</div>
          </div>
        </div>

        <div className="px-6 pb-5 space-y-2">
          {isClash ? (
            <>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300 font-mono-hud">
                <span className="inline-flex items-center gap-1">
                  <strong style={{ color: clashRank.color }}>{clashRank.name}</strong>
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400 inline" />
                  <span>
                    {clashRank.starsToNext !== null
                      ? `${Math.max(0, clashStars - clashRank.minStars)} / ${clashRank.starsToNext}`
                      : clashStars}
                  </span>
                  <strong
                    className={
                      starsDelta > 0
                        ? 'text-emerald-400'
                        : starsDelta < 0
                          ? 'text-red-400'
                          : 'text-slate-400'
                    }
                  >
                    {starsDelta > 0
                      ? `(+${starsDelta}★)`
                      : starsDelta < 0
                        ? `(${starsDelta}★)`
                        : '(Protegido)'}
                  </strong>
                </span>
                <span>
                  Recompensa: <strong className="text-amber-400">+{goldEarned} Oro</strong>
                </span>
              </div>
              {clashRank.nextStars !== null && (
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(
                          6,
                          ((clashStars - clashRank.minStars) /
                            (clashRank.nextStars - clashRank.minStars)) *
                            100
                        )
                      )}%`,
                      backgroundColor: clashRank.color,
                    }}
                    className="h-full"
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300 font-mono-hud">
                <span>
                  <strong style={{ color: rank.color }}>{rank.name}</strong> ({rankPoints}
                  {rank.nextPoints !== null ? ` / ${rank.nextPoints}` : ''} pts){' '}
                  <strong className={rankDelta > 0 ? 'text-emerald-400' : 'text-slate-400'}>
                    {rankDelta > 0 ? `+${rankDelta} pts` : '0 pts'}
                  </strong>
                </span>
                <span>
                  Recompensa: <strong className="text-amber-400">+{goldEarned} Oro</strong>
                </span>
              </div>
              {isBr && (
                <div className="text-[11px] text-slate-400">
                  Puntos solo por desempeño (bajas, asistencias y daño) · 0 pts por puesto o supervivencia
                </div>
              )}
              {rank.nextPoints !== null && (
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    style={{
                      width: `${Math.min(
                        100,
                        Math.max(4, ((rankPoints - rank.minPoints) / (rank.nextPoints - rank.minPoints)) * 100)
                      )}%`,
                      backgroundColor: rank.color,
                    }}
                    className="h-full"
                  />
                </div>
              )}
            </>
          )}
          {!isBlocked && xpEarned > 0 && (
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono-hud text-slate-300 pt-1">
              <span>
                Experiencia ganada: <strong className="text-sky-300">+{xpEarned} XP</strong>
              </span>
            </div>
          )}
        </div>

        {!isBlocked && result.resultsTable && result.resultsTable.length > 0 && (
          <div className="px-6 pb-4">
            <div className="rounded-xl bg-[#0B0F17] border border-white/10 overflow-hidden">
              <div className="px-3 py-2 border-b border-white/10 flex items-center justify-between">
                <span className="font-display font-bold text-[11px] uppercase tracking-wider text-amber-300">
                  Tabla de Resultados (Vivos y tus Bajas)
                </span>
                <span className="font-mono-hud text-[10px] text-slate-400">
                  {result.resultsTable.length} jugadores
                </span>
              </div>
              <div className="max-h-[168px] overflow-y-auto divide-y divide-white/5">
                {result.resultsTable.map((row) => (
                  <div
                    key={row.id}
                    className={`px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] ${
                      row.isPlayer ? 'bg-amber-500/12' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`font-mono-hud text-[9px] font-bold px-1.5 py-0.5 rounded-sm shrink-0 ${
                          row.status === 'alive'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                            : 'bg-red-500/20 text-red-300 border border-red-400/40'
                        }`}
                      >
                        {row.status === 'alive' ? 'VIVO' : 'ELIMINADO'}
                      </span>
                      <span className="font-display font-semibold text-white truncate">
                        {row.name}
                        {row.isPlayer ? ' (Tú)' : ''}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 font-mono-hud text-[10px] tabular-nums">
                      <span className="text-amber-300 font-bold">{row.kills} bajas</span>
                      <span className="text-slate-400 w-12 text-right">{row.damage} dñ</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="px-6 pb-6 flex items-center gap-3">
          <button
            onClick={onReturnLobby}
            className="flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm transition-colors"
          >
            <Home className="w-4 h-4" />
            Lobby
          </button>
          <button
            onClick={onPlayAgain}
            className="flex-1 min-h-[46px] flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Jugar de Nuevo
          </button>
        </div>
      </div>
    </div>
  );
}
