import { aiDensitySchema, type AIDensity } from '../../../data/schemas';
import { de } from '../../../shared/i18n/de';
import { Select } from '../../../shared/ui';
import { useSettings, useUpdateSettings } from '../hooks/useSettings';
import { PercentSlider } from './PercentSlider';

const texts = de.settings.aiCards;
/** Range of `aiDuplicateThreshold` (DATABASE.md §4.15). */
const THRESHOLD_MIN = 0.5;
const THRESHOLD_MAX = 1;

/** F-SET-03: defaults of the prompt template and the duplicate check. */
export function AiSettings() {
  const settings = useSettings();
  const update = useUpdateSettings();
  if (!settings) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  return (
    <div className="flex flex-col gap-4">
      <Select
        label={texts.defaultDensity}
        hint={texts.defaultDensityHint}
        value={settings.aiDefaultDensity}
        onChange={(event) => void update({ aiDefaultDensity: event.target.value as AIDensity })}
      >
        {aiDensitySchema.options.map((density) => (
          <option key={density} value={density}>
            {de.aiImport.densities[density]}
          </option>
        ))}
      </Select>
      <PercentSlider
        label={texts.duplicateThreshold}
        hint={texts.duplicateThresholdHint}
        value={settings.aiDuplicateThreshold}
        min={THRESHOLD_MIN}
        max={THRESHOLD_MAX}
        onSave={(aiDuplicateThreshold) => update({ aiDuplicateThreshold })}
      />
    </div>
  );
}
