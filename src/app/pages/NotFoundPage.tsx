import { Link } from 'react-router';
import { de } from '../../shared/i18n/de';
import { buttonClasses } from '../../shared/ui';
import { PATHS } from '../paths';

export function NotFoundPage() {
  const texts = de.pages.notFound;
  return (
    <div className="flex flex-col items-start gap-4">
      <p>{texts.message}</p>
      <Link to={PATHS.start} className={buttonClasses('secondary')}>
        {texts.backToStart}
      </Link>
    </div>
  );
}
