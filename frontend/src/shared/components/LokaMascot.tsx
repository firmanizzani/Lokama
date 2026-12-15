type LokaMood = 'idle' | 'happy' | 'thinking';

type Props = {
  size?: number;
  mood?: LokaMood;
  framed?: boolean;
  animated?: boolean;
  className?: string;
};

/**
 * Loka — Maskot Tunas-AI Lokama.
 * Konsisten berwarna putih-lavender di atas wadah ungu Lokama (#4938D4 -> #6352E8).
 */
export function LokaMascot({
  size = 38,
  mood = 'idle',
  framed = false,
  animated = true,
  className = '',
}: Props) {
  const classes = [
    'loka-mascot',
    animated ? 'loka-mascot--animated' : '',
    `loka-mascot--${mood}`,
    !framed ? className : '',
  ]
    .filter(Boolean)
    .join(' ');

  const iconSize = framed ? Math.round(size * 0.68) : size;

  const svg = (
    <svg
      className={classes}
      width={iconSize}
      height={iconSize}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
    >
      <g className="loka-mascot-body" transform={framed ? 'translate(-3, 2)' : undefined}>
        <g className="loka-mascot-leaf">
          <path d="M63 34 C66 14, 88 10, 96 22 C102 31, 91 48, 72 46 Z" fill="#D5CBFF" />
          <path
            d="M69 38 C76 30, 84 25, 90 23"
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinecap="round"
            opacity="0.6"
          />
        </g>
        <path d="M55 36 C49 23, 35 22, 31 31 C28 38, 38 47, 52 44 Z" fill="#B7A7FA" />
        <path
          d="M60 32 C85 32, 96 50, 95 72 C94 92, 79 102, 60 102 C41 102, 26 92, 25 72 C24 50, 35 32, 60 32 Z"
          fill="#FFFFFF"
        />
        <rect x="34" y="51" width="52" height="33" rx="16.5" fill="#181242" />
        <rect
          x="35.5"
          y="52.5"
          width="49"
          height="30"
          rx="15"
          stroke="#C4B5FD"
          strokeWidth="1.2"
          opacity="0.55"
        />

        {/* Idle eyes (blinks softly) */}
        <g className="loka-eyes-idle">
          <rect x="46" y="61" width="8" height="13" rx="4" fill="#A5F3FC" />
          <rect x="66" y="61" width="8" height="13" rx="4" fill="#A5F3FC" />
          <circle cx="48.5" cy="64" r="1.8" fill="#FFFFFF" />
          <circle cx="68.5" cy="64" r="1.8" fill="#FFFFFF" />
        </g>

        {/* Happy eyes (on hover or happy mood) */}
        <g className="loka-eyes-happy">
          <path
            d="M44 69 Q50 61 56 69"
            stroke="#A5F3FC"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M64 69 Q70 61 76 69"
            stroke="#A5F3FC"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="42" cy="73" r="2.2" fill="#F472B6" opacity="0.65" />
          <circle cx="78" cy="73" r="2.2" fill="#F472B6" opacity="0.65" />
        </g>

        {/* Thinking eyes (when AI is processing) */}
        <g className="loka-eyes-thinking">
          <circle className="loka-dot-1" cx="48" cy="67.5" r="3.6" fill="#A5F3FC" />
          <circle className="loka-dot-2" cx="60" cy="67.5" r="3.6" fill="#C4B5FD" />
          <circle className="loka-dot-3" cx="72" cy="67.5" r="3.6" fill="#A5F3FC" />
        </g>

        <path
          className="loka-mascot-sparkle"
          d="M101 11 L103 16 L108 18 L103 20 L101 25 L99 20 L94 18 L99 16 Z"
          fill="#FDE68A"
        />
      </g>
    </svg>
  );

  if (!framed) return svg;

  return (
    <span
      className={['loka-mascot-frame', className].filter(Boolean).join(' ')}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {svg}
    </span>
  );
}
