import { lazy, type ComponentType } from 'react';
import type { RouteObject } from 'react-router';
import { de } from '../shared/i18n/de';
import { Layout, type RouteHandle } from './Layout';
import { NotFoundPage } from './pages/NotFoundPage';
import { StartPage } from './pages/StartPage';
import { PATHS } from './paths';
import { RouteErrorBoundary } from './RouteErrorBoundary';

/**
 * NF-PERF-02: only the start page is in the first bundle; every other page is a chunk of its own
 * that the service worker precaches (offline stays intact) and the layout's Suspense waits for.
 * A chunk that fails to load reaches the area's error boundary like any other render error.
 */
function lazyPage<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  return lazy(async () => ({ default: (await load())[name] }));
}

const CardEditorPage = lazyPage(() => import('../features/cards/CardEditorPage'), 'CardEditorPage');
const StatisticsPage = lazyPage(
  () => import('../features/dashboard/StatisticsPage'),
  'StatisticsPage',
);
const DeckDetailPage = lazyPage(() => import('../features/decks/DeckDetailPage'), 'DeckDetailPage');
const DocumentPage = lazyPage(() => import('../features/documents/DocumentPage'), 'DocumentPage');
const DecksPage = lazyPage(() => import('../features/decks/DecksPage'), 'DecksPage');
const SearchPage = lazyPage(() => import('../features/search/SearchPage'), 'SearchPage');
const SettingsPage = lazyPage(() => import('../features/settings/SettingsPage'), 'SettingsPage');
const StudyPage = lazyPage(() => import('../features/study/StudyPage'), 'StudyPage');
const TagsPage = lazyPage(() => import('../features/tags/TagsPage'), 'TagsPage');
const AiCardsPage = lazyPage(() => import('../features/ai-import/AiCardsPage'), 'AiCardsPage');

/**
 * Every main area gets its own error boundary (ARCHITECTURE.md §9) so a crash in one
 * area keeps the navigation usable and the other areas reachable. The title goes to the
 * header and the document title via the route handle.
 */
function areaRoute(
  area: string,
  title: string,
  route: RouteObject,
  options: Omit<RouteHandle, 'title'> = {},
): RouteObject {
  const handle: RouteHandle = { title, ...options };
  return { ...route, handle, errorElement: <RouteErrorBoundary area={area} /> };
}

export const routes: RouteObject[] = [
  {
    path: PATHS.start,
    element: <Layout />,
    // Last line of defence if the layout itself fails.
    errorElement: <RouteErrorBoundary area="root" />,
    children: [
      areaRoute('start', de.pages.start.title, {
        index: true,
        element: <StartPage />,
      }),
      areaRoute('decks', de.pages.decks.title, {
        path: PATHS.decks,
        element: <DecksPage />,
      }),
      areaRoute('deck', de.pages.deck.title, {
        path: PATHS.deck,
        element: <DeckDetailPage />,
      }),
      areaRoute(
        'cardEditor',
        de.pages.newCard.title,
        { path: PATHS.newCard, element: <CardEditorPage /> },
        { hideBottomNav: true },
      ),
      areaRoute(
        'cardEditor',
        de.pages.editCard.title,
        { path: PATHS.card, element: <CardEditorPage /> },
        { hideBottomNav: true },
      ),
      areaRoute('tags', de.pages.tags.title, { path: PATHS.tags, element: <TagsPage /> }),
      areaRoute('aiCards', de.pages.aiCards.title, {
        path: PATHS.aiCards,
        element: <AiCardsPage />,
      }),
      areaRoute('document', de.pages.document.title, {
        path: PATHS.document,
        element: <DocumentPage />,
      }),
      areaRoute('search', de.pages.search.title, {
        path: PATHS.search,
        element: <SearchPage />,
      }),
      areaRoute('statistics', de.pages.statistics.title, {
        path: PATHS.statistics,
        element: <StatisticsPage />,
      }),
      areaRoute('settings', de.pages.settings.title, {
        path: PATHS.settings,
        element: <SettingsPage />,
      }),
      areaRoute(
        'study',
        de.study.pageTitle,
        { path: PATHS.study, element: <StudyPage /> },
        { hideBottomNav: true },
      ),
      areaRoute('notFound', de.pages.notFound.title, { path: '*', element: <NotFoundPage /> }),
    ],
  },
];
