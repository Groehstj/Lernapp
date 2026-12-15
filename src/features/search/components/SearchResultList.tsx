import { useState } from 'react';
import { Link } from 'react-router';
import { cardPath } from '../../../app/paths';
import type { Deck } from '../../../data/schemas';
import { formatDeckPath } from '../../../domain/decks/deckTree';
import { snippetField, type SearchDocument } from '../../../domain/search/searchCards';
import { createSnippet, type SnippetSegment } from '../../../domain/search/snippet';
import { de } from '../../../shared/i18n/de';
import { Button } from '../../../shared/ui';

const PAGE_SIZE = 50;
const TITLE_RADIUS = 40;

function Highlighted({ segments }: { segments: readonly SnippetSegment[] }) {
  return segments.map((segment, index) =>
    segment.highlight ? (
      <mark key={index} className="rounded-sm bg-accent-subtle px-0.5 text-text">
        {segment.text}
      </mark>
    ) : (
      <span key={index}>{segment.text}</span>
    ),
  );
}

function SearchResult({
  document,
  terms,
  decks,
}: {
  document: SearchDocument;
  terms: readonly string[];
  decks: readonly Deck[];
}) {
  const field = snippetField(document, terms);
  return (
    <li>
      <Link
        to={cardPath(document.cardId)}
        className="flex min-h-11 flex-col gap-1 px-4 py-3 hover:bg-surface-muted"
      >
        <span className="font-medium">
          <Highlighted segments={createSnippet(document.texts.front, terms, TITLE_RADIUS)} />
        </span>
        {field !== 'front' && (
          <span className="text-sm">
            <Highlighted segments={createSnippet(document.texts[field], terms)} />
          </span>
        )}
        <span className="text-xs text-text-muted">{formatDeckPath(decks, document.deckId)}</span>
      </Link>
    </li>
  );
}

interface SearchResultListProps {
  results: readonly SearchDocument[];
  terms: readonly string[];
  decks: readonly Deck[];
}

/**
 * F-SRCH-03: hits with an excerpt and the matched text marked; tapping opens the card. Excerpts
 * are computed only for the rendered page of results.
 */
export function SearchResultList({ results, terms, decks }: SearchResultListProps) {
  const [visible, setVisible] = useState(PAGE_SIZE);
  return (
    <>
      <ul
        aria-label={de.search.results}
        className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface"
      >
        {results.slice(0, visible).map((document) => (
          <SearchResult key={document.cardId} document={document} terms={terms} decks={decks} />
        ))}
      </ul>
      {results.length > visible && (
        <Button
          variant="secondary"
          onClick={() => {
            setVisible((count) => count + PAGE_SIZE);
          }}
        >
          {de.search.showMore}
        </Button>
      )}
    </>
  );
}
