import { useState, type SyntheticEvent } from 'react';
import { aiDensitySchema, type AIDensity } from '../../../data/schemas';
import { de } from '../../../shared/i18n/de';
import { Button, Select, TextField } from '../../../shared/ui';
import type { PromptParameters } from '../prompts/generate-cards/v1.0.0';

const texts = de.aiImport;

interface PromptFormProps {
  initial: PromptParameters;
  busy: boolean;
  onSubmit: (parameters: PromptParameters) => void;
}

/** F-AI-02: the parameters of the prompt template (AI.md §3.1). */
export function PromptForm({ initial, busy, onSubmit }: PromptFormProps) {
  const [values, setValues] = useState(initial);
  const [titleError, setTitleError] = useState<string>();

  function change(patch: Partial<PromptParameters>) {
    setValues((current) => ({ ...current, ...patch }));
  }

  function submit(event: SyntheticEvent) {
    event.preventDefault();
    if (values.documentTitle.trim().length === 0) {
      setTitleError(texts.documentTitleRequired);
      return;
    }
    setTitleError(undefined);
    onSubmit(values);
  }

  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
      <TextField
        label={texts.documentTitle}
        hint={texts.documentTitleHint}
        error={titleError}
        value={values.documentTitle}
        maxLength={200}
        required
        onChange={(event) => {
          change({ documentTitle: event.target.value });
        }}
      />
      <TextField
        label={texts.pageRange}
        hint={texts.pageRangeHint}
        value={values.pageRange}
        maxLength={100}
        onChange={(event) => {
          change({ pageRange: event.target.value });
        }}
      />
      <TextField
        label={texts.focus}
        value={values.focus}
        maxLength={200}
        onChange={(event) => {
          change({ focus: event.target.value });
        }}
      />
      <Select
        label={texts.density}
        value={values.density}
        onChange={(event) => {
          change({ density: event.target.value as AIDensity });
        }}
      >
        {aiDensitySchema.options.map((density) => (
          <option key={density} value={density}>
            {texts.densities[density]}
          </option>
        ))}
      </Select>
      <Button type="submit" disabled={busy} className="self-start">
        {texts.createPrompt}
      </Button>
    </form>
  );
}
