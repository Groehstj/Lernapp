import type {
  InputHTMLAttributes,
  ReactNode,
  Ref,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { cn } from './cn';
import { CONTROL_CLASSES, FormField } from './FormField';

interface FieldTexts {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
}

type TextFieldProps = FieldTexts &
  Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & { ref?: Ref<HTMLInputElement> };

export function TextField({ label, hint, error, className, ...rest }: TextFieldProps) {
  return (
    <FormField label={label} hint={hint} error={error}>
      {(control) => (
        <input className={cn(CONTROL_CLASSES, 'min-h-11', className)} {...control} {...rest} />
      )}
    </FormField>
  );
}

type TextAreaProps = FieldTexts &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id'> & { ref?: Ref<HTMLTextAreaElement> };

export function TextArea({ label, hint, error, className, rows = 4, ...rest }: TextAreaProps) {
  return (
    <FormField label={label} hint={hint} error={error}>
      {(control) => (
        <textarea
          rows={rows}
          className={cn(CONTROL_CLASSES, 'resize-y', className)}
          {...control}
          {...rest}
        />
      )}
    </FormField>
  );
}

type SelectProps = FieldTexts &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> & { children: ReactNode };

/** Native select: best keyboard and screen-reader support on every platform. */
export function Select({ label, hint, error, className, children, ...rest }: SelectProps) {
  return (
    <FormField label={label} hint={hint} error={error}>
      {(control) => (
        <select className={cn(CONTROL_CLASSES, 'min-h-11', className)} {...control} {...rest}>
          {children}
        </select>
      )}
    </FormField>
  );
}

type CheckboxProps = { label: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

export function Checkbox({ label, className, ...rest }: CheckboxProps) {
  return (
    // The whole row is the touch target (≥ 44 px, NF-A11Y-04).
    <label className={cn('flex min-h-11 cursor-pointer items-center gap-3', className)}>
      <input type="checkbox" className="size-5 accent-accent" {...rest} />
      <span>{label}</span>
    </label>
  );
}
