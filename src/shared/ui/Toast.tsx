import * as RadixToast from '@radix-ui/react-toast';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { de } from '../i18n/de';
import { cn } from './cn';
import { CloseIcon } from './icons';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastOptions {
  message: string;
  tone?: ToastTone;
}

interface ToastEntry extends Required<ToastOptions> {
  id: number;
}

interface ToastApi {
  show: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

// Errors stay longer: they carry a suggestion the user needs time to read.
const DURATION_MS: Record<ToastTone, number> = { success: 4000, info: 5000, error: 8000 };

const TONE_CLASSES: Record<ToastTone, string> = {
  success: 'border-l-success',
  info: 'border-l-accent',
  error: 'border-l-danger',
};

let nextToastId = 0;

/** Provides `useToast()`; renders the toast region above the bottom navigation. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([]);

  const show = useCallback(({ message, tone = 'info' }: ToastOptions) => {
    nextToastId += 1;
    const id = nextToastId;
    setToasts((current) => [...current, { id, message, tone }]);
  }, []);

  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      <RadixToast.Provider swipeDirection="down" label={de.ui.notifications}>
        {children}
        {toasts.map((toast) => (
          <RadixToast.Root
            key={toast.id}
            duration={DURATION_MS[toast.tone]}
            // Errors interrupt the screen reader; confirmations wait politely.
            type={toast.tone === 'error' ? 'foreground' : 'background'}
            onOpenChange={(open) => {
              if (!open) {
                remove(toast.id);
              }
            }}
            className={cn(
              'pointer-events-auto flex items-center gap-3 rounded-md border border-l-4 border-border bg-surface p-3 pl-4 text-text shadow-lg',
              TONE_CLASSES[toast.tone],
            )}
          >
            <RadixToast.Description className="flex-1">{toast.message}</RadixToast.Description>
            <RadixToast.Close
              aria-label={de.ui.close}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted"
            >
              <CloseIcon />
            </RadixToast.Close>
          </RadixToast.Root>
        ))}
        {/* The viewport spans the full width above the bottom navigation; only the toasts themselves
            may catch taps, otherwise the empty strip would block the content below it. */}
        <RadixToast.Viewport className="pointer-events-none fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex w-full max-w-md flex-col gap-2 p-4 outline-none md:bottom-0 md:right-0 md:left-auto" />
      </RadixToast.Provider>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (!api) {
    throw new Error('useToast must be used inside <ToastProvider>');
  }
  return api;
}
