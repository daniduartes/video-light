export interface Gel {
  id: string;
  /** Approximate mired shift. Positive warms (CTO), negative cools (CTB). */
  mired: number;
  /** Green/magenta offset on the −100…100 fixture scale. */
  gm: number;
  group: 'none' | 'cto' | 'ctb' | 'plus' | 'minus';
}

/**
 * Correction gels as mired and tint offsets.
 * Names are the generic set terms (CTO, CTB, plus/minus green), not a
 * commercial swatchbook.
 */
export const GELS: Gel[] = [
  { id: 'none', mired: 0, gm: 0, group: 'none' },
  { id: 'cto', mired: 159, gm: 0, group: 'cto' },
  { id: 'cto12', mired: 109, gm: 0, group: 'cto' },
  { id: 'cto14', mired: 64, gm: 0, group: 'cto' },
  { id: 'cto18', mired: 26, gm: 0, group: 'cto' },
  { id: 'ctb', mired: -137, gm: 0, group: 'ctb' },
  { id: 'ctb12', mired: -68, gm: 0, group: 'ctb' },
  { id: 'ctb14', mired: -32, gm: 0, group: 'ctb' },
  { id: 'ctb18', mired: -12, gm: 0, group: 'ctb' },
  { id: 'plus', mired: 0, gm: 80, group: 'plus' },
  { id: 'plus12', mired: 0, gm: 45, group: 'plus' },
  { id: 'plus14', mired: 0, gm: 24, group: 'plus' },
  { id: 'plus18', mired: 0, gm: 12, group: 'plus' },
  { id: 'minus', mired: 0, gm: -80, group: 'minus' },
  { id: 'minus12', mired: 0, gm: -45, group: 'minus' },
  { id: 'minus14', mired: 0, gm: -24, group: 'minus' },
  { id: 'minus18', mired: 0, gm: -12, group: 'minus' },
];

const BY_ID = new Map(GELS.map((gel) => [gel.id, gel]));

export function getGel(id: string): Gel {
  return BY_ID.get(id) ?? GELS[0];
}
