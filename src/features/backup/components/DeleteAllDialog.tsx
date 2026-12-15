import { useState } from 'react';
import { useRunAction } from '../../../shared/hooks/useRunAction';
import { de } from '../../../shared/i18n/de';
import { Button, Dialog, TextField } from '../../../shared/ui';
import { backupService } from '../hooks/backupService';

const texts = de.backup.deleteAll;

interface DeleteAllDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** F-SET-06: the button only works after typing „LÖSCHEN“ (double confirmation). */
export function DeleteAllDialog({ open, onOpenChange }: DeleteAllDialogProps) {
  const runAction = useRunAction();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const confirmed = typed.trim() === texts.confirmWord;

  function close(next: boolean) {
    if (!next) {
      setTyped('');
    }
    onOpenChange(next);
  }

  async function confirm() {
    setBusy(true);
    const result = await runAction(() => backupService.deleteAll(), {
      successMessage: de.backup.deleteAll.done,
    });
    setBusy(false);
    if (result.ok) {
      close(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={close}
      title={texts.title}
      description={texts.description}
      footer={
        <>
          <Button
            variant="secondary"
            onClick={() => {
              close(false);
            }}
          >
            {texts.cancel}
          </Button>
          <Button variant="danger" disabled={!confirmed || busy} onClick={() => void confirm()}>
            {texts.confirm}
          </Button>
        </>
      }
    >
      <TextField
        label={texts.confirmLabel}
        value={typed}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
    </Dialog>
  );
}
