import { useId, type ReactNode } from 'react';

/** ARIA wiring handed to the control inside a FormField. */
export interface FieldControlProps {
  id: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

interface FormFieldProps {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: (control: FieldControlProps) => ReactNode;
}

/** Shared control base styles; the control adds only what differs (height, resize). */
export const CONTROL_CLASSES =
  'w-full rounded-md border border-border-strong bg-surface px-3 py-2 text-text ' +
  'aria-invalid:border-danger disabled:opacity-50';

/**
 * Label, hint and error for any form control. Hint and error are linked via
 * aria-describedby so screen readers announce them with the control (NF-A11Y-03).
 */
export function FormField({ label, hint, error, children }: FormFieldProps) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ');

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-sm text-text-muted">
          {hint}
        </p>
      )}
      {children({
        id,
        ...(describedBy && { 'aria-describedby': describedBy }),
        ...(error && { 'aria-invalid': true as const }),
      })}
      {error && (
        <p id={errorId} className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
