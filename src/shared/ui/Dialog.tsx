import * as RadixDialog from '@radix-ui/react-dialog';
import { useRef, type ReactNode } from 'react';
import { de } from '../i18n/de';
import { cn } from './cn';
import { CloseIcon } from './icons';

export type DialogPresentation = 'center' | 'sheet';

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children?: ReactNode;
  /** Action buttons; rendered at the bottom, right-aligned on wide screens. */
  footer?: ReactNode;
  /**
   * "sheet" slides up from the bottom on phones (< 768 px) and is centred on wider screens
   * (DESIGN.md §11.4 Bottom-Sheet); "center" is always centred.
   */
  presentation?: DialogPresentation;
  /** Hides the close button for dialogs that require an explicit choice. */
  hideCloseButton?: boolean;
}

const PANEL_CLASSES: Record<DialogPresentation, string> = {
  center:
    'left-1/2 top-1/2 max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg',
  sheet:
    'inset-x-0 bottom-0 max-h-[90dvh] rounded-t-lg pb-[max(1.5rem,env(safe-area-inset-bottom))] ' +
    'md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-[calc(100%-2rem)] md:max-w-lg ' +
    'md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-lg',
};

/** What opened the latest dialog, for a dialog that replaces another one (menu → rename). */
let lastOpener: HTMLElement | null = null;

/**
 * Radix gives the focus back to its own trigger component only; the dialogs here are opened by
 * state, so they remember the focused element themselves (NF-A11Y-02).
 */
function useFocusReturn() {
  const opener = useRef<HTMLElement | null>(null);
  const fallback = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement;
      // The button in a menu or dialog that just closed is gone; then what opened that one gets
      // the focus.
      fallback.current = lastOpener;
      const isElement = active instanceof HTMLElement && active !== document.body;
      opener.current = isElement ? active : lastOpener;
      lastOpener = opener.current;
    },
    onCloseAutoFocus: (event: Event) => {
      event.preventDefault();
      [opener.current, fallback.current].find((element) => element?.isConnected)?.focus();
    },
  };
}

/**
 * Modal dialog. Radix keeps focus inside and closes on Escape; on closing, the focus returns to
 * where it was (NF-A11Y-02). The title is the accessible name.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  presentation = 'center',
  hideCloseButton = false,
}: DialogProps) {
  const focusReturn = useFocusReturn();
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-40 bg-overlay" />
        <RadixDialog.Content
          className={cn(
            'fixed z-50 flex flex-col gap-4 overflow-y-auto bg-surface p-6 text-text shadow-lg',
            PANEL_CLASSES[presentation],
          )}
          {...focusReturn}
          // Without a description Radix warns unless aria-describedby is explicitly undefined.
          {...(description ? {} : { 'aria-describedby': undefined })}
        >
          <div className="flex items-start justify-between gap-4">
            <RadixDialog.Title className="text-xl font-semibold">{title}</RadixDialog.Title>
            {!hideCloseButton && (
              <RadixDialog.Close
                className="-m-2 inline-flex size-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted"
                aria-label={de.ui.close}
              >
                <CloseIcon />
              </RadixDialog.Close>
            )}
          </div>
          {description && (
            <RadixDialog.Description className="text-text-muted">
              {description}
            </RadixDialog.Description>
          )}
          {children}
          {footer && (
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>
          )}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** Bottom sheet on phones, centred dialog on wider screens. */
export function BottomSheet(props: Omit<DialogProps, 'presentation'>) {
  return <Dialog {...props} presentation="sheet" />;
}
