import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from './cn';

/** Surface container ("Karte" in DESIGN.md §11.4, not to be confused with a flashcard). */
export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-lg border border-border bg-surface p-4 shadow-sm', className)}
      {...rest}
    />
  );
}

/** Vertical list with dividers; items are plain <li> so content decides about interactivity. */
export function List({ className, ...rest }: HTMLAttributes<HTMLUListElement>) {
  return (
    <ul
      className={cn(
        'divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface',
        className,
      )}
      {...rest}
    />
  );
}

export function ListItem({ className, ...rest }: HTMLAttributes<HTMLLIElement>) {
  return <li className={cn('flex min-h-11 items-center gap-3 px-4 py-3', className)} {...rest} />;
}

interface ProgressBarProps {
  label: string;
  value: number;
  max: number;
  /** Visible text such as "12 / 40"; defaults to none. */
  valueText?: string;
}

/** Labelled progress bar; native <progress> semantics via role="progressbar". */
export function ProgressBar({ label, value, max, valueText }: ProgressBarProps) {
  const clamped = Math.min(Math.max(value, 0), max);
  const percent = max > 0 ? (clamped / max) * 100 : 0;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        {valueText && <span className="text-text-muted">{valueText}</span>}
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={clamped}
        {...(valueText && { 'aria-valuetext': valueText })}
        className="h-2 overflow-hidden rounded-full bg-surface-muted"
      >
        <div
          className="h-full rounded-full bg-accent transition-[width] duration-200"
          style={{ width: `${String(percent)}%` }}
        />
      </div>
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  /** The matching action (DESIGN.md §11.4), e.g. a button "Erstes Deck anlegen". */
  action?: ReactNode;
  icon?: ReactNode;
}

export function EmptyState({ title, description, action, icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-10 text-center">
      {icon && <div className="text-text-muted">{icon}</div>}
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="max-w-prose text-text-muted">{description}</p>
      {action}
    </div>
  );
}
