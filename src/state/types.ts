import type { CurveId } from '../light/curves';

export type ColorMode = 'cct' | 'hsi' | 'xy' | 'rgb' | 'source';

export type ModifierId =
  | 'open'
  | 'softbox'
  | 'lantern'
  | 'dome'
  | 'fresnel'
  | 'snoot'
  | 'grid'
  | 'barndoors'
  | 'beauty'
  | 'flags';

export type EffectId =
  | 'none'
  | 'fire'
  | 'lightning'
  | 'police'
  | 'tv'
  | 'paparazzi'
  | 'strobe'
  | 'faulty'
  | 'candle'
  | 'welding'
  | 'explosion'
  | 'club';

export interface Flag {
  on: boolean;
  /** Percent of the frame. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Modifier {
  id: ModifierId;
  /** Relative size of the emitting area or beam. */
  beam: number;
  /** Edge softness. */
  falloff: number;
  /** Residual light outside a hard modifier, as a percent. */
  spill: number;
  diffusion: number;
  silk: number;
  /** Barn doors, percent closed: top, right, bottom, left. */
  doors: [number, number, number, number];
  gridCells: number;
  gridTexture: number;
  /** Beauty-dish center blocker, percent of the short side. */
  blocker: number;
  flags: [Flag, Flag, Flag, Flag];
}

export interface LightSettings {
  mode: ColorMode;
  intensity: number;
  curve: CurveId;
  /** Timed fade used when recalling a look or a source. Seconds. */
  fadeSec: number;
  /** Short easing on live intensity and color changes. */
  smooth: boolean;
  cct: number;
  /** −100 magenta … +100 green. */
  gm: number;
  hue: number;
  sat: number;
  x: number;
  y: number;
  /** 0–100 per channel. Master intensity still scales the result. */
  rgb: [number, number, number];
  sourceId: string | null;
  gel: string;
  gelAmount: number;
  modifier: Modifier;
  effect: EffectId;
  effectSpeed: number;
  effectDepth: number;
  effectHz: number;
  effectDuty: number;
}

export interface UserLook {
  id: string;
  name: string;
  settings: LightSettings;
}

export type EngineStatus = 'stable' | 'transition' | 'effect' | 'blackout' | 'flash';

export interface PersistedState {
  version: 1;
  settings: LightSettings;
  looks: UserLook[];
  locale: 'pt' | 'en';
  coachDismissed: boolean;
  /** Ask the OS to keep the display awake while this tab is visible. */
  keepAwake: boolean;
}
