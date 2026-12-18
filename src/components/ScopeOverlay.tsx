import React from 'react';
import { SCOPES } from '../game/constants';
import { ScopeId, ScopeTargetMarker } from '../game/types';

interface ScopeOverlayProps {
  scopeId: ScopeId;
  isFiring?: boolean;
  targets?: ScopeTargetMarker[];
}

function ThermalOrNightSilhouette({
  target,
  mode,
}: {
  target: ScopeTargetMarker;
  mode: 'thermal' | 'night';
}) {
  const rawHeight = Math.max(10, target.bottomY - target.topY);
  const h = Math.min(440, rawHeight);
  const w = target.knocked ? Math.max(14, h * 1.15) : Math.max(8, h * 0.44);
  const isThermal = mode === 'thermal';
  const showDist = h >= 18;

  const gradId = `${mode}-sig-${target.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const glowId = `${mode}-glow-${target.id.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: `${target.screenX}px`,
        top: `${target.topY}px`,
        width: `${w}px`,
        height: `${h}px`,
        transform: 'translateX(-50%)',
      }}
    >
      <svg
        viewBox={target.knocked ? '0 0 80 56' : '0 0 44 100'}
        className="w-full h-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={glowId} cx="50%" cy="45%" r="58%">
            {isThermal ? (
              target.isEnemy ? (
                <>
                  <stop offset="0%" stopColor="rgba(255, 196, 61, 0.65)" />
                  <stop offset="48%" stopColor="rgba(249, 115, 22, 0.34)" />
                  <stop offset="100%" stopColor="rgba(220, 38, 38, 0)" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="rgba(56, 189, 248, 0.48)" />
                  <stop offset="100%" stopColor="rgba(14, 165, 233, 0)" />
                </>
              )
            ) : target.isEnemy ? (
              <>
                <stop offset="0%" stopColor="rgba(163, 230, 53, 0.48)" />
                <stop offset="60%" stopColor="rgba(34, 197, 94, 0.2)" />
                <stop offset="100%" stopColor="rgba(22, 163, 74, 0)" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="rgba(103, 232, 249, 0.35)" />
                <stop offset="100%" stopColor="rgba(6, 182, 212, 0)" />
              </>
            )}
          </radialGradient>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="0%" y2="100%">
            {isThermal ? (
              target.isEnemy ? (
                <>
                  <stop offset="0%" stopColor="#ffffff" />
                  <stop offset="28%" stopColor="#fef08a" />
                  <stop offset="64%" stopColor="#fb923c" />
                  <stop offset="100%" stopColor="#ef4444" />
                </>
              ) : (
                <>
                  <stop offset="0%" stopColor="#e0f2fe" />
                  <stop offset="55%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#0284c7" />
                </>
              )
            ) : target.isEnemy ? (
              <>
                <stop offset="0%" stopColor="#f7fee7" />
                <stop offset="40%" stopColor="#86efac" />
                <stop offset="100%" stopColor="#22c55e" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#cffafe" />
                <stop offset="100%" stopColor="#22d3ee" />
              </>
            )}
          </linearGradient>
        </defs>

        {target.knocked ? (
          <>
            <ellipse cx="40" cy="30" rx="44" ry="26" fill={`url(#${glowId})`} />
            <circle cx="19" cy="24" r="9" fill={`url(#${gradId})`} opacity={isThermal ? 0.94 : 0.72} />
            <rect
              x="25"
              y="20"
              width="32"
              height="18"
              rx="8"
              fill={`url(#${gradId})`}
              opacity={isThermal ? 0.92 : 0.68}
            />
            <rect
              x="51"
              y="26"
              width="22"
              height="11"
              rx="5"
              fill={`url(#${gradId})`}
              opacity={isThermal ? 0.88 : 0.62}
            />
          </>
        ) : (
          <>
            <ellipse cx="22" cy="44" rx="28" ry="52" fill={`url(#${glowId})`} />
            {/* Head (brightest thermal hotspot) */}
            <circle
              cx="22"
              cy="12"
              r="7.8"
              fill={isThermal && target.isEnemy ? '#ffffff' : `url(#${gradId})`}
              stroke={isThermal ? (target.isEnemy ? '#ef4444' : '#0284c7') : '#bbf7d0'}
              strokeWidth={isThermal ? 1.4 : 1.1}
              opacity={isThermal ? 0.96 : 0.78}
            />
            {/* Shoulders & Torso */}
            <path
              d="M9 24 C9 20.5 14 19.5 22 19.5 C30 19.5 35 20.5 35 24 L32.5 55 C32 57 30 58 22 58 C14 58 12 57 11.5 55 Z"
              fill={`url(#${gradId})`}
              stroke={isThermal ? (target.isEnemy ? '#dc2626' : '#0284c7') : '#86efac'}
              strokeWidth={isThermal ? 1.4 : 1}
              opacity={isThermal ? 0.93 : 0.62}
            />
            {/* Arms */}
            <rect
              x="4"
              y="23"
              width="6.5"
              height="27"
              rx="3.2"
              fill={`url(#${gradId})`}
              opacity={isThermal ? 0.86 : 0.52}
            />
            <rect
              x="33.5"
              y="23"
              width="6.5"
              height="27"
              rx="3.2"
              fill={`url(#${gradId})`}
              opacity={isThermal ? 0.86 : 0.52}
            />
            {/* Legs */}
            <rect
              x="12.5"
              y="56"
              width="8"
              height="39"
              rx="3.8"
              fill={`url(#${gradId})`}
              opacity={isThermal ? 0.88 : 0.55}
            />
            <rect
              x="23.5"
              y="56"
              width="8"
              height="39"
              rx="3.8"
              fill={`url(#${gradId})`}
              opacity={isThermal ? 0.88 : 0.55}
            />
          </>
        )}
      </svg>

      {showDist && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 top-full mt-0.5 text-[10px] font-mono-hud font-bold tabular-nums whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] ${
            isThermal
              ? target.isEnemy
                ? 'text-amber-200'
                : 'text-sky-200'
              : target.isEnemy
                ? 'text-lime-200'
                : 'text-cyan-200'
          }`}
        >
          {Math.round(target.distance)}m
        </div>
      )}
    </div>
  );
}

export const ScopeOverlay: React.FC<ScopeOverlayProps> = ({
  scopeId,
  isFiring = false,
  targets = [],
}) => {
  const scope = SCOPES[scopeId] ?? SCOPES.red_dot;
  const kickClass = isFiring ? '-translate-y-[3px] scale-[1.012]' : 'translate-y-0 scale-100';

  // Free Fire Punto Rojo (open reflex sight, minimal peripheral vignette)
  if (scopeId === 'red_dot') {
    return (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden animate-evo-scope-in">
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle, transparent 56%, rgba(2, 5, 12, 0.24) 88%, rgba(2, 4, 10, 0.42) 100%)',
          }}
        />
        <div
          className={`relative w-[min(34vw,34vh,210px)] h-[min(34vw,34vh,210px)] transition-transform duration-75 ${kickClass}`}
        >
          <svg viewBox="0 0 200 200" className="w-full h-full" aria-label="Mira Punto Rojo">
            {/* Subtle reflex housing ring */}
            <circle cx="100" cy="100" r="88" fill="rgba(180, 220, 255, 0.04)" stroke="rgba(15, 23, 42, 0.85)" strokeWidth="7" />
            <circle cx="100" cy="100" r="84.5" fill="none" stroke="rgba(226, 232, 240, 0.32)" strokeWidth="1.2" />
            {/* 4 crisp perimeter reflex ticks */}
            <g stroke="rgba(248, 250, 252, 0.72)" strokeWidth="1.8" strokeLinecap="round">
              <line x1="100" y1="18" x2="100" y2="30" />
              <line x1="100" y1="170" x2="100" y2="182" />
              <line x1="18" y1="100" x2="30" y2="100" />
              <line x1="170" y1="100" x2="182" y2="100" />
            </g>
            {/* Glowing red center dot */}
            <circle cx="100" cy="100" r="7" fill="rgba(239, 68, 68, 0.28)" />
            <circle cx="100" cy="100" r="3" fill="#ff3b30" />
            <circle cx="100" cy="100" r="1.2" fill="#fee2e2" />
          </svg>
        </div>
      </div>
    );
  }

  // Free Fire Mira 2x (wide open optical tube, semi-dark peripheral ring, red center dot)
  if (scopeId === '2x') {
    return (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden animate-evo-scope-in">
        <div
          className={`relative w-[min(78vw,78vh,500px)] h-[min(78vw,78vh,500px)] rounded-full transition-transform duration-75 ${kickClass}`}
          style={{
            boxShadow: '0 0 0 150vmax rgba(3, 6, 12, 0.72)',
          }}
        >
          <svg viewBox="0 0 400 400" className="w-full h-full" aria-label="Mira 2x">
            <circle cx="200" cy="200" r="190" fill="rgba(56, 189, 248, 0.045)" stroke="#090d16" strokeWidth="20" />
            <circle cx="200" cy="200" r="180" fill="none" stroke="rgba(186, 230, 253, 0.35)" strokeWidth="1.5" />
            <circle cx="200" cy="200" r="176" fill="none" stroke="rgba(2, 6, 23, 0.7)" strokeWidth="2" />

            {/* Subtle inner tactical reticle circle */}
            <circle cx="200" cy="200" r="34" fill="none" stroke="rgba(15, 23, 42, 0.88)" strokeWidth="1.8" />
            <circle cx="200" cy="200" r="34" fill="none" stroke="rgba(255, 255, 255, 0.25)" strokeWidth="0.7" />

            {/* Duplex crosshair posts */}
            <g stroke="#05080f" strokeLinecap="round">
              <line x1="22" y1="200" x2="108" y2="200" strokeWidth="4.2" />
              <line x1="292" y1="200" x2="378" y2="200" strokeWidth="4.2" />
              <line x1="200" y1="22" x2="200" y2="108" strokeWidth="4.2" />
              <line x1="200" y1="292" x2="200" y2="378" strokeWidth="4.2" />

              <line x1="108" y1="200" x2="188" y2="200" strokeWidth="1.5" />
              <line x1="212" y1="200" x2="292" y2="200" strokeWidth="1.5" />
              <line x1="200" y1="108" x2="200" y2="188" strokeWidth="1.5" />
              <line x1="200" y1="212" x2="200" y2="292" strokeWidth="1.5" />

              {/* Fine range ticks */}
              {[136, 158, 242, 264].map((pos) => (
                <React.Fragment key={pos}>
                  <line x1={pos} y1="196" x2={pos} y2="204" strokeWidth="1.3" />
                  <line x1="196" y1={pos} x2="204" y2={pos} strokeWidth="1.3" />
                </React.Fragment>
              ))}
            </g>

            {/* Illuminated center dot */}
            <circle cx="200" cy="200" r="6" fill="rgba(239, 68, 68, 0.28)" />
            <circle cx="200" cy="200" r="2.6" fill="#ff3b30" />
            <circle cx="200" cy="200" r="1" fill="#ffffff" />
          </svg>
          <span
            className="absolute bottom-[8%] left-1/2 -translate-x-1/2 text-[11px] font-mono-hud font-bold tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
            style={{ color: scope.color }}
          >
            2X
          </span>
        </div>
      </div>
    );
  }

  // Free Fire Mira 4x (ACOG-style tactical optic with red chevron & BDC stadia ticks)
  if (scopeId === '4x') {
    return (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden animate-evo-scope-in">
        <div
          className={`relative w-[min(86vw,86vh,580px)] h-[min(86vw,86vh,580px)] rounded-full transition-transform duration-75 ${kickClass}`}
          style={{
            boxShadow: '0 0 0 150vmax rgba(2, 4, 10, 0.92)',
          }}
        >
          <svg viewBox="0 0 400 400" className="w-full h-full" aria-label="Mira 4x">
            <circle cx="200" cy="200" r="190" fill="rgba(245, 158, 11, 0.03)" stroke="#070a12" strokeWidth="22" />
            <circle cx="200" cy="200" r="179" fill="none" stroke="rgba(203, 213, 225, 0.34)" strokeWidth="1.4" />
            <circle cx="200" cy="200" r="174" fill="none" stroke="rgba(0, 0, 0, 0.72)" strokeWidth="3" />

            {/* Outer thick tactical posts */}
            <g stroke="#04070d" strokeLinecap="butt">
              <line x1="20" y1="200" x2="118" y2="200" strokeWidth="5" />
              <line x1="282" y1="200" x2="380" y2="200" strokeWidth="5" />
              <line x1="200" y1="296" x2="200" y2="380" strokeWidth="5" />

              {/* Hairlines */}
              <line x1="118" y1="200" x2="188" y2="200" strokeWidth="1.4" />
              <line x1="212" y1="200" x2="282" y2="200" strokeWidth="1.4" />
              <line x1="200" y1="22" x2="200" y2="186" strokeWidth="1.1" strokeOpacity="0.6" />
              <line x1="200" y1="210" x2="200" y2="296" strokeWidth="1.5" />

              {/* Windage ticks */}
              {[134, 152, 170, 230, 248, 266].map((x) => (
                <line key={`wx-${x}`} x1={x} y1="196" x2={x} y2="204" strokeWidth="1.2" />
              ))}

              {/* BDC stadia drop ladder */}
              <line x1="186" y1="228" x2="214" y2="228" strokeWidth="1.6" />
              <line x1="189" y1="252" x2="211" y2="252" strokeWidth="1.5" />
              <line x1="192" y1="274" x2="208" y2="274" strokeWidth="1.4" />
            </g>

            {/* BDC numeric labels */}
            <g fill="rgba(15, 23, 42, 0.9)" fontSize="9" fontFamily="monospace" fontWeight="700">
              <text x="219" y="231">4</text>
              <text x="216" y="255">6</text>
              <text x="213" y="277">8</text>
            </g>

            {/* Illuminated red ACOG chevron */}
            <polyline
              points="191,208 200,199 209,208"
              fill="none"
              stroke="rgba(239, 68, 68, 0.35)"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points="191,208 200,199 209,208"
              fill="none"
              stroke="#ff3b30"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="200" cy="200" r="1.4" fill="#fef2f2" />
          </svg>
          <span
            className="absolute bottom-[7%] left-1/2 -translate-x-1/2 text-[11px] font-mono-hud font-bold tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
            style={{ color: scope.color }}
          >
            4X
          </span>
        </div>
      </div>
    );
  }

  // Free Fire Mira 6x (full blackout sniper precision mil-dot reticle)
  if (scopeId === '6x') {
    return (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden animate-evo-scope-in">
        <div
          className={`relative w-[min(90vw,90vh,630px)] h-[min(90vw,90vh,630px)] rounded-full transition-transform duration-75 ${kickClass}`}
          style={{
            boxShadow: '0 0 0 150vmax rgba(1, 2, 6, 0.975)',
          }}
        >
          <svg viewBox="0 0 400 400" className="w-full h-full" aria-label="Mira 6x de francotirador">
            <circle cx="200" cy="200" r="190" fill="rgba(16, 36, 48, 0.05)" stroke="#05070d" strokeWidth="22" />
            <circle cx="200" cy="200" r="179" fill="none" stroke="rgba(148, 163, 184, 0.42)" strokeWidth="1.4" />
            <circle cx="200" cy="200" r="175" fill="none" stroke="rgba(0, 0, 0, 0.78)" strokeWidth="3.2" />

            {/* Full-span sniper reticle */}
            <g stroke="#03050a">
              <line x1="20" y1="200" x2="380" y2="200" strokeWidth="1.25" />
              <line x1="200" y1="20" x2="200" y2="380" strokeWidth="1.25" />

              {/* Heavy outer framing posts */}
              <line x1="20" y1="200" x2="96" y2="200" strokeWidth="5.2" />
              <line x1="304" y1="200" x2="380" y2="200" strokeWidth="5.2" />
              <line x1="200" y1="20" x2="200" y2="88" strokeWidth="3.8" />
              <line x1="200" y1="304" x2="200" y2="380" strokeWidth="5.2" />

              {/* Precision mil-dots & ticks */}
              {[116, 136, 156, 176, 224, 244, 264, 284].map((p) => (
                <React.Fragment key={`m-${p}`}>
                  <line x1={p} y1="196.5" x2={p} y2="203.5" strokeWidth="1.3" />
                  <circle cx={p} cy="200" r="1.45" fill="#03050a" />
                  <line x1="196.5" y1={p} x2="203.5" y2={p} strokeWidth="1.3" />
                  <circle cx="200" cy={p} r="1.45" fill="#03050a" />
                </React.Fragment>
              ))}

              {/* Stadia range bracket lower-left */}
              <line x1="120" y1="292" x2="178" y2="292" strokeWidth="1.2" />
              <path d="M120 264 Q146 286 178 289" fill="none" strokeWidth="1.2" />
            </g>

            {/* Illuminated crimson pinpoint center */}
            <circle cx="200" cy="200" r="5" fill="rgba(239, 68, 68, 0.32)" />
            <circle cx="200" cy="200" r="2.1" fill="#ef4444" />
            <circle cx="200" cy="200" r="0.8" fill="#ffffff" />
          </svg>
          <span
            className="absolute bottom-[6.5%] left-1/2 -translate-x-1/2 text-[11px] font-mono-hud font-bold tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
            style={{ color: scope.color }}
          >
            6X
          </span>
        </div>
      </div>
    );
  }

  // Free Fire Mira Térmica (sees glowing enemies through smoke) & Mira Nocturna (night vision)
  const isThermal = scopeId === 'thermal';
  const lensClip = 'circle(min(42vw, 42vh, 282px) at 50% 50%)';

  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden animate-evo-scope-in">
      {/* Optical lens tint layer (strictly clipped to the circular lens, zero backdrop-blur) */}
      <div
        className="absolute inset-0"
        style={{
          clipPath: lensClip,
          background: isThermal
            ? 'radial-gradient(circle at 50% 50%, rgba(12, 34, 82, 0.3) 0%, rgba(10, 24, 62, 0.42) 72%, rgba(6, 12, 32, 0.68) 100%)'
            : 'radial-gradient(circle at 50% 50%, rgba(34, 197, 94, 0.14) 0%, rgba(20, 122, 52, 0.3) 74%, rgba(3, 34, 14, 0.64) 100%)',
        }}
      />

      {/* Fine scanlines for Night Vision / subtle FLIR grid for Thermal */}
      <div
        className="absolute inset-0"
        style={{
          clipPath: lensClip,
          backgroundImage: isThermal
            ? 'repeating-linear-gradient(to bottom, transparent 0px, transparent 5px, rgba(56, 189, 248, 0.06) 6px)'
            : 'repeating-linear-gradient(to bottom, transparent 0px, transparent 3px, rgba(0, 26, 10, 0.2) 4px)',
        }}
      />

      {/* Projected 3D-to-2D heat-signature / night-vision silhouettes (visible right through smoke) */}
      <div className="absolute inset-0" style={{ clipPath: lensClip }}>
        {targets.map((t) => (
          <ThermalOrNightSilhouette key={t.id} target={t} mode={isThermal ? 'thermal' : 'night'} />
        ))}
      </div>

      {/* Circular tactical bezel + pixel-locked outer blackout */}
      <div
        className={`relative w-[min(86vw,86vh,580px)] h-[min(86vw,86vh,580px)] rounded-full transition-transform duration-75 ${kickClass}`}
        style={{
          boxShadow: isThermal
            ? '0 0 0 150vmax rgba(2, 4, 12, 0.96)'
            : '0 0 0 150vmax rgba(1, 5, 3, 0.96)',
        }}
      >
        <svg
          viewBox="0 0 400 400"
          className="w-full h-full"
          aria-label={isThermal ? 'Mira Térmica' : 'Mira Nocturna'}
        >
          <circle
            cx="200"
            cy="200"
            r="190"
            fill="none"
            stroke={isThermal ? '#060a16' : '#030d06'}
            strokeWidth="22"
          />
          <circle
            cx="200"
            cy="200"
            r="179"
            fill="none"
            stroke={isThermal ? 'rgba(249, 115, 22, 0.55)' : 'rgba(74, 222, 128, 0.55)'}
            strokeWidth="1.6"
          />

          {/* Tactical framing corner brackets */}
          <g
            fill="none"
            stroke={isThermal ? 'rgba(251, 146, 60, 0.72)' : 'rgba(134, 239, 172, 0.72)'}
            strokeWidth="1.8"
          >
            <polyline points="118,136 118,118 136,118" />
            <polyline points="264,118 282,118 282,136" />
            <polyline points="118,264 118,282 136,282" />
            <polyline points="264,282 282,282 282,264" />
          </g>

          {/* Digital reticle crosshairs */}
          <g
            stroke={isThermal ? 'rgba(255, 237, 213, 0.88)' : 'rgba(187, 247, 208, 0.9)'}
            strokeLinecap="round"
          >
            <line x1="38" y1="200" x2="108" y2="200" strokeWidth="3.2" />
            <line x1="292" y1="200" x2="362" y2="200" strokeWidth="3.2" />
            <line x1="200" y1="294" x2="200" y2="362" strokeWidth="3.2" />

            <line x1="108" y1="200" x2="184" y2="200" strokeWidth="1.4" />
            <line x1="216" y1="200" x2="292" y2="200" strokeWidth="1.4" />
            <line x1="200" y1="52" x2="200" y2="184" strokeWidth="1.3" />
            <line x1="200" y1="216" x2="200" y2="294" strokeWidth="1.3" />

            {[136, 160, 240, 264].map((p) => (
              <React.Fragment key={`t-${p}`}>
                <line x1={p} y1="196" x2={p} y2="204" strokeWidth="1.3" />
                <line x1="196" y1={p} x2="204" y2={p} strokeWidth="1.3" />
              </React.Fragment>
            ))}
          </g>

          {/* Center target diamond / chevron */}
          {isThermal ? (
            <>
              <rect
                x="194"
                y="194"
                width="12"
                height="12"
                transform="rotate(45 200 200)"
                fill="none"
                stroke="#f97316"
                strokeWidth="1.6"
              />
              <circle cx="200" cy="200" r="2.2" fill="#fef08a" />
            </>
          ) : (
            <>
              <polyline
                points="192,207 200,199 208,207"
                fill="none"
                stroke="#4ade80"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="200" cy="200" r="1.6" fill="#ecfccb" />
            </>
          )}
        </svg>

        {/* Subtle optical mode readout */}
        <span
          className="absolute top-[8%] left-1/2 -translate-x-1/2 text-[10px] font-mono-hud font-bold tracking-widest uppercase whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
          style={{ color: scope.color }}
        >
          {isThermal ? 'TÉRMICA · 2.8X' : 'NOCTURNA · 2.8X'}
        </span>
        {isThermal && (
          <span className="absolute bottom-[7%] left-1/2 -translate-x-1/2 text-[10px] font-mono-hud text-amber-200/85 tabular-nums whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]">
            {targets.filter((t) => t.isEnemy).length > 0
              ? `CALOR: ${targets.filter((t) => t.isEnemy).length}`
              : 'FLIR'}
          </span>
        )}
      </div>
    </div>
  );
};
