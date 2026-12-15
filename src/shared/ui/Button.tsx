import type { ButtonHTMLAttributes } from 'react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'text';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-on-accent hover:bg-accent-hover',
  secondary: 'bg-surface text-text border border-border-strong hover:bg-surface-muted',
  danger: 'bg-danger text-on-danger hover:bg-danger-hover',
  text: 'bg-transparent text-accent hover:bg-accent-subtle',
};

/** Shared by Button and button-styled links so both look identical. */
export function buttonClasses(variant: ButtonVariant = 'primary', fullWidth = false): string {
  return cn(
    // min-h-11 = 44 px touch target (NF-A11Y-04).
    'inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 font-medium',
    'transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
    VARIANT_CLASSES[variant],
    fullWidth && 'w-full',
  );
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
}

export function Button({
  variant = 'primary',
  fullWidth = false,
  className,
  type = 'button',
  ...rest
}: ButtonProps) {
  return (
    <button
      // Default "button" prevents accidental form submits; forms pass type="submit" explicitly.
      type={type}
      className={cn(buttonClasses(variant, fullWidth), className)}
      {...rest}
    />
  );
}
