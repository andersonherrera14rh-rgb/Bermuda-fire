import type { PlayerBadgesState } from '../game/types';

interface PlayerBadgesProps {
  badges?: PlayerBadgesState | null;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_MAP = {
  xs: {
    box: 'w-3.5 h-3.5',
    text: 'text-[9px]',
  },
  sm: {
    box: 'w-4 h-4',
    text: 'text-[10px]',
  },
  md: {
    box: 'w-5 h-5',
    text: 'text-[11px]',
  },
};

export function PlayerBadges({ badges, size = 'sm', className = '' }: PlayerBadgesProps) {
  if (!badges || (!badges.verified && !badges.moderator && !badges.owner)) {
    return null;
  }

  const dims = SIZE_MAP[size];

  return (
    <span
      className={`inline-flex items-center gap-0.5 shrink-0 align-middle ${className}`}
      aria-label="Insignias del jugador"
    >
      {badges.verified && (
        <span
          title="Jugador Verificado (✅)"
          className={`${dims.box} inline-flex items-center justify-center rounded-sm bg-sky-500 border border-sky-200/80 shadow-sm shrink-0`}
        >
          <svg viewBox="0 0 24 24" className="w-[78%] h-[78%]" fill="none" aria-hidden="true">
            <path
              d="M5 12.5L9.6 17L19 7.5"
              stroke="#ffffff"
              strokeWidth="3.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      )}

      {badges.moderator && (
        <span
          title="Moderador (M)"
          className={`${dims.box} ${dims.text} inline-flex items-center justify-center rounded-sm bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 border border-amber-200/85 font-display font-black text-slate-950 leading-none shadow-sm shrink-0`}
        >
          M
        </span>
      )}

      {badges.owner && (
        <span
          title="Dueño del Juego (D)"
          className={`${dims.box} ${dims.text} inline-flex items-center justify-center rounded-sm bg-gradient-to-br from-rose-500 via-red-600 to-amber-500 border border-amber-200/90 font-display font-black text-white leading-none shadow-sm shrink-0`}
        >
          D
        </span>
      )}
    </span>
  );
}
