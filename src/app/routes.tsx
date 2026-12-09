import type { RouteObject } from 'react-router';
import { de } from '../shared/i18n/de';
import { Layout } from './Layout';
import { NotFoundPage } from './pages/NotFoundPage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { PATHS } from './paths';
import { RouteErrorBoundary } from './RouteErrorBoundary';

/**
 * Every main area gets its own error boundary (ARCHITECTURE.md §9) so a crash in one
 * area keeps the navigation usable and the other areas reachable.
 */
function areaRoute(area: string, route: RouteObject): RouteObject {
  return { ...route, errorElement: <RouteErrorBoundary area={area} /> };
}

export const routes: RouteObject[] = [
  {
    path: PATHS.start,
    element: <Layout />,
    // Last line of defence if the layout itself fails.
    errorElement: <RouteErrorBoundary area="root" />,
    children: [
      areaRoute('start', {
        index: true,
        element: <PlaceholderPage texts={de.pages.start} />,
      }),
      areaRoute('decks', {
        path: PATHS.decks,
        element: <PlaceholderPage texts={de.pages.decks} />,
      }),
      areaRoute('aiCards', {
        path: PATHS.aiCards,
        element: <PlaceholderPage texts={de.pages.aiCards} />,
      }),
      areaRoute('settings', {
        path: PATHS.settings,
        element: <PlaceholderPage texts={de.pages.settings} />,
      }),
      areaRoute('notFound', { path: '*', element: <NotFoundPage /> }),
    ],
  },
];
