import { useCallback, useEffect, useRef, useState } from 'react';
import { HelpDialog } from './components/HelpDialog';
import { Console } from './components/Console';
import { LightEngine } from './light/engine';
import type { EngineStatus } from './state/types';
import { useStore } from './state/store';

export function App() {
  const { state, dispatch, t, takeTransition } = useStore();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<LightEngine | null>(null);
  const settingsRef = useRef(state.settings);
  const blackoutWas = useRef(false);
  const helpRef = useRef(false);
  settingsRef.current = state.settings;

  const [hidden, setHidden] = useState(false);
  const [pinned, setPinned] = useState(true);
  const [blackout, setBlackout] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [help, setHelp] = useState(false);
  const [status, setStatus] = useState<EngineStatus>('stable');
  helpRef.current = help;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new LightEngine(canvas);
    engineRef.current = engine;
    engine.onStatus(setStatus);
    engine.resize();
    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const turningOn = blackout && !blackoutWas.current;
    const turningOff = !blackout && blackoutWas.current;
    blackoutWas.current = blackout;
    engine.apply({
      settings: state.settings,
      blackout,
      transition: (takeTransition() || turningOff) && !turningOn,
      immediate: turningOn,
    });
  }, [state.settings, blackout, takeTransition]);

  useEffect(() => {
    document.body.classList.toggle('light-only', hidden);
  }, [hidden]);

  useEffect(() => {
    if (!state.keepAwake) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = () => {
      if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
      navigator.wakeLock
        .request('screen')
        .then((sentinel) => {
          if (cancelled) {
            void sentinel.release();
            return;
          }
          lock = sentinel;
        })
        .catch(() => {
          lock = null;
        });
    };
    request();
    const onVis = () => {
      if (document.visibilityState === 'visible') request();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void lock?.release();
    };
  }, [state.keepAwake]);

  useEffect(() => {
    const onChange = () => {
      const active = document.fullscreenElement != null;
      setFullscreen(active);
      if (!active) {
        setHidden(false);
        setPinned(true);
      }
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      await document.documentElement.requestFullscreen();
      setPinned(false);
      setHidden(true);
    } catch {
      setHidden((value) => !value);
    }
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (helpRef.current && event.key !== 'Escape') return;
      const target = event.target as HTMLElement | null;
      const typing =
        target != null &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (event.key === 'Escape') {
        setHidden(false);
        setPinned(true);
        return;
      }
      if (typing) return;
      if (event.key === 'f' || event.key === 'F') {
        event.preventDefault();
        void toggleFullscreen();
      } else if (event.key === 'h' || event.key === 'H') {
        event.preventDefault();
        setHidden((value) => !value);
      } else if (event.key === 'b' || event.key === 'B') {
        event.preventDefault();
        setBlackout((value) => !value);
      } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        const direction = event.key === 'ArrowUp' ? 1 : -1;
        const step = event.altKey ? 10 : event.shiftKey ? 1 : 0.1;
        dispatch({
          type: 'settings',
          patch: { intensity: settingsRef.current.intensity + direction * step },
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [dispatch, toggleFullscreen]);

  return (
    <>
      <canvas
        ref={canvasRef}
        className="emitter"
        aria-hidden="true"
        onPointerDown={() => {
          if (hidden) setHidden(false);
          else if (!pinned) setHidden(true);
        }}
      />
      {hidden && (
        <button type="button" className="hot-edge" aria-label={t('action.show')} onClick={() => setHidden(false)} />
      )}
      <Console
        hidden={hidden}
        pinned={pinned}
        fullscreen={fullscreen}
        blackout={blackout}
        status={status}
        onFullscreen={() => void toggleFullscreen()}
        onHide={() => setHidden(true)}
        onPin={() => setPinned((value) => !value)}
        onBlackout={() => setBlackout((value) => !value)}
        onFlash={() => engineRef.current?.flash()}
        onHelp={() => setHelp(true)}
      />
      {!state.coachDismissed && !hidden && (
        <div className="coach">
          <strong>{t('coach.title')}</strong>
          <p>{t('coach.body')}</p>
          <button type="button" className="text-btn on" onClick={() => dispatch({ type: 'dismissCoach' })}>
            {t('coach.dismiss')}
          </button>
        </div>
      )}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
    </>
  );
}
