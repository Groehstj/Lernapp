import { de } from '../../shared/i18n/de';
import { Button } from '../../shared/ui';

interface UpdatePromptProps {
  visible: boolean;
  onUpdate: () => void;
  onDismiss: () => void;
}

/**
 * Non-modal notice for a new app version (NF-OFF-03). It never reloads on its own, so a
 * running study session is not interrupted; the user decides when to update.
 */
export function UpdatePrompt({ visible, onUpdate, onDismiss }: UpdatePromptProps) {
  if (!visible) {
    return null;
  }
  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex w-[calc(100%-2rem)] max-w-md flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-lg md:right-4 md:bottom-4 md:left-auto md:mx-0"
    >
      <p>{de.update.available}</p>
      <div className="flex justify-end gap-2">
        <Button variant="text" onClick={onDismiss}>
          {de.update.later}
        </Button>
        <Button onClick={onUpdate}>{de.update.reload}</Button>
      </div>
    </div>
  );
}
