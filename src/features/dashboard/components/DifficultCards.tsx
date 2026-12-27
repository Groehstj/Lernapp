import { Link } from 'react-router';
import { cardPath, studyPath } from '../../../app/paths';
import { de } from '../../../shared/i18n/de';
import { formatDecimal } from '../../../shared/i18n/format';
import { buttonClasses, List, ListItem } from '../../../shared/ui';
import type { DifficultCard } from '../hooks/statsService';

const texts = de.statistics;

/** F-DASH-07: the hardest cards, each editable, and all of them as a study session. */
export function DifficultCards({
  cards,
  deckId,
}: {
  cards: readonly DifficultCard[];
  deckId: string | null;
}) {
  if (cards.length === 0) {
    return <p className="text-text-muted">{texts.difficultEmpty}</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      <div>
        <Link to={studyPath(deckId, [], { difficult: true })} className={buttonClasses()}>
          {texts.studyDifficult}
        </Link>
      </div>
      <List>
        {cards.map((card) => (
          <ListItem key={card.id} className="justify-between">
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{card.front}</span>
              <span className="text-xs text-text-muted">
                {card.deckPath} · {texts.lapses(card.lapses)} ·{' '}
                {texts.difficulty(formatDecimal(card.difficulty))}
              </span>
            </div>
            <Link
              to={cardPath(card.id)}
              className={buttonClasses('secondary')}
              aria-label={texts.editCard(card.front)}
            >
              {texts.edit}
            </Link>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
