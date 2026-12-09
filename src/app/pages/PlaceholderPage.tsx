interface PlaceholderPageProps {
  texts: { title: string; placeholder: string };
}

/** Temporary page for areas that are built in later roadmap phases. */
export function PlaceholderPage({ texts }: PlaceholderPageProps) {
  return (
    <section aria-labelledby="page-title">
      <h1 id="page-title">{texts.title}</h1>
      <p>{texts.placeholder}</p>
    </section>
  );
}
