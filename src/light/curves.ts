export type CurveId = 'linear' | 'log' | 'exp' | 's';

export const CURVES: CurveId[] = ['linear', 'log', 'exp', 's'];

/** Map a commanded 0–1 level through a fixture dimming curve. */
export function applyCurve(amount: number, curve: CurveId): number {
  const x = Math.min(1, Math.max(0, amount));
  switch (curve) {
    case 'linear':
      return x;
    case 'exp':
      // More resolution in the shadows.
      return x * x;
    case 'log':
      // More resolution near full output.
      return Math.sqrt(x);
    case 's':
      return x * x * (3 - 2 * x);
    default:
      return x;
  }
}
