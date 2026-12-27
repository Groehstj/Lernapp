import { Link } from 'react-router';
import { documentPath } from '../../../app/paths';
import { de } from '../../../shared/i18n/de';
import { formatBytes } from '../../../shared/i18n/format';
import { buttonClasses, Card, List, ListItem } from '../../../shared/ui';
import { useDocuments } from '../hooks/useDocuments';

const texts = de.documents;

/** F-AI-12: the stored source PDFs on the AI cards page (DESIGN.md §8). */
export function DocumentList() {
  const documents = useDocuments();
  if (!documents) {
    return null;
  }
  return (
    <Card>
      <section aria-labelledby="documents-title" className="flex flex-col gap-3">
        <h2 id="documents-title" className="text-lg font-semibold">
          {texts.listTitle}
        </h2>
        {documents.length === 0 ? (
          <p className="text-text-muted">{texts.listEmpty}</p>
        ) : (
          <List>
            {documents.map((document) => (
              <ListItem key={document.id} className="flex flex-wrap items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-words">{document.title}</p>
                  <p className="text-sm text-text-muted">
                    {texts.details(document.pageCount, formatBytes(document.sizeBytes))}
                  </p>
                </div>
                <Link
                  className={buttonClasses('secondary')}
                  to={documentPath(document.id)}
                  aria-label={`${document.title} ${texts.open}`}
                >
                  {texts.open}
                </Link>
              </ListItem>
            ))}
          </List>
        )}
      </section>
    </Card>
  );
}
