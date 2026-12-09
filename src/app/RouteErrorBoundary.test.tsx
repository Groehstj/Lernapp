import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { logger } from '../shared/lib/logger';
import { de } from '../shared/i18n/de';
import { Layout } from './Layout';
import { RouteErrorBoundary } from './RouteErrorBoundary';

function Exploding(): never {
  throw new Error('boom');
}

describe('RouteErrorBoundary', () => {
  beforeEach(() => {
    // React reports caught render errors via console.error; silence it to keep test output clean.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows a German fallback, logs the error and keeps the navigation usable', async () => {
    const logError = vi.spyOn(logger, 'error').mockImplementation(() => undefined);
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: <Layout />,
          children: [
            {
              index: true,
              element: <Exploding />,
              errorElement: <RouteErrorBoundary area="start" />,
            },
          ],
        },
      ],
      { initialEntries: ['/'] },
    );

    render(<RouterProvider router={router} />);

    expect(await screen.findByRole('alert')).toHaveTextContent(de.errors.boundaryTitle);
    expect(screen.getByText(de.errors.boundaryMessage)).toBeVisible();
    expect(screen.getByRole('button', { name: de.errors.reload })).toBeVisible();
    expect(screen.getByRole('navigation', { name: de.nav.label })).toBeVisible();
    expect(logError).toHaveBeenCalledWith(
      'Route area failed to render',
      expect.objectContaining({ area: 'start', kind: 'error', name: 'Error', message: 'boom' }),
    );
  });
});
