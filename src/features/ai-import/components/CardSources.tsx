import { de } from '../../../shared/i18n/de';
import { useCardSources } from '../hooks/useAiImport';
import { SourceLine } from './SourceLine';

const texts = de.aiImport;

/** F-AI-09: "KI-erstellt" and the source under the back of an AI card; nothing for other cards. */
export function CardSources({ cardId }: { cardId: string }) {
  const sources = useCardSources(cardId);
  if (!sources || sources.length === 0) {
    return null;
  }
  return (
    <section aria-label={texts.sourceTitle} className="flex flex-col gap-2">
      <p className="text-xs font-medium tracking-wide text-text-muted uppercase">
        {texts.aiCreated} · {texts.sourceTitle}
      </p>
      {sources.map((source) => (
        <SourceLine
          key={source.id}
          documentTitle={source.documentTitle}
          pageStart={source.pageStart}
          pageEnd={source.pageEnd}
          topic={source.topic}
          quote={source.quote}
          pageLabel={source.pageLabel}
          verified={source.verified}
        />
      ))}
    </section>
  );
}
