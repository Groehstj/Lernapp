import { Link } from 'react-router';
import { de } from '../../shared/i18n/de';
import { PATHS } from '../paths';

export function NotFoundPage() {
  const texts = de.pages.notFound;
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">{texts.title}</h1>
      <p>{texts.message}</p>
      <Link to={PATHS.start}>{texts.backToStart}</Link>
    </section>
  );
}
