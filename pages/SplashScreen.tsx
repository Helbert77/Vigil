import React, { useEffect, useMemo, useRef, useState } from 'react';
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
} from '@/components/auth/vigilLogo';
import '@/components/auth/auth.css';

/**
 * Splash do Vigil: logo 100% vetorial (nítido em qualquer resolução) com entrada
 * coreografada de ~5s, alinhada ao timeout do App.tsx:
 *   anel escaneado → wordmark desenhado → pálpebra abre → losangos acendem
 *   (onda parte da "pupila") → brilho metálico → tagline → barra de carregamento.
 */

const staticLetters = (fill: string) => (
  <>
    <g fill="none" stroke={fill} strokeWidth={LETTER_STROKE} strokeLinejoin="bevel">
      <g clipPath="url(#vg-sp-vclip)"><path d={LETTER_PATHS.V} /></g>
      <path d={LETTER_PATHS.I1} />
      <path d={LETTER_PATHS.G} />
      <path d={LETTER_PATHS.I2} />
      <path d={LETTER_PATHS.L} />
    </g>
    <g fill={fill}>
      <path d={ARC1} />
      <path d={ARC2} />
      <path d={diamondPath(...D1)} />
      <path d={diamondPath(...D2)} />
      <path d={diamondPath(...D3)} />
    </g>
  </>
);

const staticAll = (color: string) => (
  <>
    <circle cx={RING.cx} cy={RING.cy} r={RING.r} fill="none" stroke={color} strokeWidth={RING.strokeWidth} />
    {staticLetters(color)}
  </>
);

const letters: Array<{ key: keyof typeof LETTER_PATHS; d: string; t: string }> = [
  { key: 'V', d: '1.25s', t: '.95s' },
  { key: 'I1', d: '1.45s', t: '.8s' },
  { key: 'G', d: '1.62s', t: '1.2s' },
  { key: 'I2', d: '1.85s', t: '.8s' },
  { key: 'L', d: '2s', t: '1s' },
];

const diamonds: Array<{ pos: readonly [number, number, number]; d: string }> = [
  { pos: D3, d: '3.05s' },
  { pos: D1, d: '3.3s' },
  { pos: D2, d: '3.42s' },
];

const cssVars = (vars: Record<string, string>) => vars as React.CSSProperties;

const SplashScreen: React.FC = () => {
  const [exiting, setExiting] = useState(false);
  const parallaxRef = useRef<HTMLDivElement>(null);
  const auraRef = useRef<HTMLDivElement>(null);

  // Saída suave pouco antes do App desmontar a splash (5s).
  useEffect(() => {
    const id = window.setTimeout(() => setExiting(true), 4400);
    return () => window.clearTimeout(id);
  }, []);

  // Parallax sutil com o ponteiro (desativado com prefers-reduced-motion).
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const loop = () => {
      x += (tx - x) * 0.06;
      y += (ty - y) * 0.06;
      if (parallaxRef.current) {
        parallaxRef.current.style.transform = `translate3d(${x * 10}px, ${y * 8}px, 0) rotateX(${-y * 3}deg) rotateY(${x * 4}deg)`;
      }
      if (auraRef.current) {
        auraRef.current.style.translate = `${-x * 22}px ${-y * 16}px`;
      }
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener('pointermove', onMove);
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  const dust = useMemo(
    () =>
      Array.from({ length: 30 }, () => ({
        left: `${Math.random() * 100}%`,
        top: `${20 + Math.random() * 75}%`,
        size: Math.random() * 1.8 + 0.7,
        o: (Math.random() * 0.35 + 0.12).toFixed(2),
        t: `${(Math.random() * 16 + 14).toFixed(1)}s`,
        dl: `-${(Math.random() * 20).toFixed(1)}s`,
        dx: `${(Math.random() * 80 - 40).toFixed(0)}px`,
      })),
    [],
  );

  return (
    <div className={`vg-splash ${exiting ? 'vg-exit' : ''}`} role="status" aria-label="Vigil">
      <div className="vg-sp-bg" />
      <div className="vg-sp-grid" />
      <div className="vg-sp-aura" ref={auraRef} />
      <div className="vg-sp-dust" aria-hidden="true">
        {dust.map((p, i) => (
          <i
            key={i}
            style={{ left: p.left, top: p.top, width: p.size, height: p.size, ...cssVars({ '--o': p.o, '--t': p.t, '--dl': p.dl, '--dx': p.dx }) }}
          />
        ))}
      </div>

      <div className="vg-sp-col">
        <div className="vg-sp-parallax" ref={parallaxRef}>
          <svg className="vg-sp-logo" viewBox={LOGO_VIEWBOX} aria-hidden="true">
            <defs>
              <linearGradient id="vg-sp-steel" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1024" y2="1024">
                <stop offset="0" stopColor="#6f757c" />
                <stop offset=".2" stopColor="#d9dde1" />
                <stop offset=".4" stopColor="#8b9097" />
                <stop offset=".58" stopColor="#cfd3d7" />
                <stop offset=".78" stopColor="#7b8188" />
                <stop offset="1" stopColor="#bdc1c6" />
              </linearGradient>
              <linearGradient id="vg-sp-flare-h">
                <stop offset="0" stopColor="#cfefff" stopOpacity="0" />
                <stop offset=".5" stopColor="#fff" />
                <stop offset="1" stopColor="#cfefff" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="vg-sp-flare-v" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#cfefff" stopOpacity="0" />
                <stop offset=".5" stopColor="#fff" />
                <stop offset="1" stopColor="#cfefff" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="vg-sp-shine" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stopColor="#fff" stopOpacity="0" />
                <stop offset=".5" stopColor="#fff" stopOpacity=".95" />
                <stop offset="1" stopColor="#fff" stopOpacity="0" />
              </linearGradient>
              <filter id="vg-sp-blur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16" /></filter>
              <filter id="vg-sp-glow" x="-300%" y="-300%" width="700%" height="700%"><feGaussianBlur stdDeviation="6" /></filter>
              <clipPath id="vg-sp-vclip"><rect x="100" y="452" width="320" height="182" /></clipPath>
              <mask id="vg-sp-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024">{staticAll('#fff')}</mask>
            </defs>

            {/* halo */}
            <g className="vg-sp-halo" filter="url(#vg-sp-blur)">{staticAll('#9fdcf0')}</g>

            {/* anel (com bisel) + ponto de varredura */}
            <g transform="rotate(-90 512 512)" fill="none">
              <circle className="vg-sp-draw vg-sp-ring" pathLength={100} cx="512" cy="512" r="486" stroke="url(#vg-sp-steel)" strokeWidth="24" />
              <circle className="vg-sp-draw vg-sp-ring" pathLength={100} cx="512" cy="512" r="499.5" stroke="rgba(255,255,255,.38)" strokeWidth="1.6" />
              <circle className="vg-sp-draw vg-sp-ring" pathLength={100} cx="512" cy="512" r="473.5" stroke="rgba(0,0,0,.55)" strokeWidth="2" />
            </g>
            <g className="vg-sp-scan">
              <circle cx="512" cy="26" r="16" fill="#bfefff" filter="url(#vg-sp-glow)" />
              <circle cx="512" cy="26" r="5" fill="#fff" />
            </g>

            {/* wordmark */}
            <g fill="none" stroke="url(#vg-sp-steel)" strokeWidth={LETTER_STROKE} strokeLinejoin="bevel">
              {letters.map(({ key, d, t }) => {
                const path = (
                  <path className="vg-sp-draw vg-sp-gl" pathLength={100} style={cssVars({ '--d': d, '--t': t })} d={LETTER_PATHS[key]} />
                );
                return key === 'V' ? (
                  <g key={key} clipPath="url(#vg-sp-vclip)">{path}</g>
                ) : (
                  <React.Fragment key={key}>{path}</React.Fragment>
                );
              })}
            </g>

            {/* pálpebra */}
            <g fill="url(#vg-sp-steel)">
              <path className="vg-sp-arc" style={cssVars({ '--d': '2.7s' })} d={ARC1} />
              <path className="vg-sp-arc" style={cssVars({ '--d': '2.85s' })} d={ARC2} />
            </g>

            {/* onda a partir da pupila */}
            <circle
              className="vg-sp-ripple"
              style={cssVars({ '--d': '3.05s' })}
              cx={D3[0]}
              cy={D3[1]}
              r="100"
              fill="none"
              stroke="#cfefff"
              strokeWidth="1.6"
              vectorEffect="non-scaling-stroke"
            />

            {/* losangos (nós da rede) + flares */}
            <g fill="#f2fbff">
              {diamonds.map(({ pos, d }) => (
                <path key={d} className="vg-sp-dia" style={cssVars({ '--d': d })} d={diamondPath(...pos)} />
              ))}
            </g>
            {diamonds.map(({ pos, d }) => (
              <g key={`f-${d}`} className="vg-sp-flare" style={cssVars({ '--d': d })}>
                <rect x={pos[0] - 80} y={pos[1] - 1} width="160" height="2" fill="url(#vg-sp-flare-h)" />
                <rect x={pos[0] - 1} y={pos[1] - 80} width="2" height="160" fill="url(#vg-sp-flare-v)" />
              </g>
            ))}

            {/* brilho especular, recortado pelo próprio logo */}
            <g mask="url(#vg-sp-mask)" style={{ mixBlendMode: 'screen' }}>
              <rect className="vg-sp-sweep" x="-120" y="-100" width="420" height="1250" fill="url(#vg-sp-shine)" transform="skewX(-18)" opacity=".85" />
            </g>
          </svg>
        </div>

        <div className="vg-sp-tag">
          <s />
          <b>The Conspiracy Network</b>
          <s />
        </div>
      </div>

      <div className="vg-sp-progress" aria-hidden="true"><i /></div>
      <div className="vg-sp-vignette" />
      <div className="vg-sp-grain" aria-hidden="true" />
    </div>
  );
};

export default SplashScreen;
