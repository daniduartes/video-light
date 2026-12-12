import type { LightSettings } from '../state/types';
import { hueSatToLinear, baseLinear } from './color';
import { applyCurve } from './curves';
import { fbm, hash01, lerp, lerpRgb, scaleRgb, type RGB } from './math';

function gainOf(settings: LightSettings): number {
  return applyCurve(Math.min(1, Math.max(0, settings.intensity / 100)), settings.curve);
}

/** Depth 0 holds a steady level. Depth 100 follows the animated level. */
function mixDepth(depth: number, animated: number): number {
  const mix = Math.min(1, Math.max(0, depth / 100));
  return lerp(1, animated, mix);
}

/** Linear RGB for the current instant, including master intensity. */
export function frameLinear(settings: LightSettings, timeSec: number): RGB {
  const base = baseLinear(settings);
  const gain = gainOf(settings);
  if (settings.effect === 'none') return scaleRgb(base, gain);

  const speed = Math.min(100, Math.max(0, settings.effectSpeed));
  const depth = Math.min(100, Math.max(0, settings.effectDepth));
  const rate = 0.35 + (speed / 100) * 6;

  switch (settings.effect) {
    case 'fire': {
      const n1 = fbm(timeSec * rate);
      const n2 = fbm(timeSec * rate * 1.7 + 8);
      const flick = mixDepth(depth, 0.55 + 0.45 * n1);
      const color = lerpRgb([1, 0.16, 0.01], [1, 0.62, 0.12], n2);
      return scaleRgb(color, flick * gain);
    }
    case 'candle': {
      const n = fbm(timeSec * (0.35 + speed / 140));
      const gust = fbm(timeSec * (1.4 + speed / 40) + 3);
      const flick = mixDepth(depth, 0.72 + 0.28 * n * (0.65 + 0.35 * gust));
      const color = lerpRgb([1, 0.28, 0.02], [1, 0.48, 0.08], n);
      return scaleRgb(color, flick * gain);
    }
    case 'lightning': {
      const period = Math.max(0.45, 2.8 - (speed / 100) * 2.3);
      const cycle = Math.floor(timeSec / period);
      const local = timeSec - cycle * period;
      const roll = hash01(cycle + 3);
      let level = (1 - depth / 100) * 0.04;
      if (local < 0.045) level = 1;
      else if (local < 0.08) level = 0.15;
      else if (roll > 0.45 && local > 0.1 && local < 0.16) level = 0.9;
      else if (roll > 0.72 && local > 0.2 && local < 0.24) level = 0.55;
      return scaleRgb([0.72, 0.84, 1], level * gain);
    }
    case 'police': {
      const hz = 0.6 + (speed / 100) * 4.5;
      const step = Math.floor(timeSec * hz * 2) % (depth > 66 ? 3 : 2);
      const color: RGB = step === 0 ? [1, 0.02, 0.015] : step === 1 ? [0.04, 0.12, 1] : [1, 1, 1];
      return scaleRgb(color, gain);
    }
    case 'tv': {
      const n = fbm(timeSec * (0.8 + speed / 35));
      const jump = hash01(Math.floor(timeSec * (3 + speed / 20)));
      const level = mixDepth(depth, 0.62 + 0.38 * n * (jump > 0.82 ? 0.45 : 1));
      const color = lerpRgb(base, [0.62, 0.74, 1], 0.45);
      return scaleRgb(color, level * gain);
    }
    case 'paparazzi': {
      const bucketHz = 3 + (speed / 100) * 14;
      const bucket = Math.floor(timeSec * bucketHz);
      const roll = hash01(bucket + 11);
      const local = timeSec * bucketHz - bucket;
      const flashing = roll > 0.42 && local < 0.08 + roll * 0.05;
      const floor = (1 - depth / 100) * 0.12;
      return scaleRgb([1, 0.94, 0.88], (flashing ? 1 : floor) * gain);
    }
    case 'strobe': {
      const hz = Math.min(24, Math.max(0.2, settings.effectHz));
      const duty = Math.min(0.95, Math.max(0.02, settings.effectDuty / 100));
      const on = (timeSec * hz) % 1 < duty;
      const floor = (1 - depth / 100) * 0.15;
      return scaleRgb(base, (on ? 1 : floor) * gain);
    }
    case 'faulty': {
      const bucket = Math.floor(timeSec * (2 + speed / 18));
      const roll = hash01(bucket + 5);
      const buzz = 0.86 + 0.14 * Math.sin(timeSec * (28 + speed));
      let level = buzz;
      if (roll > 0.9) level = 0.05;
      else if (roll > 0.78) level = 0.22 + 0.2 * roll;
      const mixed = lerp(1, level, depth / 100);
      return scaleRgb(base, mixed * gain);
    }
    case 'welding': {
      const bucketHz = 4 + (speed / 100) * 16;
      const bucket = Math.floor(timeSec * bucketHz);
      const roll = hash01(bucket + 19);
      const local = timeSec * bucketHz - bucket;
      const spark = roll > 0.35 && local < 0.12 + (1 - roll) * 0.15;
      const floor = (1 - depth / 100) * 0.05;
      const color: RGB = roll > 0.7 ? [0.75, 0.9, 1] : [1, 0.95, 0.85];
      return scaleRgb(color, (spark ? 0.7 + roll * 0.3 : floor) * gain);
    }
    case 'explosion': {
      const cycle = Math.max(0.7, 3.4 - (speed / 100) * 2.5);
      const local = (timeSec % cycle) / cycle;
      let color: RGB = [0, 0, 0];
      let level = 0;
      if (local < 0.035) {
        color = [1, 0.96, 0.9];
        level = 1;
      } else if (local < 0.22) {
        const k = (local - 0.035) / 0.185;
        color = lerpRgb([1, 0.55, 0.12], [0.45, 0.05, 0], k);
        level = (1 - k) * (0.35 + 0.65 * (depth / 100));
      }
      return scaleRgb(color, level * gain);
    }
    case 'club': {
      const hue = (timeSec * (25 + speed * 2.2)) % 360;
      const pulse = 0.55 + 0.45 * (0.5 + 0.5 * Math.sin(timeSec * (1.5 + speed / 30)));
      const sat = 70 + (depth / 100) * 30;
      return scaleRgb(hueSatToLinear(hue, sat), pulse * gain);
    }
    default:
      return scaleRgb(base, gain);
  }
}
