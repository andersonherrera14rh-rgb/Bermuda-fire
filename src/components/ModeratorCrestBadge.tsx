interface ModeratorCrestBadgeProps {
  className?: string;
  title?: string;
}

export function ModeratorCrestBadge({
  className = 'w-5 h-5',
  title = 'Insignia M',
}: ModeratorCrestBadgeProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id="crestRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fef9c3" />
          <stop offset="50%" stopColor="#e5c874" />
          <stop offset="100%" stopColor="#a17b22" />
        </linearGradient>
        <radialGradient id="crestBgGrad" cx="45%" cy="40%" r="62%">
          <stop offset="0%" stopColor="#262b34" />
          <stop offset="70%" stopColor="#12161d" />
          <stop offset="100%" stopColor="#090b10" />
        </radialGradient>
        <linearGradient id="crestMFront" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="45%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
        <linearGradient id="crestMBack" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde047" stopOpacity="0.88" />
          <stop offset="100%" stopColor="#ca8a04" stopOpacity="0.88" />
        </linearGradient>
      </defs>

      {/* Outer Dark Halo */}
      <circle cx="50" cy="50" r="49" fill="#06080c" opacity="0.72" />

      {/* Outer Hexagonal Rim */}
      <polygon
        points="50,6 89,28 89,72 50,94 11,72 11,28"
        fill="url(#crestBgGrad)"
        stroke="url(#crestRimGrad)"
        strokeWidth="6.5"
        strokeLinejoin="round"
      />

      {/* Inner Hairline Bevel */}
      <polygon
        points="50,13 83,31.5 83,68.5 50,87 17,68.5 17,31.5"
        fill="none"
        stroke="#fef3c7"
        strokeOpacity="0.28"
        strokeWidth="1.4"
      />

      {/* Back Echo Layer (matching reference double-stroke slant) */}
      <g transform="translate(-4, -3) skewX(-11)">
        <path
          d="M32 72 L39 30 L50 30 L57 48 L68 30 L79 30 L72 72 L63 72 L67.5 46 L57 62 L51 62 L45.5 46 L41 72 Z"
          fill="url(#crestMBack)"
        />
      </g>

      {/* Primary Bold Slanted Golden M */}
      <g transform="translate(2, 2) skewX(-11)">
        <path
          d="M32 72 L39 30 L50 30 L57 48 L68 30 L79 30 L72 72 L63 72 L67.5 46 L57 62 L51 62 L45.5 46 L41 72 Z"
          fill="url(#crestMFront)"
          stroke="#fef9c3"
          strokeOpacity="0.45"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
