import React from 'react';
import { EVO_WEAPON_META, EvoSkinId, isEvoSkinId } from '../game/evoWeapons';

interface EvoHoloSightOverlayProps {
  isFiring?: boolean;
}

/**
 * Open, non-blocking futuristic holographic reflex sight for MP40 Cromática when aiming (ADS).
 */
export const EvoHoloSightOverlay: React.FC<EvoHoloSightOverlayProps> = ({ isFiring = false }) => {
  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center animate-evo-scope-in">
      <div className="relative w-[min(64vw,64vh)] h-[min(64vw,64vh)] max-w-[290px] max-h-[290px] flex items-center justify-center">
        <svg
          viewBox="0 0 280 280"
          className="w-full h-full overflow-visible animate-evo-hue"
          aria-label="Mira Holográfica MP40 Cromática"
        >
          <defs>
            <linearGradient id="mp40HoloGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="50%" stopColor="#a855f7" />
              <stop offset="100%" stopColor="#f472b6" />
            </linearGradient>
            <radialGradient id="mp40HoloGlass" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.02" />
              <stop offset="72%" stopColor="#a855f7" stopOpacity="0.06" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.18" />
            </radialGradient>
            <filter id="mp40HoloGlow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Translucent hexagonal holographic reflex glass */}
          <polygon
            points="140,36 228,88 228,192 140,244 52,192 52,88"
            fill="url(#mp40HoloGlass)"
          />

          {/* Twin curved crystalline outer reflex brackets */}
          <g fill="none" stroke="url(#mp40HoloGrad)" strokeLinecap="square" filter="url(#mp40HoloGlow)">
            <path d="M 78 56 L 38 92 L 38 188 L 78 224" strokeWidth="3.2" />
            <path d="M 202 56 L 242 92 L 242 188 L 202 224" strokeWidth="3.2" />
            <path d="M 64 78 L 48 96 L 48 184 L 64 202" strokeWidth="1.2" opacity="0.7" />
            <path d="M 216 78 L 232 96 L 232 184 L 216 202" strokeWidth="1.2" opacity="0.7" />
            {/* Top & bottom angular cobra-crest prongs */}
            <path d="M 106 38 L 140 24 L 174 38" strokeWidth="2.4" />
            <path d="M 114 242 L 140 254 L 166 242" strokeWidth="2" opacity="0.8" />
          </g>

          {/* Subtle counter-rotating holographic ring */}
          <g className="animate-evo-spin-slow" fill="none">
            <circle
              cx="140"
              cy="140"
              r="72"
              stroke="url(#mp40HoloGrad)"
              strokeWidth="1.2"
              strokeDasharray="18 22 6 22"
              opacity="0.58"
            />
          </g>

          {/* Horizontal & vertical crystalline range ticks */}
          <g stroke="#e0f2fe" strokeWidth="1.5" opacity="0.82">
            <line x1="68" y1="140" x2={isFiring ? '104' : '112'} y2="140" />
            <line x1={isFiring ? '176' : '168'} y1="140" x2="212" y2="140" />
            <line x1="140" y1="74" x2="140" y2={isFiring ? '104' : '112'} />
            <line x1="140" y1={isFiring ? '176' : '168'} x2="140" y2="206" />
          </g>

          {/* Inner reactive diamond reticle */}
          <g
            filter="url(#mp40HoloGlow)"
            className={`[transform-box:fill-box] origin-center transition-transform duration-75 ${
              isFiring ? 'scale-125' : 'scale-100'
            }`}
          >
            <polygon
              points="140,122 158,140 140,158 122,140"
              fill="none"
              stroke="url(#mp40HoloGrad)"
              strokeWidth="2"
            />
            <circle cx="140" cy="140" r={isFiring ? '3' : '2.2'} fill="#ffffff" stroke="#22d3ee" strokeWidth="1.1" />
          </g>
        </svg>

        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 font-mono-hud text-[10px] tracking-[0.22em] uppercase text-cyan-200/90 whitespace-nowrap">
          MP40 Cromática · Nv. 7
        </div>
      </div>
    </div>
  );
};

interface EvoKillBannerProps {
  skinId: string | undefined;
  killerName: string;
  victimName: string;
  headshot?: boolean;
}

/**
 * Free Fire-style exclusive elimination announcement banner for evolutionary weapons.
 */
export const EvoKillBanner: React.FC<EvoKillBannerProps> = ({
  skinId,
  killerName,
  victimName,
  headshot = false,
}) => {
  const resolvedSkin: EvoSkinId = isEvoSkinId(skinId) ? skinId : 'skin_awm_agujero_negro';
  const isAwm = resolvedSkin === 'skin_awm_agujero_negro';
  const meta = EVO_WEAPON_META[resolvedSkin];

  return (
    <div
      className={`animate-evo-banner-in pointer-events-none flex items-center gap-3 px-5 py-2 rounded-sm border shadow-2xl whitespace-nowrap ${
        isAwm
          ? 'bg-gradient-to-r from-[#090612]/96 via-[#230b3b]/96 to-[#090612]/96 border-purple-400/80 text-white'
          : 'bg-gradient-to-r from-[#071622]/96 via-[#201138]/96 to-[#250a26]/96 border-cyan-300/80 text-white'
      }`}
    >
      {/* Left signature geometric emblem */}
      <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" aria-hidden="true">
        {isAwm ? (
          <>
            <circle cx="18" cy="18" r="14" fill="none" stroke="#c084fc" strokeWidth="1.6" strokeDasharray="10 5" />
            <circle cx="18" cy="18" r="8.5" fill="#000000" stroke="#f8fafc" strokeWidth="1.8" />
            <path d="M 4 18 Q 18 10 32 18 Q 18 26 4 18 Z" fill="none" stroke="#e879f9" strokeWidth="1.2" />
          </>
        ) : (
          <>
            <polygon points="18,3 31,18 18,33 5,18" fill="none" stroke="#22d3ee" strokeWidth="1.8" />
            <polygon points="18,9 25,18 18,27 11,18" fill="#e879f9" fillOpacity="0.35" stroke="#f8fafc" strokeWidth="1.4" />
            <circle cx="18" cy="18" r="2.6" fill="#ffffff" />
          </>
        )}
      </svg>

      <div className="flex flex-col leading-tight">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-display font-black tracking-wide">
          <span className="text-white max-w-[110px] truncate">{killerName}</span>
          <span className={isAwm ? 'text-purple-300' : 'text-cyan-300'} aria-hidden="true">
            →
          </span>
          <span className={headshot ? 'text-rose-400 max-w-[110px] truncate' : 'text-slate-200 max-w-[110px] truncate'}>
            {victimName}
          </span>
          {headshot && (
            <span className="font-mono-hud text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Cabecero
            </span>
          )}
        </div>
        <div
          className={`font-mono-hud text-[10px] uppercase tracking-[0.18em] ${
            isAwm ? 'text-purple-200/90' : 'text-cyan-200/90'
          }`}
        >
          {meta.name} · Evolutiva Nv. 7
        </div>
      </div>
    </div>
  );
};
