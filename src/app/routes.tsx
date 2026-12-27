import type { RouteObject } from 'react-router';
import { CardEditorPage } from '../features/cards/CardEditorPage';
import { StatisticsPage } from '../features/dashboard/StatisticsPage';
import { DeckDetailPage } from '../features/decks/DeckDetailPage';
import { DocumentPage } from '../features/documents/DocumentPage';
import { DecksPage } from '../features/decks/DecksPage';
import { SearchPage } from '../features/search/SearchPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { StudyPage } from '../features/study/StudyPage';
import { TagsPage } from '../features/tags/TagsPage';
import { de } from '../shared/i18n/de';
import { Layout, type RouteHandle } from './Layout';
import { NotFoundPage } from './pages/NotFoundPage';
import { AiCardsPage } from '../features/ai-import/AiCardsPage';
import { StartPage } from './pages/StartPage';
import { PATHS } from './paths';
import { RouteErrorBoundary } from './RouteErrorBoundary';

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
