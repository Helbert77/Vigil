import React, { useId } from 'react';
import {
  ARC1,
  ARC2,
  D1,
  D2,
  D3,
  LETTER_PATHS,
  LETTER_STROKE,
  LOGO_VIEWBOX,
  RING,
  diamondPath,
} from './vigilLogo';
import './auth.css';

interface VigilMarkProps {
  className?: string;
  /** Desenha o anel ao montar (usado nas telas de auth). */
  animated?: boolean;
}

/**
 * Logo Vigil em vetor, nítido em qualquer tamanho. As cores vêm de variáveis CSS
 * (--m1..--m6), então acompanha o tema claro/escuro do app.
 */
export const VigilMark: React.FC<VigilMarkProps> = ({ className = '', animated = true }) => {
  const uid = useId().replace(/:/g, '');
  const steel = `vg-steel-${uid}`;
  const vclip = `vg-vclip-${uid}`;
  const stroke = `url(#${steel})`;

  return (
    <svg
      className={`vg-mark ${animated ? 'vg-mark-animated' : ''} ${className}`}
      viewBox={LOGO_VIEWBOX}
      role="img"
      aria-label="Vigil"
    >
      <defs>
        <linearGradient id={steel} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1024" y2="1024">
          <stop offset="0" style={{ stopColor: 'var(--m1)' }} />
          <stop offset=".2" style={{ stopColor: 'var(--m2)' }} />
          <stop offset=".4" style={{ stopColor: 'var(--m3)' }} />
          <stop offset=".58" style={{ stopColor: 'var(--m4)' }} />
          <stop offset=".78" style={{ stopColor: 'var(--m5)' }} />
          <stop offset="1" style={{ stopColor: 'var(--m6)' }} />
        </linearGradient>
        <clipPath id={vclip}>
          <rect x="100" y="452" width="320" height="182" />
        </clipPath>
      </defs>

      <circle
        className="vg-mark-ring"
        pathLength={100}
        cx={RING.cx}
        cy={RING.cy}
        r={RING.r}
        fill="none"
        stroke={stroke}
        strokeWidth={RING.strokeWidth + 2}
        transform="rotate(-90 512 512)"
      />

      <g fill="none" stroke={stroke} strokeWidth={LETTER_STROKE + 2} strokeLinejoin="bevel">
        <g clipPath={`url(#${vclip})`}>
          <path d={LETTER_PATHS.V} />
        </g>
        <path d={LETTER_PATHS.I1} />
        <path d={LETTER_PATHS.G} />
        <path d={LETTER_PATHS.I2} />
        <path d={LETTER_PATHS.L} />
      </g>

      <g fill={stroke}>
        <path d={ARC1} />
        <path d={ARC2} />
      </g>

      <g className="vg-mark-dia">
        <path d={diamondPath(...D1)} />
        <path d={diamondPath(...D2)} />
        <path d={diamondPath(...D3)} />
      </g>
    </svg>
  );
};
