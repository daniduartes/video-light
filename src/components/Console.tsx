import { useRef, useState, type ChangeEvent } from 'react';
import { commandHex, effectiveWhite } from '../light/color';
import { CURVES } from '../light/curves';
import { GELS } from '../light/gels';
import type { MsgKey } from '../i18n/messages';
import type { EngineStatus, Flag, ModifierId } from '../state/types';
import { EFFECTS, FACTORY_LOOKS, FADE_SECONDS, MODES, MODIFIERS, SOURCES } from '../state/presets';
import { parseLookFile } from '../state/storage';
import { useStore } from '../state/store';
import { Field, Section, Segmented } from './ui';
import { XyPad } from './XyPad';

interface ConsoleProps {
  hidden: boolean;
  pinned: boolean;
  fullscreen: boolean;
  blackout: boolean;
  status: EngineStatus;
  onFullscreen: () => void;
  onHide: () => void;
  onPin: () => void;
  onBlackout: () => void;
  onFlash: () => void;
  onHelp: () => void;
}

const FLAG_KEYS: MsgKey[] = ['flag.left', 'flag.right', 'flag.top', 'flag.bottom'];
const DOOR_KEYS: MsgKey[] = ['field.doorTop', 'field.doorRight', 'field.doorBottom', 'field.doorLeft'];

function formatGm(gm: number): string {
  if (Math.abs(gm) < 0.5) return '0';
  const value = (Math.abs(gm) / 100).toFixed(2);
  return gm > 0 ? `+${value} G` : `−${value} M`;
}

function formatNum(value: number, digits: number, locale: 'pt' | 'en'): string {
  const text = value.toFixed(digits);
  return locale === 'pt' ? text.replace('.', ',') : text;
}

export function Console(props: ConsoleProps) {
  const { state, dispatch, t } = useStore();
  const { settings, looks, locale } = state;
  const fileRef = useRef<HTMLInputElement>(null);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [copied, setCopied] = useState(false);
  const hex = commandHex(settings);
  const white = effectiveWhite(settings);
  const modifier = settings.modifier;
  const statusKey = `status.${props.status}` as MsgKey;
  const showFalloff = modifier.id !== 'open' && modifier.id !== 'flags';
  const showSpill = modifier.id === 'fresnel' || modifier.id === 'snoot' || modifier.id === 'beauty';

  const showBeam = ['softbox', 'lantern', 'dome', 'fresnel', 'snoot', 'grid', 'beauty'].includes(modifier.id);

  function setSettings(partial: Partial<typeof settings>, transition = false) {
    dispatch({ type: 'settings', patch: partial, transition });
  }

  function saveLook() {
    dispatch({ type: 'saveLook', name });
    setName('');
    setNaming(false);
  }

  async function copyHex() {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1200);
    } catch {
      setCopied(false);
    }
  }

  function onImport(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    file
      .text()
      .then((text) => {
        const parsed = parseLookFile(JSON.parse(text) as unknown);
        if (parsed.length) dispatch({ type: 'importLooks', looks: parsed });
      })
      .catch(() => undefined);
  }

  function exportLooks() {
    const blob = new Blob([JSON.stringify({ version: 1, looks }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'video-light-looks.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  function setDoor(index: number, value: number) {
    const doors = [...modifier.doors] as typeof modifier.doors;
    doors[index] = value;
    dispatch({ type: 'modifier', patch: { doors } });
  }

  function setFlag(index: 0 | 1 | 2 | 3, partial: Partial<Flag>) {
    dispatch({ type: 'flag', index, patch: partial });
  }

  return (
    <aside className={props.hidden ? 'console hidden' : 'console'} inert={props.hidden} aria-hidden={props.hidden}>
      <div className="console-scroll">
        <header className="console-head">
          <div className="brand-row">
            <div className="brand">
              <span className="brand-mark" style={{ background: hex }} />
              <span>
                <strong>video-light</strong>
                <small>{t('brand.tag')}</small>
              </span>
            </div>
            <div className="brand-tools">
              <div className="lang-row">
                <button type="button" className="help-btn" aria-label={t('action.help')} onClick={props.onHelp}>
                  ?
                </button>
                <div className="langs" role="group" aria-label="Language">
                  <button type="button" className={locale === 'pt' ? 'on' : ''} onClick={() => dispatch({ type: 'locale', locale: 'pt' })}>
                    PT
                  </button>
                  <button type="button" className={locale === 'en' ? 'on' : ''} onClick={() => dispatch({ type: 'locale', locale: 'en' })}>
                    EN
                  </button>
                </div>
              </div>
              <span className={`status status-${props.status}`}>{t(statusKey)}</span>
            </div>
          </div>

          <div className="intensity">
            <div>
              <span className="eyebrow">{t('field.intensity')}</span>
              <b>{formatNum(settings.intensity, 1, locale)}<small>%</small></b>
            </div>
            <div className="intensity-actions">
              <button type="button" className={props.blackout ? 'text-btn danger on' : 'text-btn danger'} onClick={props.onBlackout}>
                {props.blackout ? t('action.restore') : t('action.blackout')}
              </button>
              <button type="button" className="text-btn" onClick={props.onFullscreen}>
                {props.fullscreen ? t('action.exitFullscreen') : t('action.fullscreen')}
              </button>
            </div>
          </div>
          <Field
            label={t('field.intensity')}
            hero
            min={0}
            max={100}
            step={0.1}
            value={settings.intensity}
            readout={`${formatNum(settings.intensity, 1, locale)}%`}
            onChange={(intensity) => setSettings({ intensity })}
          />
          <div className="head-meta">
            <button type="button" className="ghost" onClick={() => void copyHex()}>
              {t('field.output')} {hex} · {copied ? t('action.copied') : t('action.copy')}
            </button>
            <span className="hint inline">{t('hint.command')}</span>
          </div>
        </header>

        <Section title={t('section.dim')}>
          <div className="stack">
            <span className="eyebrow">{t('field.curve')}</span>
            <Segmented
              label={t('field.curve')}
              value={settings.curve}
              options={CURVES.map((curve) => ({ value: curve, label: t(`curve.${curve}` as MsgKey) }))}
              onChange={(curve) => setSettings({ curve })}
            />
          </div>
          <div className="inline-actions">
            <button
              type="button"
              className={settings.smooth ? 'text-btn on' : 'text-btn'}
              aria-pressed={settings.smooth}
              onClick={() => setSettings({ smooth: !settings.smooth })}
            >
              {t('field.smooth')}
            </button>
          </div>
          <div className="stack">
            <span className="eyebrow">{t('field.fade')}</span>
            <Segmented
              label={t('field.fade')}
              value={settings.fadeSec}
              options={FADE_SECONDS.map((seconds) => ({ value: seconds, label: seconds === 0 ? '0' : `${seconds}s` }))}
              onChange={(fadeSec) => setSettings({ fadeSec })}
            />
          </div>
          <p className="hint">{t('hint.smooth')}</p>
        </Section>

        <Section title={t('section.color')}>
          <Segmented
            label={t('section.color')}
            value={settings.mode}
            options={MODES.map((mode) => ({ value: mode, label: t(`mode.${mode}` as MsgKey) }))}
            onChange={(mode) => setSettings({ mode })}
          />
          {(settings.mode === 'cct' || settings.mode === 'source') && (
            <>
              <Field
                label={t('field.cct')}
                track="cct"
                min={1800}
                max={10000}
                step={10}
                value={settings.cct}
                readout={`${settings.cct} K`}
                onChange={(cct) => setSettings({ cct })}
              />
              <Field
                label={t('field.gm')}
                track="gm"
                min={-100}
                max={100}
                step={1}
                value={settings.gm}
                readout={formatGm(settings.gm)}
                onChange={(gm) => setSettings({ gm })}
              />
            </>
          )}
          {settings.mode === 'hsi' && (
            <>
              <Field
                label={t('field.hue')}
                track="hue"
                min={0}
                max={360}
                step={1}
                value={settings.hue}
                readout={`${Math.round(settings.hue)}°`}
                onChange={(hue) => setSettings({ hue })}
              />
              <Field
                label={t('field.sat')}
                min={0}
                max={100}
                step={1}
                value={settings.sat}
                readout={`${Math.round(settings.sat)}%`}
                onChange={(sat) => setSettings({ sat })}
              />
            </>
          )}
          {settings.mode === 'xy' && (
            <>
              <XyPad x={settings.x} y={settings.y} onChange={(x, y) => setSettings({ x, y })} />
              <p className="readout mono">
                x {settings.x.toFixed(3)} · y {settings.y.toFixed(3)}
              </p>
              <p className="hint">{t('hint.xy')}</p>
            </>
          )}
          {settings.mode === 'rgb' && (
            <>
              <Field label={t('field.red')} min={0} max={100} step={1} value={settings.rgb[0]} onChange={(red) => setSettings({ rgb: [red, settings.rgb[1], settings.rgb[2]] })} />
              <Field label={t('field.green')} min={0} max={100} step={1} value={settings.rgb[1]} onChange={(green) => setSettings({ rgb: [settings.rgb[0], green, settings.rgb[2]] })} />
              <Field label={t('field.blue')} min={0} max={100} step={1} value={settings.rgb[2]} onChange={(blue) => setSettings({ rgb: [settings.rgb[0], settings.rgb[1], blue] })} />
              <p className="hint">{t('hint.rgb')}</p>
            </>
          )}
          {settings.mode === 'source' && (
            <>
              <div className="chips">
                {SOURCES.map((source) => (
                  <button
                    key={source.id}
                    type="button"
                    className={settings.sourceId === source.id ? 'chip on' : 'chip'}
                    onClick={() =>
                      setSettings({ mode: 'source', sourceId: source.id, cct: source.cct, gm: source.gm }, true)
                    }
                  >
                    {t(`source.${source.id}` as MsgKey)}
                  </button>
                ))}
              </div>
              <p className="hint">{t('source.hint')}</p>
            </>
          )}
        </Section>

        {(settings.mode === 'cct' || settings.mode === 'source') && (
          <Section title={t('section.gel')}>
            <div className="chips">
              {GELS.map((gel) => (
                <button
                  key={gel.id}
                  type="button"
                  className={settings.gel === gel.id ? 'chip on' : 'chip'}
                  onClick={() =>
                    setSettings(
                      {
                        gel: gel.id,
                        gelAmount: settings.gel === 'none' && gel.id !== 'none' ? 100 : settings.gelAmount,
                      },
                      true,
                    )
                  }
                >
                  {t(`gel.${gel.id}` as MsgKey)}
                </button>
              ))}
            </div>
            {settings.gel !== 'none' && (
              <Field
                label={t('field.gelAmount')}
                min={0}
                max={100}
                step={1}
                value={settings.gelAmount}
                readout={`${Math.round(settings.gelAmount)}%`}
                onChange={(gelAmount) => setSettings({ gelAmount })}
              />
            )}
            {white && settings.gel !== 'none' && (
              <p className="hint">
                {t('gel.effective')} {Math.round(white.kelvin)} K · {formatGm(white.gm)}
              </p>
            )}
            <p className="hint">{t('gel.hint')}</p>
          </Section>
        )}

        <Section title={t('section.modifier')}>
          <div className="chips mods">
            {MODIFIERS.map((id) => (
              <button
                key={id}
                type="button"
                className={modifier.id === id ? 'chip on' : 'chip'}
                onClick={() => dispatch({ type: 'modifier', patch: { id: id as ModifierId } })}
              >
                {t(`mod.${id}` as MsgKey)}
              </button>
            ))}
          </div>
          {showBeam && (
            <Field
              label={t('field.beam')}
              min={5}
              max={100}
              step={1}
              value={modifier.beam}
              onChange={(beam) => dispatch({ type: 'modifier', patch: { beam } })}
            />
          )}
          {showFalloff && (
            <Field
              label={t('field.falloff')}
              min={0}
              max={100}
              step={1}
              value={modifier.falloff}
              onChange={(falloff) => dispatch({ type: 'modifier', patch: { falloff } })}
            />
          )}
          {showSpill && (
            <Field
              label={t('field.spill')}
              min={0}
              max={40}
              step={1}
              value={modifier.spill}
              onChange={(spill) => dispatch({ type: 'modifier', patch: { spill } })}
            />
          )}
          {modifier.id === 'beauty' && (
            <Field
              label={t('field.blocker')}
              min={8}
              max={45}
              step={1}
              value={modifier.blocker}
              onChange={(blocker) => dispatch({ type: 'modifier', patch: { blocker } })}
            />
          )}
          {modifier.id === 'grid' && (
            <>
              <Field
                label={t('field.cells')}
                min={3}
                max={18}
                step={1}
                value={modifier.gridCells}
                onChange={(gridCells) => dispatch({ type: 'modifier', patch: { gridCells } })}
              />
              <Field
                label={t('field.texture')}
                min={0}
                max={100}
                step={1}
                value={modifier.gridTexture}
                onChange={(gridTexture) => dispatch({ type: 'modifier', patch: { gridTexture } })}
              />
            </>
          )}
          {modifier.id === 'barndoors' &&
            DOOR_KEYS.map((key, index) => (
              <Field
                key={key}
                label={t(key)}
                min={0}
                max={95}
                step={1}
                value={modifier.doors[index]}
                onChange={(value) => setDoor(index, value)}
              />
            ))}
          <Field
            label={t('field.diffusion')}
            min={0}
            max={100}
            step={1}
            value={modifier.diffusion}
            onChange={(diffusion) => dispatch({ type: 'modifier', patch: { diffusion } })}
          />
          <Field
            label={t('field.silk')}
            min={0}
            max={100}
            step={1}
            value={modifier.silk}
            onChange={(silk) => dispatch({ type: 'modifier', patch: { silk } })}
          />
          <p className="hint">{t('hint.shape')}</p>
          <h3>{t('section.flags')}</h3>
          <div className="flag-row">
            {modifier.flags.map((flag, index) => (
              <button
                key={FLAG_KEYS[index]}
                type="button"
                className={flag.on ? 'text-btn on' : 'text-btn'}
                aria-pressed={flag.on}
                onClick={() => setFlag(index as 0 | 1 | 2 | 3, { on: !flag.on })}
              >
                {t(FLAG_KEYS[index])}
              </button>
            ))}
          </div>
          {modifier.flags.map((flag, index) =>
            flag.on ? (
              <div className="flag" key={`edit-${FLAG_KEYS[index]}`}>
                <span className="eyebrow">{t(FLAG_KEYS[index])}</span>
                <div className="flag-grid">
                  {(['x', 'y', 'w', 'h'] as const).map((axis) => (
                    <label key={axis}>
                      <span>{axis}</span>
                      <input
                        type="number"
                        min={axis === 'w' || axis === 'h' ? 1 : 0}
                        max={100}
                        value={Math.round(flag[axis])}
                        onChange={(event) =>
                          setFlag(index as 0 | 1 | 2 | 3, { [axis]: Number(event.target.value) })
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>
            ) : null,
          )}
        </Section>

        <Section title={t('section.effect')}>
          <div className="chips">
            {EFFECTS.map((effect) => (
              <button
                key={effect}
                type="button"
                className={settings.effect === effect ? 'chip on' : 'chip'}
                onClick={() => setSettings({ effect })}
              >
                {t(`effect.${effect}` as MsgKey)}
              </button>
            ))}
          </div>
          {settings.effect !== 'none' && <p className="warn">{t('effect.warn')}</p>}
          {settings.effect === 'strobe' ? (
            <>
              <Field
                label={t('field.hz')}
                min={0.2}
                max={24}
                step={0.1}
                value={settings.effectHz}
                readout={`${formatNum(settings.effectHz, 1, locale)} Hz`}
                onChange={(effectHz) => setSettings({ effectHz })}
              />
              <Field
                label={t('field.duty')}
                min={4}
                max={90}
                step={1}
                value={settings.effectDuty}
                readout={`${Math.round(settings.effectDuty)}%`}
                onChange={(effectDuty) => setSettings({ effectDuty })}
              />
            </>
          ) : (
            settings.effect !== 'none' && (
              <Field
                label={t('field.speed')}
                min={0}
                max={100}
                step={1}
                value={settings.effectSpeed}
                onChange={(effectSpeed) => setSettings({ effectSpeed })}
              />
            )
          )}
          {settings.effect !== 'none' && (
            <Field
              label={t('field.depth')}
              min={0}
              max={100}
              step={1}
              value={settings.effectDepth}
              onChange={(effectDepth) => setSettings({ effectDepth })}
            />
          )}
          <button type="button" className="text-btn" onClick={props.onFlash}>
            {t('action.flash')}
          </button>
        </Section>

        <Section title={t('section.looks')}>
          <div className="chips">
            {FACTORY_LOOKS.map((look) => (
              <button key={look.id} type="button" className="chip" onClick={() => dispatch({ type: 'look', settings: look.settings })}>
                {t(look.nameKey)}
              </button>
            ))}
          </div>
          <h3>{t('section.mine')}</h3>
          {looks.length === 0 && <p className="hint">{t('look.empty')}</p>}
          <div className="chips">
            {looks.map((look) => (
              <span key={look.id} className="chip-wrap">
                <button type="button" className="chip" onClick={() => dispatch({ type: 'look', settings: look.settings })}>
                  {look.name}
                </button>
                <button type="button" className="chip-x" aria-label={t('action.delete')} onClick={() => dispatch({ type: 'deleteLook', id: look.id })}>
                  ×
                </button>
              </span>
            ))}
          </div>
          {naming ? (
            <form
              className="save-row"
              onSubmit={(event) => {
                event.preventDefault();
                saveLook();
              }}
            >
              <input
                autoFocus
                value={name}
                placeholder={t('look.name')}
                maxLength={48}
                onChange={(event) => setName(event.target.value)}
              />
              <button type="submit" className="text-btn on" disabled={!name.trim()}>
                {t('action.save')}
              </button>
              <button type="button" className="text-btn" onClick={() => setNaming(false)}>
                {t('action.cancel')}
              </button>
            </form>
          ) : (
            <div className="inline-actions">
              <button type="button" className="text-btn on" onClick={() => setNaming(true)}>
                {t('action.save')}
              </button>
              <button type="button" className="text-btn" onClick={exportLooks} disabled={looks.length === 0}>
                {t('action.export')}
              </button>
              <button type="button" className="text-btn" onClick={() => fileRef.current?.click()}>
                {t('action.import')}
              </button>
              <input ref={fileRef} className="file" type="file" accept="application/json" onChange={onImport} />
            </div>
          )}
        </Section>

        <footer className="console-foot">
          <button
            type="button"
            className={state.keepAwake ? 'text-btn on' : 'text-btn'}
            aria-pressed={state.keepAwake}
            onClick={() => dispatch({ type: 'keepAwake', on: !state.keepAwake })}
          >
            {t('action.awake')}
          </button>
          <button type="button" className={props.pinned ? 'text-btn on' : 'text-btn'} aria-pressed={props.pinned} onClick={props.onPin}>
            {props.pinned ? t('action.pinned') : t('action.pin')}
          </button>
          <button type="button" className="text-btn" onClick={props.onHide}>
            {t('action.hide')}
          </button>
          <button type="button" className="text-btn" onClick={props.onHelp}>
            {t('action.help')}
          </button>
          <p className="hint">{t('hint.keys')}</p>
        </footer>
      </div>
    </aside>
  );
}
