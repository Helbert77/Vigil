/**
 * Geometria vetorial do logo Vigil (viewBox 1024x1024, mesma proporção do logo.png).
 * Compartilhada entre a SplashScreen (animada) e o VigilMark (estático).
 */
export const LOGO_VIEWBOX = '0 0 1024 1024';

export const RING = { cx: 512, cy: 512, r: 486, strokeWidth: 24 } as const;

/** Letras do wordmark (traços, desenhados com stroke). */
export const LETTER_PATHS = {
  V: 'M160 426 L256 640 L352 426',
  I1: 'M392 452 V634',
  G: 'M573 476 A75 83 0 1 0 600 540 L566 540',
  I2: 'M677 452 V634',
  L: 'M752 452 V621 H866',
} as const;

export const LETTER_STROKE = 28;

export const diamondPath = (cx: number, cy: number, r: number): string =>
  `M${cx} ${cy - r} L${cx + r} ${cy} L${cx} ${cy + r} L${cx - r} ${cy}Z`;

/** Losangos: [cx, cy, raio]. D3 é a "pupila" dentro do G. */
export const D1 = [392, 404, 25] as const;
export const D2 = [677, 404, 25] as const;
export const D3 = [541, 538, 33] as const;

/** Arcos (pálpebra / sinal) sobre o G. */
export const ARC1 = 'M430 478 Q530 366 630 478 Q530 392 430 478Z';
export const ARC2 = 'M464 472 Q530 410 596 472 Q530 424 464 472Z';
