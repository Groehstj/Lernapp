import { Suspense, useEffect, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useMatches, useNavigate } from 'react-router';
import { de } from '../shared/i18n/de';
import { SidebarDeckTree } from '../features/decks/components/SidebarDeckTree';
import {
  cn,
  DecksIcon,
  HomeIcon,
  PageTitleProvider,
  SearchIcon,
  SettingsIcon,
  SparkIcon,
  usePageTitleValue,
} from '../shared/ui';
import { PATHS } from './paths';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: PATHS.start, label: de.nav.start, icon: <HomeIcon /> },
  { to: PATHS.decks, label: de.nav.decks, icon: <DecksIcon /> },
  { to: PATHS.aiCards, label: de.nav.aiCards, icon: <SparkIcon /> },
  { to: PATHS.settings, label: de.nav.settings, icon: <SettingsIcon /> },
];

/** Route `handle` carrying the screen title (DESIGN.md §11.1: every screen has one). */
export interface RouteHandle {
  title: string;
  /** Full-screen pages such as the card editor hide the bottom navigation on phones (§11.1). */
  hideBottomNav?: boolean;
}

function isRouteHandle(handle: unknown): handle is RouteHandle {
  return typeof handle === 'object' && handle !== null && 'title' in handle;
}

/** Handle of the deepest matched route that declares one. */
function useRouteHandle(): RouteHandle | undefined {
  const matches = useMatches();
  return matches
    .map((match) => match.handle)
    .filter(isRouteHandle)
    .at(-1);
}

/** Ctrl/Cmd+K opens the search from anywhere (DESIGN.md §11.1). */
function useSearchShortcut(): void {
  const navigate = useNavigate();
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        void navigate(PATHS.search);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [navigate]);
}

function MainNavigation() {
  return (
    <nav aria-label={de.nav.label}>
      <ul className="grid grid-cols-4 md:flex md:flex-col md:gap-1 md:px-3">
        {NAV_ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              // `end` keeps "Start" from being marked active on every sub-route.
              end={item.to === PATHS.start}
              className={({ isActive }) =>
                cn(
                  'flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs',
                  'md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-md md:px-3 md:text-base',
                  isActive
                    ? 'font-semibold text-accent md:bg-accent-subtle'
                    : 'text-text-muted hover:text-text md:hover:bg-surface-muted',
                )
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * App frame (DESIGN.md §11.1). One navigation element that is a bottom bar below 768 px and a
 * sidebar from 768 px, so there is never a second, hidden copy for screen readers.
 */
export function Layout() {
  return (
    <PageTitleProvider>
      <LayoutFrame />
    </PageTitleProvider>
  );
}

function LayoutFrame() {
  const handle = useRouteHandle();
  const title = usePageTitleValue() ?? handle?.title ?? de.app.name;
  const hideBottomNav = handle?.hideBottomNav === true;
  useSearchShortcut();

  useEffect(() => {
    document.title = title === de.app.name ? title : `${title} – ${de.app.name}`;
  }, [title]);

  return (
    <div className="min-h-dvh md:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:p-3"
      >
        {de.app.skipToContent}
      </a>
      <aside
        className={cn(
          'fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)]',
          'md:sticky md:top-0 md:order-first md:flex md:h-dvh md:w-60 md:shrink-0 md:flex-col md:border-t-0 md:border-r md:pb-0',
          hideBottomNav && 'hidden',
        )}
      >
        <p className="hidden px-6 py-5 text-lg font-bold md:block">{de.app.name}</p>
        <MainNavigation />
        <SidebarDeckTree />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-border bg-bg/95 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="mx-auto flex h-14 w-full max-w-[960px] items-center justify-between gap-4 px-4">
            <h1 className="truncate text-xl font-semibold">{title}</h1>
            <Link
              to={PATHS.search}
              aria-label={de.nav.search}
              title={de.nav.search}
              className="inline-flex size-11 items-center justify-center rounded-md text-text-muted hover:bg-surface-muted hover:text-text"
            >
              <SearchIcon />
            </Link>
          </div>
        </header>
        {/* Bottom padding keeps content clear of the fixed bottom navigation on phones. */}
        <main
          id="main"
          tabIndex={-1}
          className={cn(
            'mx-auto w-full max-w-[960px] flex-1 px-4 pt-4 outline-none md:pb-8',
            hideBottomNav ? 'pb-8' : 'pb-28',
          )}
        >
          <Suspense fallback={<p className="text-text-muted">{de.ui.loading}</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
  );
}
