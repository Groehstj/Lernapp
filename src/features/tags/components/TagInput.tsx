import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { TAG_NAME_MAX_LENGTH, type Tag } from '../../../data/schemas';
import { de } from '../../../shared/i18n/de';
import { cleanUserText, foldText, normalizeName } from '../../../shared/lib/normalize';
import { CloseIcon, cn } from '../../../shared/ui';
import { CONTROL_CLASSES } from '../../../shared/ui/FormField';

const MAX_SUGGESTIONS = 8;

interface TagInputProps {
  label: string;
  /** Selected tag names in input order. */
  value: readonly string[];
  onChange: (names: string[]) => void;
  /** Existing tags offered for autocompletion (F-TAG-01). */
  tags: readonly Tag[];
}

function addName(names: readonly string[], name: string): string[] {
  const cleaned = cleanUserText(name);
  if (cleaned.length === 0) {
    return [...names];
  }
  const normalized = normalizeName(cleaned);
  // F-TAG-02: "Biologie" and "biologie" are the same tag.
  return names.some((existing) => normalizeName(existing) === normalized)
    ? [...names]
    : [...names, cleaned];
}

/**
 * Tag entry with autocompletion of existing tags (F-TAG-01), following the ARIA combobox pattern:
 * arrow keys move through the suggestions, Enter or comma adds, Backspace on an empty field
 * removes the last tag. New names become tags when the card is saved.
 */
export function TagInput({ label, value, onChange, tags }: TagInputProps) {
  const id = useId();
  const listId = `${id}-list`;
  const hintId = `${id}-hint`;
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const suggestions = useMemo(() => {
    const query = foldText(text.trim());
    const selected = new Set(value.map(normalizeName));
    return tags
      .filter((tag) => !selected.has(tag.nameNormalized) && tag.nameNormalized.includes(query))
      .slice(0, MAX_SUGGESTIONS);
  }, [tags, text, value]);

  const expanded = open && suggestions.length > 0;
  const activeOption = expanded ? suggestions[active] : undefined;

  function commit(name: string) {
    onChange(addName(value, name));
    setText('');
    setActive(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setOpen(true);
        setActive((index) => Math.min(index + 1, suggestions.length - 1));
        break;
      case 'ArrowUp':
        event.preventDefault();
        setActive((index) => Math.max(index - 1, -1));
        break;
      case 'Enter':
        if (activeOption || text.trim()) {
          event.preventDefault();
          commit(activeOption ? activeOption.name : text);
        }
        break;
      case ',':
        event.preventDefault();
        commit(text);
        break;
      case 'Backspace':
        if (text === '' && value.length > 0) {
          onChange(value.slice(0, -1));
        }
        break;
      case 'Escape':
        if (expanded) {
          // Close only the list; the surrounding dialog or page stays.
          event.stopPropagation();
          setOpen(false);
        }
        break;
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="font-medium">
        {label}
      </label>
      <p id={hintId} className="text-sm text-text-muted">
        {de.tags.input.hint}
      </p>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label={label}>
          {value.map((name) => (
            <li
              key={name}
              className="inline-flex items-center rounded-full bg-accent-subtle pl-3 text-sm"
            >
              {name}
              <button
                type="button"
                className="inline-flex size-11 items-center justify-center rounded-full text-text-muted hover:text-text"
                aria-label={de.tags.input.remove(name)}
                onClick={() => {
                  onChange(value.filter((entry) => entry !== name));
                }}
              >
                <CloseIcon />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-describedby={hintId}
          {...(activeOption && { 'aria-activedescendant': `${id}-option-${activeOption.id}` })}
          className={cn(CONTROL_CLASSES, 'min-h-11')}
          placeholder={de.tags.input.placeholder}
          maxLength={TAG_NAME_MAX_LENGTH}
          autoComplete="off"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => {
            setOpen(true);
          }}
          onBlur={() => {
            setOpen(false);
            // Typed but not confirmed text is kept as a tag rather than silently lost.
            if (text.trim()) {
              commit(text);
            }
          }}
          onKeyDown={onKeyDown}
        />
        <ul
          id={listId}
          role="listbox"
          aria-label={de.tags.input.suggestions}
          className={cn(
            'absolute inset-x-0 top-full z-10 mt-1 max-h-64 overflow-y-auto rounded-md border border-border bg-surface shadow-lg',
            !expanded && 'hidden',
          )}
        >
          {suggestions.map((tag, index) => (
            <li
              key={tag.id}
              id={`${id}-option-${tag.id}`}
              role="option"
              aria-selected={index === active}
              className={cn(
                'flex min-h-11 cursor-pointer items-center px-3',
                index === active ? 'bg-accent-subtle' : 'hover:bg-surface-muted',
              )}
              // mousedown instead of click: the input must not lose focus (and commit) first.
              onMouseDown={(event) => {
                event.preventDefault();
                commit(tag.name);
              }}
            >
              {tag.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
