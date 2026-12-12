import { useEffect, useRef, useState } from 'react';
import type { MsgKey } from '../i18n/messages';
import { useStore } from '../state/store';

const PARAGRAPHS: MsgKey[] = ['help.awake', 'help.p1', 'help.p2', 'help.p3', 'help.p4', 'help.p5', 'help.p6'];

const SHORTCUTS: { keys: string[]; label: MsgKey }[] = [
  { keys: ['F'], label: 'help.key.f' },
  { keys: ['H'], label: 'help.key.h' },
  { keys: ['B'], label: 'help.key.b' },
  { keys: ['↑', '↓'], label: 'help.key.arrows' },
  { keys: ['Shift', '↑ ↓'], label: 'help.key.shift' },
  { keys: ['Alt', '↑ ↓'], label: 'help.key.alt' },
  { keys: ['Esc'], label: 'help.key.esc' },
];

interface HelpDialogProps {
  onClose: () => void;
}

export function HelpDialog({ onClose }: HelpDialogProps) {
  const { t, dispatch } = useStore();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-back" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="modal-head">
          <h2 id="help-title">{t('help.title')}</h2>
          <button ref={closeRef} type="button" className="text-btn" onClick={onClose}>
            {t('action.close')}
          </button>
        </header>
        <section className="help-keys" aria-label={t('help.keys')}>
          <h3>{t('help.keys')}</h3>
          <ul>
            {SHORTCUTS.map((shortcut) => (
              <li key={shortcut.label}>
                <span className="keycaps">
                  {shortcut.keys.map((key) => (
                    <kbd key={key}>{key}</kbd>
                  ))}
                </span>
                <span>{t(shortcut.label)}</span>
              </li>
            ))}
          </ul>
        </section>
        {PARAGRAPHS.map((key) => (
          <p key={key}>{t(key)}</p>
        ))}
        <footer className="modal-foot">
          {confirming ? (
            <>
              <span>{t('action.resetConfirm')}</span>
              <button
                type="button"
                className="text-btn danger"
                onClick={() => {
                  dispatch({ type: 'reset' });
                  setConfirming(false);
                  onClose();
                }}
              >
                {t('action.confirm')}
              </button>
              <button type="button" className="text-btn" onClick={() => setConfirming(false)}>
                {t('action.cancel')}
              </button>
            </>
          ) : (
            <button type="button" className="text-btn" onClick={() => setConfirming(true)}>
              {t('action.reset')}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
