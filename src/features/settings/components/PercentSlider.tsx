import { useId, useState } from 'react';
import { de } from '../../../shared/i18n/de';

interface PercentSliderProps {
  label: string;
  hint: string;
  /** Stored value as a fraction, e.g. 0.9. */
  value: number;
  min: number;
  max: number;
  /** Saves the new fraction; true if saved. */
  onSave: (value: number) => Promise<boolean>;
}

/**
 * Whole-percent slider for a fraction setting. Saved when the slider is let go (pointer, key or
 * blur), not on every step, so dragging does not write dozens of times.
 */
export function PercentSlider({ label, hint, value, min, max, onSave }: PercentSliderProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const [draft, setDraft] = useState<number | null>(null);
  const percent = draft ?? Math.round(value * 100);
  const valueText = de.settings.percent(percent);

  function save() {
    if (draft !== null) {
      void onSave(draft / 100).then((saved) => {
        if (saved) {
          setDraft(null);
        }
      });
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        <output htmlFor={id}>{valueText}</output>
      </div>
      <input
        id={id}
        type="range"
        min={Math.round(min * 100)}
        max={Math.round(max * 100)}
        step={1}
        value={percent}
        aria-describedby={hintId}
        aria-valuetext={valueText}
        className="min-h-11 accent-accent"
        onChange={(event) => {
          setDraft(Number(event.target.value));
        }}
        onPointerUp={save}
        onKeyUp={save}
        onBlur={save}
      />
      <p id={hintId} className="text-sm text-text-muted">
        {hint}
      </p>
    </div>
  );
}
