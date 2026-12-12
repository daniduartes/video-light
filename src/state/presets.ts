import type { MsgKey } from '../i18n/messages';
import type { ColorMode, EffectId, LightSettings, Modifier, ModifierId, UserLook } from './types';

export const MODES: ColorMode[] = ['cct', 'hsi', 'xy', 'rgb', 'source'];

export const MODIFIERS: ModifierId[] = [
  'open',
  'softbox',
  'lantern',
  'dome',
  'fresnel',
  'snoot',
  'grid',
  'barndoors',
  'beauty',
  'flags',
];

export const EFFECTS: EffectId[] = [
  'none',
  'fire',
  'candle',
  'lightning',
  'police',
  'tv',
  'paparazzi',
  'strobe',
  'faulty',
  'welding',
  'explosion',
  'club',
];

export const FADE_SECONDS = [0, 0.5, 1, 2, 4] as const;

export interface SourcePreset {
  id: string;
  cct: number;
  gm: number;
}

export const SOURCES: SourcePreset[] = [
  { id: 'candle', cct: 1900, gm: 4 },
  { id: 'sodium', cct: 2100, gm: 12 },
  { id: 'tungsten', cct: 3200, gm: 0 },
  { id: 'horizon', cct: 2500, gm: 6 },
  { id: 'warm', cct: 3500, gm: 0 },
  { id: 'golden', cct: 4000, gm: 0 },
  { id: 'fluorescent', cct: 4300, gm: 38 },
  { id: 'daylight', cct: 5600, gm: 0 },
  { id: 'hmi', cct: 6000, gm: 0 },
  { id: 'overcast', cct: 7000, gm: -4 },
  { id: 'shade', cct: 8000, gm: -6 },
  { id: 'bluehour', cct: 10000, gm: 0 },
];

export function defaultModifier(): Modifier {
  return {
    id: 'open',
    beam: 78,
    falloff: 36,
    spill: 8,
    diffusion: 0,
    silk: 0,
    doors: [0, 0, 0, 0],
    gridCells: 8,
    gridTexture: 32,
    blocker: 18,
    flags: [
      { on: false, x: 0, y: 0, w: 18, h: 100 },
      { on: false, x: 82, y: 0, w: 18, h: 100 },
      { on: false, x: 0, y: 0, w: 100, h: 18 },
      { on: false, x: 0, y: 82, w: 100, h: 18 },
    ],
  };
}

export function defaultSettings(): LightSettings {
  return {
    mode: 'cct',
    intensity: 80,
    curve: 'linear',
    fadeSec: 0.5,
    smooth: true,
    cct: 5600,
    gm: 0,
    hue: 32,
    sat: 0,
    x: 0.322,
    y: 0.339,
    rgb: [100, 100, 100],
    sourceId: null,
    gel: 'none',
    gelAmount: 100,
    modifier: defaultModifier(),
    effect: 'none',
    effectSpeed: 40,
    effectDepth: 80,
    effectHz: 4,
    effectDuty: 18,
  };
}

function shaped(
  patch: Partial<LightSettings>,
  modifier: Partial<Modifier> = {},
): LightSettings {
  const base = defaultSettings();
  return {
    ...base,
    ...patch,
    modifier: {
      ...base.modifier,
      ...modifier,
    },
  };
}

export interface FactoryLook {
  id: string;
  nameKey: MsgKey;
  settings: LightSettings;
}

export const FACTORY_LOOKS: FactoryLook[] = [
  { id: 'daylight', nameKey: 'look.daylight', settings: shaped({ cct: 5600, intensity: 100 }) },
  { id: 'tungsten', nameKey: 'look.tungsten', settings: shaped({ cct: 3200, intensity: 100 }) },
  {
    id: 'softbox',
    nameKey: 'look.softbox',
    settings: shaped({ cct: 5200, intensity: 90 }, { id: 'softbox', beam: 86, falloff: 48, diffusion: 22 }),
  },
  {
    id: 'beauty',
    nameKey: 'look.beauty',
    settings: shaped({ cct: 5600, intensity: 85 }, { id: 'beauty', beam: 70, falloff: 30, blocker: 18, diffusion: 12 }),
  },
  {
    id: 'fresnel',
    nameKey: 'look.fresnel',
    settings: shaped({ cct: 5600, intensity: 100 }, { id: 'fresnel', beam: 46, falloff: 28, spill: 7 }),
  },
  {
    id: 'moon',
    nameKey: 'look.moon',
    settings: shaped({ cct: 9000, gm: -8, intensity: 34 }, { id: 'fresnel', beam: 38, falloff: 22, spill: 4 }),
  },
  {
    id: 'sunset',
    nameKey: 'look.sunset',
    settings: shaped({ cct: 2700, intensity: 72 }, { id: 'softbox', beam: 80, falloff: 42, diffusion: 18 }),
  },
  {
    id: 'cto',
    nameKey: 'look.cto',
    settings: shaped({ cct: 6500, gel: 'cto', gelAmount: 100, intensity: 100 }),
  },
  {
    id: 'fluoro',
    nameKey: 'look.fluoro',
    settings: shaped({ mode: 'source', sourceId: 'fluorescent', cct: 4300, gm: 38, intensity: 80 }),
  },
  {
    id: 'lantern',
    nameKey: 'look.lantern',
    settings: shaped({ cct: 5000, intensity: 88 }, { id: 'lantern', beam: 84, falloff: 55, diffusion: 16 }),
  },
];

export function newLookId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `look-${Date.now().toString(36)}-${Math.random().toString(16).slice(2)}`;
}

export function cloneSettings(settings: LightSettings): LightSettings {
  return {
    ...settings,
    rgb: [...settings.rgb],
    modifier: {
      ...settings.modifier,
      doors: [...settings.modifier.doors],
      flags: settings.modifier.flags.map((flag) => ({ ...flag })) as Modifier['flags'],
    },
  };
}

export type { UserLook };
