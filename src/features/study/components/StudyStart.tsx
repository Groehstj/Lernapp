import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { studyPath } from '../../../app/paths';
import { de } from '../../../shared/i18n/de';
import { Button, buttonClasses, Checkbox, Dialog } from '../../../shared/ui';
import { useTags } from '../../tags/hooks/useTags';

const texts = de.study;

/**
 * Entry into a study session (F-STUDY-01) for one deck with its subdecks or all decks, optionally
 * limited to cards carrying all chosen tags (F-TAG-04).
 */
export function StudyStart({ deckId, label }: { deckId: string | null; label: string }) {
  const tags = useTags();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);

  return (
    <>
      <Link to={studyPath(deckId)} className={buttonClasses()}>
        {label}
      </Link>
      {tags && tags.length > 0 && (
        <Button
          variant="secondary"
          onClick={() => {
            setSelected([]);
            setOpen(true);
          }}
        >
          {texts.startWithTags}
        </Button>
      )}
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={texts.tagFilterTitle}
        description={texts.tagFilterLabel}
        footer={
          <Button
            disabled={selected.length === 0}
            onClick={() => void navigate(studyPath(deckId, selected))}
          >
            {texts.startFiltered}
          </Button>
        }
      >
        <fieldset className="flex flex-col">
          <legend className="sr-only">{texts.tagFilterLabel}</legend>
          {tags?.map((tag) => (
            <Checkbox
              key={tag.id}
              label={tag.name}
              checked={selected.includes(tag.id)}
              onChange={(event) => {
                const checked = event.target.checked;
                setSelected((current) =>
                  checked ? [...current, tag.id] : current.filter((id) => id !== tag.id),
                );
              }}
            />
          ))}
        </fieldset>
      </Dialog>
    </>
  );
}
