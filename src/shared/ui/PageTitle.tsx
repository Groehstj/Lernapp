import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

interface PageTitleState {
  title: string | undefined;
  setTitle: (title: string | undefined) => void;
}

const PageTitleContext = createContext<PageTitleState | null>(null);

/**
 * Lets a page replace the static route title with a data-dependent one (e.g. the deck name), so
 * the header h1 stays the single page heading (DESIGN.md §11.1).
 */
export function PageTitleProvider({ children }: { children: ReactNode }) {
  const [title, setTitle] = useState<string | undefined>();
  return (
    <PageTitleContext.Provider value={{ title, setTitle }}>{children}</PageTitleContext.Provider>
  );
}

/** The title set by the current page, if any. */
export function usePageTitleValue(): string | undefined {
  return useContext(PageTitleContext)?.title;
}

/** Sets the header title while the calling page is mounted; undefined keeps the route title. */
export function usePageTitleOverride(title: string | undefined): void {
  const setTitle = useContext(PageTitleContext)?.setTitle;
  useEffect(() => {
    setTitle?.(title);
    return () => {
      setTitle?.(undefined);
    };
  }, [setTitle, title]);
}
