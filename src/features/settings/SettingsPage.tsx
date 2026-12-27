import type { ReactNode } from 'react';
import type { Theme } from '../../data/schemas';
import { BackupSettings } from '../backup/components/BackupSettings';
import { AiSettings } from './components/AiSettings';
import { StudySettings } from './components/StudySettings';
import { de } from '../../shared/i18n/de';
import { Card, cn } from '../../shared/ui';
import { usePersistenceStatus, useSettings, useUpdateSettings } from './hooks/useSettings';

const texts = de.settings;

const THEME_OPTIONS: readonly { value: Theme; label: string }[] = [
  { value: 'system', label: texts.appearance.system },
  { value: 'light', label: texts.appearance.light },
  { value: 'dark', label: texts.appearance.dark },
];

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <section aria-label={title} className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{title}</h2>
        {children}
      </section>
    </Card>
  );
}

function ComingLater() {
  return <p className="text-text-muted">{de.ui.comingLater}</p>;
}

/** F-SET-01: segmented radio group; native radios give arrow-key navigation for free. */
function ThemeChoice() {
  const settings = useSettings();
  const updateSettings = useUpdateSettings();
  const current = settings?.theme ?? 'system';

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-medium">{texts.appearance.themeLabel}</legend>
      <div className="grid grid-cols-3 gap-1 rounded-md border border-border-strong bg-surface-muted p-1">
        {THEME_OPTIONS.map((option) => (
          <label
            key={option.value}
            className={cn(
              'flex min-h-11 cursor-pointer items-center justify-center rounded-sm px-2 text-center has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-focus',
              current === option.value ? 'bg-surface font-medium shadow-sm' : 'text-text-muted',
            )}
          >
            <input
              type="radio"
              name="theme"
              value={option.value}
              checked={current === option.value}
              disabled={!settings}
              onChange={() => void updateSettings({ theme: option.value })}
              className="sr-only"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PersistenceInfo() {
  const status = usePersistenceStatus();
  const persistenceTexts = texts.backup.persistence;
  return (
    <div>
      <p className="font-medium">{texts.backup.persistenceLabel}</p>
      <p className="text-text-muted">
        {status ? persistenceTexts[status] : persistenceTexts.checking}
      </p>
    </div>
  );
}

/** Settings with all groups (F-SET-01); groups of later phases show a placeholder. */
export function SettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <SettingsGroup title={texts.appearance.title}>
        <ThemeChoice />
      </SettingsGroup>
      <SettingsGroup title={texts.study.title}>
        <StudySettings />
      </SettingsGroup>
      <SettingsGroup title={texts.aiCards.title}>
        <AiSettings />
      </SettingsGroup>
      <SettingsGroup title={texts.backup.title}>
        <PersistenceInfo />
        <BackupSettings />
      </SettingsGroup>
      <SettingsGroup title={texts.about.title}>
        <ComingLater />
      </SettingsGroup>
    </div>
  );
}
