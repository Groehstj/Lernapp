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

const WHOLE_NUMBER = /^\d+$/;

type NumberKey = 'newCardsPerDay' | 'reviewsPerDay' | 'maximumIntervalDays' | 'dailyGoal';

interface NumberSettingProps {
  settings: Settings;
  field: NumberKey;
  label: string;
  hint: string;
  min: number;
  max: number;
  invalidMessage: string;
  /** An empty field is valid and saves null (only for nullable settings such as the daily goal). */
  optional?: boolean;
  onSave: (patch: SettingsPatch) => Promise<boolean>;
}

/** The entered value: a whole number in range, null for an allowed empty field, else invalid. */
function parseNumber(
  value: string,
  min: number,
  max: number,
  optional: boolean,
): { valid: true; value: number | null } | { valid: false } {
  const text = value.trim();
  if (text === '') {
    return optional ? { valid: true, value: null } : { valid: false };
  }
  // Digits only: Number() would also accept "1e3", "0x10" or "1.0".
  const parsed = Number(text);
  return WHOLE_NUMBER.test(text) && parsed >= min && parsed <= max
    ? { valid: true, value: parsed }
    : { valid: false };
}

/** Saved when the field is left, and only if it holds a whole number in range (or is allowed empty). */
function NumberSetting({
  settings,
  field,
  label,
  hint,
  min,
  max,
  invalidMessage,
  optional = false,
  onSave,
}: NumberSettingProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const stored = settings[field];
  const value = draft ?? (stored === null ? '' : String(stored));
  const parsed = parseNumber(value, min, max, optional);

  return (
    <TextField
      label={label}
      hint={hint}
      error={parsed.valid ? undefined : invalidMessage}
      // A text field with the numeric keyboard instead of type="number": browsers hide
      // unparsable text there behind an empty value (and WebKit even restores an old number), so
      // "5e" could silently clear an optional setting. Here the app always sees what was typed.
      type="text"
      inputMode="numeric"
      autoComplete="off"
      value={value}
      onChange={(event) => {
        setDraft(event.target.value);
      }}
      onBlur={() => {
        if (!parsed.valid) {
          return;
        }
        if (parsed.value === stored) {
          setDraft(null);
          return;
        }
        // Only drop the draft if nothing new was typed while saving; otherwise the late
        // confirmation would throw away the newer input.
        const savedText = value;
        void onSave({ [field]: parsed.value }).then((saved) => {
          if (saved) {
            setDraft((current) => (current === savedText ? null : current));
          }
        });
      }}
    />
  );
}

/** F-SET-02, F-GOAL-01..03, F-FSRS-02..04: limits, daily goal, day boundary and scheduling. */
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
      <NumberSetting
        settings={settings}
        field="dailyGoal"
        label={texts.dailyGoal}
        hint={texts.dailyGoalHint}
        min={1}
        max={MAX_LIMIT}
        invalidMessage={texts.dailyGoalInvalid}
        optional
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
