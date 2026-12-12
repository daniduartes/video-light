export type RGB = [number, number, number];

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clamp01(value: number): number {
  return clamp(value, 0, 1);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

export function scaleRgb(rgb: RGB, gain: number): RGB {
  return [rgb[0] * gain, rgb[1] * gain, rgb[2] * gain];
}

export function smoothstep(edge0: number, edge1: number, value: number): number {
  const span = edge1 - edge0;
  const t = clamp01(span === 0 ? 0 : (value - edge0) / span);
  return t * t * (3 - 2 * t);
}

export function linearToSrgbChannel(channel: number): number {
  const x = clamp01(channel);
  return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
}

export function srgbToLinearChannel(channel: number): number {
  const x = clamp01(channel);
  return x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
}

export function rgbToSrgb8(rgb: RGB): [number, number, number] {
  return [
    Math.round(linearToSrgbChannel(rgb[0]) * 255),
    Math.round(linearToSrgbChannel(rgb[1]) * 255),
    Math.round(linearToSrgbChannel(rgb[2]) * 255),
  ];
}

export function sameSrgb8(a: RGB, b: RGB): boolean {
  const aa = rgbToSrgb8(a);
  const bb = rgbToSrgb8(b);
  return aa[0] === bb[0] && aa[1] === bb[1] && aa[2] === bb[2];
}

export function rgbToCss(rgb: RGB): string {
  const [r, g, b] = rgbToSrgb8(rgb);
  return `rgb(${r} ${g} ${b})`;
}

export function rgbToHex(rgb: RGB): string {
  return (
    '#' +
    rgbToSrgb8(rgb)
      .map((channel) => channel.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function hash01(n: number): number {
  let x = Math.imul(Math.floor(n), 374761393);
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(t: number): number {
  const i = Math.floor(t);
  const f = t - i;
  const u = f * f * (3 - 2 * f);
  return lerp(hash01(i), hash01(i + 1), u);
}

export function fbm(t: number): number {
  return valueNoise(t) * 0.62 + valueNoise(t * 2.13 + 17) * 0.28 + valueNoise(t * 4.27 + 41) * 0.1;
}
