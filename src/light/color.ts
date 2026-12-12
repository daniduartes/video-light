import type { LightSettings } from '../state/types';
import { applyCurve } from './curves';
import { getGel } from './gels';
import {
  clamp,
  clamp01,
  type RGB,
  rgbToHex,
  scaleRgb,
  srgbToLinearChannel,
} from './math';

/** Panel-native white, treated as 6500 K — the brightest output of an sRGB display. */
export const PANEL_WHITE_K = 6500;

export interface Xy {
  x: number;
  y: number;
}

/**
 * Planckian locus approximation (Hernández-Andrés, Lee & Romero, 1999),
 * valid roughly from 1667 K to 25000 K.
 */
export function planckianXy(kelvin: number): Xy {
  const temperature = clamp(kelvin, 1667, 25000);
  const t = temperature;
  const t2 = t * t;
  const t3 = t2 * t;
  const x =
    t <= 4000
      ? -0.2661239e9 / t3 - 0.2343589e6 / t2 + 0.8776956e3 / t + 0.17991
      : -3.0258469e9 / t3 + 2.1070379e6 / t2 + 0.2226347e3 / t + 0.24039;
  let y: number;
  if (t <= 2222) {
    y = -1.1063814 * x ** 3 - 1.3481102 * x ** 2 + 2.18555832 * x - 0.20219683;
  } else if (t <= 4000) {
    y = -0.9549476 * x ** 3 - 1.37418593 * x ** 2 + 2.09137015 * x - 0.16748867;
  } else {
    y = 3.081758 * x ** 3 - 5.8733867 * x ** 2 + 3.75112997 * x - 0.37001483;
  }
  return { x, y };
}

/** Shift chromaticity along CIE 1960 v. Positive gm is green, negative is magenta. */
export function shiftGm(xy: Xy, gm: number): Xy {
  if (gm === 0) return xy;
  const { x, y } = xy;
  const denominator = -2 * x + 12 * y + 3;
  const u = (4 * x) / denominator;
  const v = (6 * y) / denominator + (gm / 100) * 0.018;
  const inverse = 2 * u - 8 * v + 4;
  return { x: (3 * u) / inverse, y: (2 * v) / inverse };
}

/** CIE xy (Y=1) to linear sRGB, unnormalized. May contain negatives outside the gamut. */
export function xyToRawLinear(x: number, y: number): RGB {
  const yy = Math.max(y, 1e-4);
  const X = x / yy;
  const Y = 1;
  const Z = (1 - x - y) / yy;
  return [
    3.2404542 * X - 1.5371385 * Y - 0.4985314 * Z,
    -0.969266 * X + 1.8760108 * Y + 0.041556 * Z,
    0.0556434 * X - 0.2040259 * Y + 1.0572252 * Z,
  ];
}

/** Pull out-of-gamut colors toward white, then scale so the peak channel is 1. */
export function fitDisplayLinear(r: number, g: number, b: number): RGB {
  let red = r;
  let green = g;
  let blue = b;
  let mix = 0;
  for (const channel of [red, green, blue]) {
    if (channel < 0) mix = Math.max(mix, -channel / (1 - channel));
  }
  if (mix > 0) {
    red = red + (1 - red) * mix;
    green = green + (1 - green) * mix;
    blue = blue + (1 - blue) * mix;
  }
  const peak = Math.max(red, green, blue, 1e-6);
  return [clamp01(red / peak), clamp01(green / peak), clamp01(blue / peak)];
}

let panelWhite: RGB | null = null;

function panelWhiteRaw(): RGB {
  if (!panelWhite) {
    const { x, y } = planckianXy(PANEL_WHITE_K);
    panelWhite = xyToRawLinear(x, y);
  }
  return panelWhite;
}

/**
 * Kelvin and green/magenta as a display color.
 * 6500 K with gm 0 is exact panel white, so daylight-white uses every subpixel.
 */
export function kelvinGmToLinear(kelvin: number, gm: number): RGB {
  const shifted = shiftGm(planckianXy(kelvin), gm);
  const raw = xyToRawLinear(shifted.x, shifted.y);
  const white = panelWhiteRaw();
  return fitDisplayLinear(
    raw[0] / (white[0] || 1),
    raw[1] / (white[1] || 1),
    raw[2] / (white[2] || 1),
  );
}

export function hueSatToLinear(hue: number, saturation: number): RGB {
  const sat = clamp01(saturation / 100);
  if (sat <= 0.0001) return [1, 1, 1];
  const h = ((hue % 360) + 360) % 360;
  const sector = h / 60;
  const index = Math.floor(sector);
  const local = sector - index;
  const up = local;
  const down = 1 - local;
  let r = 0;
  let g = 0;
  let b = 0;
  switch (index) {
    case 0:
      r = 1;
      g = up;
      b = 0;
      break;
    case 1:
      r = down;
      g = 1;
      b = 0;
      break;
    case 2:
      r = 0;
      g = 1;
      b = up;
      break;
    case 3:
      r = 0;
      g = down;
      b = 1;
      break;
    case 4:
      r = up;
      g = 0;
      b = 1;
      break;
    default:
      r = 1;
      g = 0;
      b = down;
      break;
  }
  const linear: RGB = [srgbToLinearChannel(r), srgbToLinearChannel(g), srgbToLinearChannel(b)];
  return [
    1 - (1 - linear[0]) * sat,
    1 - (1 - linear[1]) * sat,
    1 - (1 - linear[2]) * sat,
  ];
}

export interface EffectiveWhite {
  kelvin: number;
  gm: number;
}

/** Kelvin and tint after the correction gel. Null when the active mode is not a white point. */
export function effectiveWhite(settings: LightSettings): EffectiveWhite | null {
  if (settings.mode !== 'cct' && settings.mode !== 'source') return null;
  const gel = getGel(settings.gel);
  const amount = settings.gel === 'none' ? 0 : clamp01(settings.gelAmount / 100);
  const base = clamp(settings.cct, 1800, 10000);
  const mired = 1e6 / base + gel.mired * amount;
  const kelvin = clamp(1e6 / mired, 1800, 10000);
  const gm = clamp(settings.gm + gel.gm * amount, -150, 150);
  return { kelvin, gm };
}

/** Full-scale linear color for the current mode, before master intensity. */
export function baseLinear(settings: LightSettings): RGB {
  switch (settings.mode) {
    case 'cct':
    case 'source': {
      const white = effectiveWhite(settings);
      if (!white) return [1, 1, 1];
      return kelvinGmToLinear(white.kelvin, white.gm);
    }
    case 'hsi':
      return hueSatToLinear(settings.hue, settings.sat);
    case 'xy': {
      const raw = xyToRawLinear(settings.x, settings.y);
      return fitDisplayLinear(raw[0], raw[1], raw[2]);
    }
    case 'rgb':
      return [
        srgbToLinearChannel(settings.rgb[0] / 100),
        srgbToLinearChannel(settings.rgb[1] / 100),
        srgbToLinearChannel(settings.rgb[2] / 100),
      ];
    default:
      return [1, 1, 1];
  }
}

export function outputLinear(settings: LightSettings): RGB {
  const gain = applyCurve(clamp01(settings.intensity / 100), settings.curve);
  return scaleRgb(baseLinear(settings), gain);
}

export function commandHex(settings: LightSettings): string {
  return rgbToHex(outputLinear(settings));
}
