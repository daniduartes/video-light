import type { EngineStatus, LightSettings } from '../state/types';
import { frameLinear } from './effects';
import { buildMask } from './mask';
import { lerpRgb, rgbToCss, sameSrgb8, type RGB } from './math';

export interface EngineApply {
  settings: LightSettings;
  blackout: boolean;
  /** Use the look-recall fade instead of the short live easing. */
  transition: boolean;
  /** Snap. Used for blackout. */
  immediate: boolean;
}

/**
 * Paints the display. Static frames are drawn once so the app itself
 * does not add flicker. Effects and fades schedule frames, then stop
 * when the 8-bit output has settled.
 */
export class LightEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private settings: LightSettings | null = null;
  private blackout = false;
  private smooth = true;
  private current: RGB = [0, 0, 0];
  private target: RGB = [0, 0, 0];
  private ramping = false;
  private rampFrom: RGB = [0, 0, 0];
  private rampTo: RGB = [0, 0, 0];
  private rampStart = 0;
  private rampDur = 0;
  private smoothing = false;
  private effectOn = false;
  private flashUntil = 0;
  private raf = 0;
  private lastTick = 0;
  private mask: HTMLCanvasElement | null = null;
  private maskKey = '';
  private maskTimer = 0;
  private cssW = 0;
  private cssH = 0;
  private dpr = 1;
  private status: EngineStatus = 'stable';
  private statusCb: ((status: EngineStatus) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) throw new Error('Canvas 2D is unavailable');
    this.ctx = ctx;
  }

  onStatus(cb: (status: EngineStatus) => void): void {
    this.statusCb = cb;
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = window.innerWidth;
    const height = window.innerHeight;
    const bufferW = Math.max(1, Math.round(width * dpr));
    const bufferH = Math.max(1, Math.round(height * dpr));
    const sizeChanged = this.canvas.width !== bufferW || this.canvas.height !== bufferH;
    if (sizeChanged) {
      this.canvas.width = bufferW;
      this.canvas.height = bufferH;
      this.maskKey = '';
    }
    this.cssW = width;
    this.cssH = height;
    this.dpr = dpr;
    if (sizeChanged || !this.mask) this.scheduleMask(true);
    else this.paint(this.displayed());
  }

  apply(request: EngineApply): void {
    this.settings = request.settings;
    this.blackout = request.blackout;
    this.smooth = request.settings.smooth;
    this.effectOn = request.settings.effect !== 'none' && !request.blackout;
    this.scheduleMask();

    if (this.effectOn) {
      this.ramping = false;
      this.smoothing = false;
      this.start();
      return;
    }

    const next = request.blackout ? ([0, 0, 0] as RGB) : frameLinear(request.settings, 0);
    if (request.immediate || sameSrgb8(this.current, next)) {
      this.ramping = false;
      this.smoothing = false;
      this.current = next;
      this.target = next;
      this.paint(next);
      this.stopIfIdle();
      this.emit();
      return;
    }

    if (request.transition && request.settings.fadeSec > 0) {
      this.ramping = true;
      this.smoothing = false;
      this.rampFrom = [...this.current];
      this.rampTo = next;
      this.target = next;
      this.rampStart = performance.now();
      this.rampDur = request.settings.fadeSec * 1000;
      this.start();
      return;
    }

    if (this.smooth) {
      this.ramping = false;
      this.smoothing = true;
      this.target = next;
      this.start();
      return;
    }

    this.ramping = false;
    this.smoothing = false;
    this.current = next;
    this.target = next;
    this.paint(next);
    this.stopIfIdle();
    this.emit();
  }

  /** One photographic pop of the current color at full commanded level. */
  flash(): void {
    this.flashUntil = performance.now() + 100;
    this.start();
  }

  destroy(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.maskTimer) window.clearTimeout(this.maskTimer);
    this.raf = 0;
  }

  private displayed(): RGB {
    if (this.blackout) return [0, 0, 0];
    if (performance.now() < this.flashUntil && this.settings) {
      return frameLinear({ ...this.settings, effect: 'none', intensity: 100, curve: 'linear' }, 0);
    }
    return this.current;
  }

  private start(): void {
    if (this.raf) return;
    this.lastTick = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private stopIfIdle(): void {
    if (this.effectOn || this.ramping || this.smoothing || performance.now() < this.flashUntil) return;
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  private frame = (now: number): void => {
    this.raf = 0;
    const dt = Math.min(0.05, (now - this.lastTick) / 1000);
    this.lastTick = now;
    const flashing = now < this.flashUntil;

    if (this.effectOn && this.settings && !this.blackout) {
      this.current = frameLinear(this.settings, now / 1000);
      this.paint(flashing ? this.displayed() : this.current);
    } else if (this.ramping) {
      const u = this.rampDur <= 0 ? 1 : Math.min(1, (now - this.rampStart) / this.rampDur);
      this.current = lerpRgb(this.rampFrom, this.rampTo, u);
      this.paint(flashing ? this.displayed() : this.current);
      if (u >= 1) this.ramping = false;
    } else if (this.smoothing) {
      const alpha = 1 - Math.exp(-dt / 0.15);
      this.current = lerpRgb(this.current, this.target, alpha);
      if (sameSrgb8(this.current, this.target)) {
        this.current = [...this.target];
        this.smoothing = false;
      }
      this.paint(flashing ? this.displayed() : this.current);
    } else if (flashing) {
      this.paint(this.displayed());
    }

    this.emit();
    if (this.effectOn || this.ramping || this.smoothing || flashing) this.start();
  };

  private paint(rgb: RGB): void {
    const width = this.cssW || window.innerWidth;
    const height = this.cssH || window.innerHeight;
    if (width < 1 || height < 1) return;
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgbToCss(rgb);
    ctx.fillRect(0, 0, width, height);
    if (this.mask) {
      ctx.globalCompositeOperation = 'destination-in';
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(this.mask, 0, 0, width, height);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  private scheduleMask(immediate = false): void {
    if (!this.settings || this.cssW < 2 || this.cssH < 2) return;
    const key = `${this.cssW}x${this.cssH}:${JSON.stringify(this.settings.modifier)}`;
    if (key === this.maskKey && this.mask) return;
    const build = () => {
      if (!this.settings) return;
      const fresh = `${this.cssW}x${this.cssH}:${JSON.stringify(this.settings.modifier)}`;
      this.maskKey = fresh;
      this.mask = buildMask(this.cssW, this.cssH, this.settings.modifier);
      this.paint(this.displayed());
    };
    if (immediate || !this.mask) {
      if (this.maskTimer) window.clearTimeout(this.maskTimer);
      this.maskTimer = 0;
      build();
      return;
    }
    if (this.maskTimer) return;
    this.maskTimer = window.setTimeout(() => {
      this.maskTimer = 0;
      build();
    }, 24);
  }

  private emit(): void {
    let status: EngineStatus = 'stable';
    if (this.blackout) status = 'blackout';
    else if (performance.now() < this.flashUntil) status = 'flash';
    else if (this.effectOn) status = 'effect';
    else if (this.ramping || this.smoothing) status = 'transition';
    if (status === this.status) return;
    this.status = status;
    this.statusCb?.(status);
  }
}
