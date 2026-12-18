import React from 'react';

export type SniperScopeVariant = 'standard_sr' | 'standard_awm' | 'evo_awm_blackhole';

interface SniperScopeOverlayProps {
  variant?: SniperScopeVariant;
  isAwm?: boolean;
}

export const SniperScopeOverlay: React.FC<SniperScopeOverlayProps> = ({ variant, isAwm }) => {
  const resolved: SniperScopeVariant =
    variant ?? (isAwm ? 'standard_awm' : 'standard_sr');

  if (resolved === 'standard_sr') {
    return (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center animate-evo-scope-in">
        <div
          className="w-full h-full flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle, transparent 36%, rgba(4,6,12,0.84) 50%, rgba(2,3,8,0.96) 72%)',
          }}
        >
          <div className="w-[min(74vw,74vh)] h-[min(74vw,74vh)] max-w-[380px] max-h-[380px] rounded-full border-2 border-white/60 relative">
            <div className="absolute inset-x-0 top-1/2 h-px bg-red-500/75" />
            <div className="absolute inset-y-0 left-1/2 w-px bg-red-500/75" />
          </div>
        </div>
      </div>
    );
  }

  if (resolved === 'standard_awm') {
    return (
      <div className="absolute inset-0 pointer-events-none flex items-center justify-center animate-evo-scope-in">
        <div
          className="w-full h-full flex items-center justify-center"
          style={{
            background:
              'radial-gradient(circle, transparent 35%, rgba(6,10,16,0.88) 49%, rgba(2,4,8,0.98) 70%)',
          }}
        >
          <div className="relative w-[min(76vw,76vh)] h-[min(76vw,76vh)] max-w-[400px] max-h-[400px] flex items-center justify-center">
            <svg viewBox="0 0 400 400" className="w-full h-full" aria-label="Mira táctica AWM 8x">
              <circle cx="200" cy="200" r="182" fill="rgba(16, 36, 46, 0.1)" stroke="#0f172a" strokeWidth="14" />
              <circle cx="200" cy="200" r="175" fill="none" stroke="rgba(148, 163, 184, 0.5)" strokeWidth="1.5" />
              <g stroke="#0b0f17" strokeWidth="1.4">
                <line x1="25" y1="200" x2="375" y2="200" />
                <line x1="200" y1="25" x2="200" y2="375" />
                <line x1="25" y1="200" x2="96" y2="200" strokeWidth="3.5" />
                <line x1="304" y1="200" x2="375" y2="200" strokeWidth="3.5" />
                <line x1="200" y1="304" x2="200" y2="375" strokeWidth="3.5" />
                {[116, 144, 172, 228, 256, 284].map((x) => (
                  <line key={`ax-${x}`} x1={x} y1="196" x2={x} y2="204" />
                ))}
                {[116, 144, 172, 228, 256, 284].map((y) => (
                  <line key={`ay-${y}`} x1="196" y1={y} x2="204" y2={y} />
                ))}
              </g>
              <circle cx="200" cy="200" r="2.1" fill="#ef4444" />
            </svg>
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 font-mono-hud text-[10px] tracking-widest uppercase text-slate-300/80">
              AWM · 8X
            </div>
          </div>
        </div>
      </div>
    );
  }

  // EVO AWM AGUJERO NEGRO — animated unique abyssal cosmic optic
  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center overflow-hidden animate-evo-scope-in">
      {/* Outer sniper darkness framing the circular lens */}
      <div
        className="w-full h-full flex items-center justify-center"
        style={{
          background:
            'radial-gradient(circle, transparent 34%, rgba(16,6,28,0.88) 48%, rgba(2,1,6,0.98) 69%)',
        }}
      >
        <div className="relative w-[min(80vw,80vh)] h-[min(80vw,80vh)] max-w-[430px] max-h-[430px] flex items-center justify-center">
          {/* Translucent abyssal violet-crimson tactical optic glass (kept crisp & clear for aiming) */}
          <div
            className="absolute inset-[18px] rounded-full overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, rgba(147, 51, 234, 0.08) 0%, rgba(136, 19, 55, 0.2) 64%, rgba(24, 5, 42, 0.56) 100%)',
              boxShadow: 'inset 0 0 32px rgba(88, 28, 135, 0.55), inset 0 0 18px rgba(0, 0, 0, 0.8)',
            }}
          >
            <div
              className="absolute inset-0 opacity-45"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, rgba(216, 180, 254, 0.08) 0px, rgba(216, 180, 254, 0.08) 1px, transparent 1px, transparent 4px)',
              }}
            />
          </div>

          {/* Reticle + Counter-Rotating Accretion Rune Rings + Jagged Cosmic Vortex + Bottom Glowing Eyes */}
          <svg
            viewBox="0 0 400 400"
            className="relative w-full h-full overflow-visible"
            aria-label="Mira AWM Agujero Negro"
          >
            <defs>
              <filter id="awmEyeGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="2.8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <filter id="awmLightningGlow" x="-30%" y="-30%" width="160%" height="160%">
                <feGaussianBlur stdDeviation="1.8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
              <clipPath id="awmLensClip">
                <circle cx="200" cy="200" r="176" />
              </clipPath>
            </defs>

            {/* Interior animated accretion geometry + mil-dot stadia reticle */}
            <g clipPath="url(#awmLensClip)">
              {/* Slowly rotating outer abyssal rune arc */}
              <g className="animate-evo-spin-slow" fill="none" stroke="rgba(192, 132, 252, 0.42)">
                <circle cx="200" cy="200" r="154" strokeWidth="1.5" strokeDasharray="38 18 10 18" />
                <circle cx="200" cy="200" r="162" strokeWidth="1" strokeDasharray="6 14" stroke="rgba(248, 250, 252, 0.35)" />
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <path
                    key={`rn-${deg}`}
                    d="M 200 38 L 204 49 L 200 46 L 196 49 Z"
                    fill="rgba(233, 213, 255, 0.55)"
                    stroke="none"
                    transform={`rotate(${deg} 200 200)`}
                  />
                ))}
              </g>

              {/* Counter-rotating inner photon ring */}
              <g className="animate-evo-spin-reverse" fill="none">
                <circle
                  cx="200"
                  cy="200"
                  r="112"
                  stroke="rgba(232, 121, 249, 0.28)"
                  strokeWidth="1.3"
                  strokeDasharray="24 32 8 32"
                />
                <circle
                  cx="200"
                  cy="200"
                  r="58"
                  stroke="rgba(243, 232, 255, 0.34)"
                  strokeWidth="1.1"
                  strokeDasharray="16 28"
                />
              </g>

              {/* Faint abyssal geometric chevron framing */}
              <g stroke="rgba(232, 121, 249, 0.24)" strokeWidth="2" fill="none">
                <path d="M 105 268 L 200 104 L 295 268" />
                <path d="M 134 268 L 200 148 L 266 268" strokeWidth="1.2" />
                <path d="M 78 244 L 122 244 M 278 244 L 322 244" strokeWidth="1.4" />
              </g>

              {/* Luminous violet backing for crosshair legibility on dark targets */}
              <g stroke="rgba(216, 180, 254, 0.34)" strokeWidth="2.4" strokeLinecap="butt">
                <line x1="28" y1="200" x2="184" y2="200" />
                <line x1="216" y1="200" x2="372" y2="200" />
                <line x1="200" y1="28" x2="200" y2="184" />
                <line x1="200" y1="216" x2="200" y2="372" />
              </g>

              {/* Sharp obsidian sniper reticle + mil-dot ticks + stadia drop bars */}
              <g stroke="#0e0516" strokeWidth="1.25" strokeLinecap="butt">
                <line x1="28" y1="200" x2="186" y2="200" />
                <line x1="214" y1="200" x2="372" y2="200" />
                <line x1="200" y1="28" x2="200" y2="186" />
                <line x1="200" y1="214" x2="200" y2="372" />

                {/* Horizontal Windage Ticks */}
                {[56, 84, 112, 140, 168, 232, 260, 288, 316, 344].map((x) => (
                  <line key={`hx-${x}`} x1={x} y1="196" x2={x} y2="204" strokeWidth="1.35" />
                ))}

                {/* Upper Vertical Ticks */}
                {[56, 84, 112, 140, 168].map((y) => (
                  <line key={`vy-${y}`} x1="196" y1={y} x2="204" y2={y} strokeWidth="1.35" />
                ))}

                {/* Lower Stadia Rangefinder / Bullet-Drop Ladder */}
                <line x1="169" y1="224" x2="231" y2="224" strokeWidth="1.5" />
                <line x1="189" y1="238" x2="211" y2="238" strokeWidth="1.3" />
                <line x1="176" y1="254" x2="224" y2="254" strokeWidth="1.5" />
                <line x1="191" y1="269" x2="209" y2="269" strokeWidth="1.3" />
                <line x1="183" y1="285" x2="217" y2="285" strokeWidth="1.45" />
                <line x1="194" y1="304" x2="206" y2="304" strokeWidth="1.25" />
              </g>

              {/* Center illuminated abyssal diamond & pinpoint */}
              <g filter="url(#awmLightningGlow)">
                <path
                  d="M 200 189 L 211 200 L 200 211 L 189 200 Z"
                  fill="none"
                  stroke="#e879f9"
                  strokeWidth="1.3"
                />
                <circle cx="200" cy="200" r="2.2" fill="#ffffff" stroke="#a855f7" strokeWidth="1" />
              </g>
            </g>

            {/* Electric violet outer lightning arcs */}
            <g
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#awmLightningGlow)"
            >
              <path
                d="M 10 250 L 22 264 L 14 274 L 30 290 L 24 302 L 42 320"
                stroke="#a855f7"
                strokeWidth="1.7"
              />
              <path d="M 26 276 L 12 292 L 24 306" stroke="#f3e8ff" strokeWidth="1.1" />
              <path
                d="M 390 252 L 378 266 L 386 278 L 370 294 L 376 306 L 356 322"
                stroke="#a855f7"
                strokeWidth="1.7"
              />
              <path d="M 374 276 L 388 292 L 375 306" stroke="#f3e8ff" strokeWidth="1.1" />
              <path d="M 118 338 L 138 330 L 154 338 L 174 332" stroke="#c084fc" strokeWidth="1.3" />
              <path d="M 282 338 L 262 330 L 246 338 L 226 332" stroke="#c084fc" strokeWidth="1.3" />
            </g>

            {/* Outer Black Cosmic Vortex Ring & Jagged Tendrils */}
            <g fill="#050508">
              <path
                fillRule="evenodd"
                d="M 200 10 C 308 10 392 94 392 202 C 392 310 308 392 200 392 C 92 392 8 310 8 202 C 8 94 92 10 200 10 Z M 200 32 C 107 32 32 107 32 200 C 32 293 107 368 200 368 C 293 368 368 293 368 200 C 368 107 293 32 200 32 Z"
              />
              <path d="M 96 42 Q 160 4 240 12 Q 290 18 334 52 Q 275 34 210 32 Q 150 30 96 42 Z" />
              <path d="M 122 24 L 148 10 L 138 22 L 176 6 L 166 19 L 214 5 L 204 18 L 252 10 L 240 24 L 284 20 L 268 32 Z" />
              <path d="M 60 72 Q 108 26 178 24 Q 124 38 78 86 Z" />
              <path d="M 342 74 Q 294 26 226 24 Q 280 38 324 88 Z" />
              <path d="M 14 218 Q 2 148 34 86 L 26 118 L 46 82 L 36 126 L 26 168 L 42 152 L 32 204 Z" />
              <path d="M 20 264 L 6 208 L 22 224 L 10 174 L 28 192 L 32 248 L 48 280 L 24 272 Z" />
              <path d="M 48 308 Q 18 258 22 192 Q 30 248 64 294 Z" />
              <path d="M 386 218 Q 398 148 366 86 L 374 118 L 354 82 L 364 126 L 374 168 L 358 152 L 368 204 Z" />
              <path d="M 380 264 L 394 208 L 378 224 L 390 174 L 372 192 L 368 248 L 352 280 L 376 272 Z" />
              <path d="M 352 308 Q 382 258 378 192 Q 370 248 336 294 Z" />
              <path d="M 46 300 Q 98 342 200 356 Q 302 342 354 300 Q 320 374 200 392 Q 80 374 46 300 Z" />
              <path d="M 64 296 L 88 324 L 108 320 L 128 340 L 154 338 L 176 352 L 200 344 L 224 352 L 246 338 L 272 340 L 292 320 L 312 324 L 336 296 L 306 346 L 200 388 L 94 346 Z" />
            </g>

            {/* Silver-white wispy highlight streaks along the cosmic ring */}
            <g fill="none" strokeLinecap="round">
              <path d="M 118 32 Q 186 14 266 26" stroke="#f8fafc" strokeWidth="2.4" opacity="0.9" />
              <path d="M 142 22 Q 204 12 292 40" stroke="#c084fc" strokeWidth="1.5" opacity="0.78" />
              <path d="M 34 118 Q 18 176 28 246" stroke="#f8fafc" strokeWidth="2.2" opacity="0.88" />
              <path d="M 24 148 Q 18 206 44 274" stroke="#e9d5ff" strokeWidth="1.6" opacity="0.76" />
              <path d="M 366 118 Q 382 176 372 246" stroke="#f8fafc" strokeWidth="2.2" opacity="0.88" />
              <path d="M 376 148 Q 382 206 356 274" stroke="#e9d5ff" strokeWidth="1.6" opacity="0.76" />
              <path d="M 52 268 Q 66 304 94 328" stroke="#f8fafc" strokeWidth="2.1" opacity="0.86" />
              <path d="M 348 268 Q 334 304 306 328" stroke="#f8fafc" strokeWidth="2.1" opacity="0.86" />
            </g>

            {/* Fierce sharp white angular glowing eyes at the bottom */}
            <g filter="url(#awmEyeGlow)">
              <path
                d="M 68 308 Q 124 334 180 374 Q 134 380 98 358 Q 80 338 68 308 Z"
                fill="#ffffff"
              />
              <path
                d="M 332 308 Q 276 334 220 374 Q 266 380 302 358 Q 320 338 332 308 Z"
                fill="#ffffff"
              />
              <path d="M 88 332 L 106 348 L 96 356 Z" fill="#050507" opacity="0.28" />
              <path d="M 312 332 L 294 348 L 304 356 Z" fill="#050507" opacity="0.28" />
            </g>
          </svg>

          <div className="absolute -bottom-5 left-1/2 -translate-x-1/2 font-mono-hud text-[10px] tracking-[0.22em] uppercase text-purple-200/85 whitespace-nowrap">
            AWM Agujero Negro · Nv. 7
          </div>
        </div>
      </div>
    </div>
  );
};
