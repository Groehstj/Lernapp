import { useState } from 'react';
import type { SettingsPatch } from '../../../data/repositories/settingsRepository';
import { DESIRED_RETENTION_MAX, DESIRED_RETENTION_MIN, type Settings } from '../../../data/schemas';
import { de } from '../../../shared/i18n/de';
import { Select, Switch, TextField } from '../../../shared/ui';
import { useSettings, useUpdateSettings } from '../hooks/useSettings';

const texts = de.settings.study;
const MAX_LIMIT = 9_999;
const MAX_INTERVAL_DAYS = 36_500;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const RETENTION_MIN = Math.round(DESIRED_RETENTION_MIN * 100);
const RETENTION_MAX = Math.round(DESIRED_RETENTION_MAX * 100);

type NumberKey = 'newCardsPerDay' | 'reviewsPerDay' | 'maximumIntervalDays';

interface NumberSettingProps {
  settings: Settings;
  field: NumberKey;
  label: string;
  hint: string;
  min: number;
  max: number;
  invalidMessage: string;
  onSave: (patch: SettingsPatch) => Promise<boolean>;
}

/** Saved when the field is left, and only if it holds a whole number in range. */
function NumberSetting({
  settings,
  field,
  label,
  hint,
  min,
  max,
  invalidMessage,
  onSave,
}: NumberSettingProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? String(settings[field]);
  const parsed = Number(value);
  const valid = value.trim() !== '' && Number.isInteger(parsed) && parsed >= min && parsed <= max;

  return (
    <TextField
      label={label}
      hint={hint}
      error={valid ? undefined : invalidMessage}
      type="number"
      inputMode="numeric"
      min={min}
      max={max}
      step={1}
      value={value}
      onChange={(event) => {
        setDraft(event.target.value);
      }}
      onBlur={() => {
        if (valid && parsed !== settings[field]) {
          void onSave({ [field]: parsed }).then((saved) => {
            if (saved) {
              setDraft(null);
            }
          });
        } else if (valid) {
          setDraft(null);
        }
      }}
    />
  );
}

/** F-SET-02, F-GOAL-01/02, F-FSRS-02..04: limits, day boundary and scheduling options. */
export function StudySettings() {
  const settings = useSettings();
  const update = useUpdateSettings();
  const [retention, setRetention] = useState<number | null>(null);
  if (!settings) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  const retentionPercent = retention ?? Math.round(settings.desiredRetention * 100);
  const saveRetention = () => {
    if (retention !== null) {
      void update({ desiredRetention: retention / 100 }).then((saved) => {
        if (saved) {
          setRetention(null);
        }
      });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <NumberSetting
        settings={settings}
        field="newCardsPerDay"
        label={texts.newCardsPerDay}
        hint={texts.limitHint}
        min={0}
        max={MAX_LIMIT}
        invalidMessage={texts.limitInvalid}
        onSave={update}
      />
      <NumberSetting
        settings={settings}
        field="reviewsPerDay"
        label={texts.reviewsPerDay}
        hint={texts.limitHint}
        min={0}
        max={MAX_LIMIT}
        invalidMessage={texts.limitInvalid}
        onSave={update}
      />
      <Select
        label={texts.dayStartHour}
        value={String(settings.dayStartHour)}
        onChange={(event) => void update({ dayStartHour: Number(event.target.value) })}
      >
        {HOURS.map((hour) => (
          <option key={hour} value={hour}>
            {texts.hour(hour)}
          </option>
        ))}
      </Select>
      <div className="flex flex-col gap-1">
        <div className="flex justify-between">
          <label htmlFor="desired-retention" className="font-medium">
            {texts.desiredRetention}
          </label>
          <output htmlFor="desired-retention">{texts.retentionValue(retentionPercent)}</output>
        </div>
        <input
          id="desired-retention"
          type="range"
          min={RETENTION_MIN}
          max={RETENTION_MAX}
          step={1}
          value={retentionPercent}
          aria-describedby="desired-retention-hint"
          aria-valuetext={texts.retentionValue(retentionPercent)}
          className="min-h-11 accent-accent"
          onChange={(event) => {
            setRetention(Number(event.target.value));
          }}
          onPointerUp={saveRetention}
          onKeyUp={saveRetention}
          onBlur={saveRetention}
        />
        <p id="desired-retention-hint" className="text-sm text-text-muted">
          {texts.retentionHint}
        </p>
      </div>
      <NumberSetting
        settings={settings}
        field="maximumIntervalDays"
        label={texts.maximumInterval}
        hint={texts.maximumIntervalHint}
        min={1}
        max={MAX_INTERVAL_DAYS}
        invalidMessage={texts.maximumIntervalInvalid}
        onSave={update}
      />
      <Switch
        label={texts.fuzz}
        description={texts.fuzzHint}
        checked={settings.enableFuzz}
        onCheckedChange={(checked) => void update({ enableFuzz: checked })}
      />
    </div>
  );
}
