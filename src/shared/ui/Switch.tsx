import * as RadixSwitch from '@radix-ui/react-switch';
import { useId } from 'react';

interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** On/off setting; Radix provides role="switch" and keyboard handling (NF-A11Y-02). */
export function Switch({ label, description, checked, onCheckedChange, disabled }: SwitchProps) {
  const id = useId();
  const descriptionId = `${id}-description`;
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div className="flex flex-col">
        <label htmlFor={id} className="font-medium">
          {label}
        </label>
        {description && (
          <span id={descriptionId} className="text-sm text-text-muted">
            {description}
          </span>
        )}
      </div>
      <RadixSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled ?? false}
        {...(description && { 'aria-describedby': descriptionId })}
        // The button is 44 px high (NF-A11Y-04), the visible track inside it smaller.
        className="group inline-flex h-11 w-12 shrink-0 items-center disabled:opacity-50"
      >
        <span className="inline-flex h-7 w-12 items-center rounded-full border border-border-strong bg-surface-muted transition-colors duration-150 group-data-[state=checked]:border-accent group-data-[state=checked]:bg-accent">
          <RadixSwitch.Thumb className="block size-5 translate-x-1 rounded-full bg-text-muted shadow-sm transition-transform duration-150 data-[state=checked]:translate-x-6 data-[state=checked]:bg-on-accent" />
        </span>
      </RadixSwitch.Root>
    </div>
  );
}
