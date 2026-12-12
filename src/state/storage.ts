import { GELS } from '../light/gels';
import { CURVES, type CurveId } from '../light/curves';
import type { ColorMode, EffectId, Flag, LightSettings, Modifier, ModifierId, UserLook } from './types';
import {
  EFFECTS,
  FADE_SECONDS,
  MODES,
  MODIFIERS,
  SOURCES,
  cloneSettings,
  defaultModifier,
  defaultSettings,
  newLookId,
} from './presets';

const GEL_IDS = GELS.map((gel) => gel.id);
const SOURCE_IDS = SOURCES.map((source) => source.id);

function num(value: unknown, fallback: number, min: number, max: number): number {
  const n = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, n));
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : fallback;
}

function normalizeFlags(value: unknown): Modifier['flags'] {
  const defaults = defaultModifier().flags;
  const list = Array.isArray(value) ? value : [];
  return [0, 1, 2, 3].map((index) => {
    const base = defaults[index];
    const item = list[index];
    if (!item || typeof item !== 'object') return { ...base };
    const flag = item as Partial<Flag>;
    return {
      on: Boolean(flag.on),
      x: num(flag.x, base.x, 0, 100),
      y: num(flag.y, base.y, 0, 100),
      w: num(flag.w, base.w, 1, 100),
      h: num(flag.h, base.h, 1, 100),
    };
  }) as Modifier['flags'];
}

function normalizeModifier(value: unknown): Modifier {
  const base = defaultModifier();
  if (!value || typeof value !== 'object') return base;
  const mod = value as Partial<Modifier>;
  const doors = Array.isArray(mod.doors) ? mod.doors : base.doors;
  return {
    id: oneOf<ModifierId>(mod.id, MODIFIERS, base.id),
    beam: num(mod.beam, base.beam, 5, 100),
    falloff: num(mod.falloff, base.falloff, 0, 100),
    spill: num(mod.spill, base.spill, 0, 40),
    diffusion: num(mod.diffusion, base.diffusion, 0, 100),
    silk: num(mod.silk, base.silk, 0, 100),
    doors: [0, 1, 2, 3].map((index) => num(doors[index], base.doors[index], 0, 95)) as Modifier['doors'],
    gridCells: Math.round(num(mod.gridCells, base.gridCells, 3, 18)),
    gridTexture: num(mod.gridTexture, base.gridTexture, 0, 100),
    blocker: num(mod.blocker, base.blocker, 8, 45),
    flags: normalizeFlags(mod.flags),
  };
}

export function normalizeSettings(value: unknown): LightSettings {
  const base = defaultSettings();
  if (!value || typeof value !== 'object') return base;
  const raw = value as Partial<LightSettings>;
  const fade = FADE_SECONDS.includes(raw.fadeSec as (typeof FADE_SECONDS)[number])
    ? (raw.fadeSec as number)
    : base.fadeSec;
  const rgb = Array.isArray(raw.rgb) ? raw.rgb : base.rgb;
  const sourceId =
    raw.sourceId === null || raw.sourceId === undefined
      ? null
      : SOURCE_IDS.includes(raw.sourceId)
        ? raw.sourceId
        : null;
  return {
    mode: oneOf<ColorMode>(raw.mode, MODES, base.mode),
    intensity: Math.round(num(raw.intensity, base.intensity, 0, 100) * 10) / 10,
    curve: oneOf<CurveId>(raw.curve, CURVES, base.curve),
    fadeSec: fade,
    smooth: raw.smooth !== false,
    cct: Math.round(num(raw.cct, base.cct, 1800, 10000)),
    gm: Math.round(num(raw.gm, base.gm, -100, 100)),
    hue: num(raw.hue, base.hue, 0, 360),
    sat: num(raw.sat, base.sat, 0, 100),
    x: num(raw.x, base.x, 0.01, 0.8),
    y: num(raw.y, base.y, 0.01, 0.85),
    rgb: [0, 1, 2].map((index) => num(rgb[index], base.rgb[index], 0, 100)) as LightSettings['rgb'],
    sourceId,
    gel: oneOf(raw.gel, GEL_IDS, base.gel),
    gelAmount: num(raw.gelAmount, base.gelAmount, 0, 100),
    modifier: normalizeModifier(raw.modifier),
    effect: oneOf<EffectId>(raw.effect, EFFECTS, base.effect),
    effectSpeed: num(raw.effectSpeed, base.effectSpeed, 0, 100),
    effectDepth: num(raw.effectDepth, base.effectDepth, 0, 100),
    effectHz: num(raw.effectHz, base.effectHz, 0.2, 24),
    effectDuty: num(raw.effectDuty, base.effectDuty, 4, 90),
  };
}

export function normalizeLook(value: unknown): UserLook | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<UserLook>;
  const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 48) : '';
  if (!name || !raw.settings) return null;
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newLookId(),
    name,
    settings: normalizeSettings(raw.settings),
  };
}

export function normalizeLooks(value: unknown): UserLook[] {
  if (!Array.isArray(value)) return [];
  return value.map(normalizeLook).filter((look): look is UserLook => look !== null).slice(0, 48);
}

export function parseLookFile(value: unknown): UserLook[] {
  if (Array.isArray(value)) return normalizeLooks(value);
  if (value && typeof value === 'object' && 'looks' in value) {
    return normalizeLooks((value as { looks: unknown }).looks);
  }
  const single = normalizeLook(value);
  return single ? [single] : [];
}

export function snapshotSettings(settings: LightSettings): LightSettings {
  return normalizeSettings(cloneSettings(settings));
}
