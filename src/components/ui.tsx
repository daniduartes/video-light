import { useRef, useState, type ReactNode } from 'react';

interface FieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  readout?: string;
  track?: 'cct' | 'gm' | 'hue';
  hero?: boolean;
}

export function Field({ label, value, min, max, step, onChange, readout, track, hero }: FieldProps) {
  const [text, setText] = useState(() => String(value));
  const focused = useRef(false);
  const shown = focused.current ? text : String(value);

  return (
    <div className={hero ? 'field field-hero' : 'field'}>
      <div className="field-label">
        <span>{label}</span>
        <span className="field-value">{readout ?? shown}</span>
      </div>
      <div className={track ? `field-controls track-${track}` : 'field-controls'}>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          aria-label={label}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        <input
          type="number"
          min={min}
          max={max}
          step={step}
          value={shown}
          aria-label={label}
          onFocus={() => {
            focused.current = true;
            setText(String(value));
          }}
          onBlur={() => {
            focused.current = false;
            const next = Number(text.replace(',', '.'));
            if (Number.isFinite(next)) onChange(next);
            else setText(String(value));
          }}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      </div>
    </div>
  );
}

interface SegmentedProps<T extends string | number> {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}

export function Segmented<T extends string | number>({ label, value, options, onChange }: SegmentedProps<T>) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={String(option.value)}
          type="button"
          className={option.value === value ? 'on' : ''}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
