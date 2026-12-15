import { EmptyState } from '../../shared/ui';

interface PlaceholderPageProps {
  texts: { title: string; placeholder: string };
}

/** Temporary page for areas that are built in later roadmap phases; the title is in the header. */
export function PlaceholderPage({ texts }: PlaceholderPageProps) {
  return <EmptyState title={texts.title} description={texts.placeholder} />;
}
