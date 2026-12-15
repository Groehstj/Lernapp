import { useState, type SyntheticEvent } from 'react';
import type { Tag } from '../../data/schemas';
import { useRunAction } from '../../shared/hooks/useRunAction';
import { de } from '../../shared/i18n/de';
import {
  BottomSheet,
  Button,
  ConfirmDialog,
  Dialog,
  EmptyState,
  MoreIcon,
  Select,
  TextField,
} from '../../shared/ui';
import { tagService, useTags, useTagUsageCounts } from './hooks/useTags';

const texts = de.tags.page;

type TagDialog = { kind: 'actions' | 'rename' | 'merge' | 'delete'; tag: Tag } | null;

function closeOnDismiss(onClose: () => void) {
  return (open: boolean) => {
    if (!open) {
      onClose();
    }
  };
}

function RenameTagDialog({ tag, onClose }: { tag: Tag; onClose: () => void }) {
  const runAction = useRunAction();
  const [name, setName] = useState(tag.name);
  const [error, setError] = useState<string>();

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    const result = await runAction(() => tagService.rename(tag.id, name), {
      successMessage: texts.renamed,
      inlineValidation: true,
    });
    if (result.ok) {
      onClose();
    } else {
      setError(result.error.userMessage);
    }
  }

  return (
    <Dialog open onOpenChange={closeOnDismiss(onClose)} title={texts.renameTitle(tag.name)}>
      <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <TextField
          label={texts.name}
          value={name}
          error={error}
          maxLength={50}
          onChange={(event) => {
            setName(event.target.value);
            setError(undefined);
          }}
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {de.ui.cancel}
          </Button>
          <Button type="submit">{texts.save}</Button>
        </div>
      </form>
    </Dialog>
  );
}

function MergeTagDialog({
  tag,
  tags,
  onClose,
}: {
  tag: Tag;
  tags: readonly Tag[];
  onClose: () => void;
}) {
  const runAction = useRunAction();
  const others = tags.filter((entry) => entry.id !== tag.id);
  const [target, setTarget] = useState(others[0]?.id ?? '');

  async function submit(event: SyntheticEvent) {
    event.preventDefault();
    const result = await runAction(() => tagService.merge(tag.id, target), {
      successMessage: texts.merged,
    });
    if (result.ok) {
      onClose();
    }
  }

  return (
    <Dialog open onOpenChange={closeOnDismiss(onClose)} title={texts.mergeTitle(tag.name)}>
      <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
        <Select
          label={texts.mergeTarget}
          hint={texts.mergeHint}
          value={target}
          onChange={(event) => {
            setTarget(event.target.value);
          }}
        >
          {others.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </Select>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            {de.ui.cancel}
          </Button>
          <Button type="submit" disabled={target === ''}>
            {texts.mergeSubmit}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/** Tag management (F-TAG-03): rename, merge and delete with usage counts. */
export function TagsPage() {
  const tags = useTags();
  const counts = useTagUsageCounts();
  const runAction = useRunAction();
  const [dialog, setDialog] = useState<TagDialog>(null);
  const close = () => {
    setDialog(null);
  };

  if (!tags || !counts) {
    return <p className="text-text-muted">{de.ui.loading}</p>;
  }
  if (tags.length === 0) {
    return <EmptyState title={texts.emptyTitle} description={texts.emptyDescription} />;
  }

  return (
    <>
      <ul className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
        {tags.map((tag) => (
          <li key={tag.id} className="flex min-h-11 items-center gap-3 py-1 pr-2 pl-4">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{tag.name}</span>
              <span className="text-sm text-text-muted">
                {texts.usage(counts.get(tag.id) ?? 0)}
              </span>
            </span>
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text"
              aria-label={texts.actionsFor(tag.name)}
              onClick={() => {
                setDialog({ kind: 'actions', tag });
              }}
            >
              <MoreIcon />
            </button>
          </li>
        ))}
      </ul>
      {dialog?.kind === 'actions' && (
        <BottomSheet
          open
          onOpenChange={closeOnDismiss(close)}
          title={texts.actionsFor(dialog.tag.name)}
        >
          <div className="flex flex-col gap-2">
            {(['rename', 'merge', 'delete'] as const).map((kind) => (
              <Button
                key={kind}
                variant={kind === 'delete' ? 'danger' : 'secondary'}
                fullWidth
                disabled={kind === 'merge' && tags.length < 2}
                onClick={() => {
                  setDialog({ kind, tag: dialog.tag });
                }}
              >
                {texts[kind]}
              </Button>
            ))}
          </div>
        </BottomSheet>
      )}
      {dialog?.kind === 'rename' && <RenameTagDialog tag={dialog.tag} onClose={close} />}
      {dialog?.kind === 'merge' && <MergeTagDialog tag={dialog.tag} tags={tags} onClose={close} />}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          open
          onOpenChange={closeOnDismiss(close)}
          title={texts.deleteTitle(dialog.tag.name)}
          description={texts.deleteDescription(counts.get(dialog.tag.id) ?? 0)}
          confirmLabel={texts.deleteConfirm}
          cancelLabel={de.ui.cancel}
          onConfirm={async () => {
            const result = await runAction(() => tagService.remove(dialog.tag.id), {
              successMessage: texts.deleted,
            });
            if (result.ok) {
              close();
            }
          }}
        />
      )}
    </>
  );
}
