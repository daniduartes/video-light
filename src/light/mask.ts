import type { Modifier } from '../state/types';
import { clamp01, smoothstep } from './math';

function sdRoundBox(px: number, py: number, halfX: number, halfY: number, radius: number): number {
  const qx = Math.abs(px) - halfX + radius;
  const qy = Math.abs(py) - halfY + radius;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - radius;
}

function shapeCoverage(x: number, y: number, width: number, height: number, modifier: Modifier): number {
  const aspect = width / Math.max(1, height);
  const cx = (x / width - 0.5) * aspect;
  const cy = y / height - 0.5;
  const nx = x / width;
  const ny = y / height;
  const beam = clamp01(modifier.beam / 100);
  const falloff = clamp01(modifier.falloff / 100);
  const spill = clamp01(modifier.spill / 100);

  switch (modifier.id) {
    case 'open':
    case 'flags':
      return 1;
    case 'softbox': {
      const scale = 0.28 + 0.72 * beam;
      const hx = (aspect / 2) * scale;
      const hy = 0.5 * scale;
      const radius = 0.01 + falloff * 0.08;
      const dist = sdRoundBox(cx, cy, Math.max(0.02, hx - radius), Math.max(0.02, hy - radius), radius);
      const band = 0.004 + falloff * 0.14;
      return 1 - smoothstep(0, band, dist);
    }
    case 'lantern': {
      const r = Math.hypot(cx * 0.92, cy * 0.92);
      const edge = smoothstep(0.18 + beam * 0.25, 0.62 + beam * 0.2, r);
      return 1 - edge * (0.15 + (1 - falloff) * 0.75);
    }
    case 'dome': {
      const r = Math.hypot(cx, cy) * (1.35 - beam * 0.7);
      return Math.pow(Math.max(0, 1 - smoothstep(0.05, 0.72 + falloff * 0.2, r)), 1.05);
    }
    case 'fresnel': {
      const radius = 0.08 + beam * 0.62;
      const r = Math.hypot(cx / radius, cy / radius);
      const softness = 0.55 + falloff * 2.4;
      const hot = Math.exp(-r * r * softness);
      return spill + (1 - spill) * hot;
    }
    case 'snoot': {
      const radius = 0.05 + beam * 0.42;
      const r = Math.hypot(cx, cy);
      const band = 0.004 + falloff * 0.08;
      const disk = 1 - smoothstep(radius, radius + band, r);
      return spill + (1 - spill) * disk;
    }
    case 'beauty': {
      const r = Math.hypot(cx, cy);
      const block = 0.04 + clamp01(modifier.blocker / 100) * 0.34;
      const center = smoothstep(block * 0.15, block, r);
      const outer = 1 - smoothstep(0.22 + beam * 0.28, 0.48 + beam * 0.25 + falloff * 0.1, r);
      return spill + (1 - spill) * center * outer;
    }
    case 'grid': {
      const reach = 0.12 + beam * 0.85;
      const tight = 1 - smoothstep(reach * 0.35, reach, Math.hypot(cx, cy));
      const cells = Math.max(2, Math.round(modifier.gridCells));
      const cell = Math.min(width, height) / cells;
      const lx = (x % cell) / cell - 0.5;
      const ly = (y % cell) / cell - 0.5;
      const wall = Math.max(Math.abs(lx), Math.abs(ly));
      const aperture = 0.5 - falloff * 0.12;
      const hole = 1 - smoothstep(aperture - 0.08, aperture, wall);
      const texture = clamp01(modifier.gridTexture / 100);
      return tight * (1 - texture + texture * hole);
    }
    case 'barndoors': {
      const [top, right, bottom, left] = modifier.doors;
      const band = 0.004 + falloff * 0.07;
      const topOpen = smoothstep(top / 100, top / 100 + band, ny);
      const bottomOpen = 1 - smoothstep(1 - bottom / 100 - band, 1 - bottom / 100, ny);
      const leftOpen = smoothstep(left / 100, left / 100 + band, nx);
      const rightOpen = 1 - smoothstep(1 - right / 100 - band, 1 - right / 100, nx);
      return topOpen * bottomOpen * leftOpen * rightOpen;
    }
    default:
      return 1;
  }
}

function flagCoverage(nx: number, ny: number, modifier: Modifier): number {
  let coverage = 1;
  const band = 0.012;
  for (const flag of modifier.flags) {
    if (!flag.on) continue;
    const x0 = flag.x / 100;
    const y0 = flag.y / 100;
    const x1 = x0 + flag.w / 100;
    const y1 = y0 + flag.h / 100;
    const inside =
      smoothstep(x0, x0 + band, nx) *
      (1 - smoothstep(x1 - band, x1, nx)) *
      smoothstep(y0, y0 + band, ny) *
      (1 - smoothstep(y1 - band, y1, ny));
    coverage *= 1 - inside;
  }
  return coverage;
}

function boxBlurAlpha(data: Uint8ClampedArray, width: number, height: number, radius: number): void {
  if (radius < 1) return;
  const src = new Float32Array(width * height);
  const tmp = new Float32Array(width * height);
  for (let i = 0; i < src.length; i++) src[i] = data[i * 4 + 3];
  const r = radius | 0;
  const span = r * 2 + 1;

  for (let y = 0; y < height; y++) {
    let sum = 0;
    const row = y * width;
    for (let x = -r; x <= r; x++) sum += src[row + Math.min(width - 1, Math.max(0, x))];
    for (let x = 0; x < width; x++) {
      tmp[row + x] = sum / span;
      const x0 = x - r;
      const x1 = x + r + 1;
      sum -= src[row + Math.min(width - 1, Math.max(0, x0))];
      sum += src[row + Math.min(width - 1, Math.max(0, x1))];
    }
  }

  for (let x = 0; x < width; x++) {
    let sum = 0;
    for (let y = -r; y <= r; y++) sum += tmp[Math.min(height - 1, Math.max(0, y)) * width + x];
    for (let y = 0; y < height; y++) {
      src[y * width + x] = sum / span;
      const y0 = y - r;
      const y1 = y + r + 1;
      sum -= tmp[Math.min(height - 1, Math.max(0, y0)) * width + x];
      sum += tmp[Math.min(height - 1, Math.max(0, y1)) * width + x];
    }
  }

  for (let i = 0; i < src.length; i++) {
    const alpha = Math.round(Math.min(255, Math.max(0, src[i])));
    data[i * 4 + 3] = alpha;
  }
}

/** White RGB with alpha as the light transmission of the shaper. */
export function buildMask(cssWidth: number, cssHeight: number, modifier: Modifier): HTMLCanvasElement {
  const maxSide = 1000;
  const scale = Math.min(1, maxSide / Math.max(cssWidth, cssHeight));
  const width = Math.max(2, Math.round(cssWidth * scale));
  const height = Math.max(2, Math.round(cssHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return canvas;

  const image = context.createImageData(width, height);
  const buffer = image.data;
  const diffusion = clamp01(modifier.diffusion / 100);
  const silk = clamp01(modifier.silk / 100);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = (x + 0.5) * (cssWidth / width);
      const sy = (y + 0.5) * (cssHeight / height);
      let coverage = shapeCoverage(sx, sy, cssWidth, cssHeight, modifier);
      coverage *= flagCoverage(sx / cssWidth, sy / cssHeight, modifier);
      coverage = coverage + (1 - coverage) * diffusion * 0.5;
      coverage *= 1 - silk * 0.48;
      const alpha = Math.round(clamp01(coverage) * 255);
      const index = (y * width + x) * 4;
      buffer[index] = 255;
      buffer[index + 1] = 255;
      buffer[index + 2] = 255;
      buffer[index + 3] = alpha;
    }
  }

  const blur = Math.round(diffusion * 22);
  if (blur > 0) boxBlurAlpha(buffer, width, height, blur);
  context.putImageData(image, 0, 0);
  return canvas;
}
