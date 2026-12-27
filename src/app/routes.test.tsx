import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { de } from '../shared/i18n/de';
import { ToastProvider } from '../shared/ui';
import { PATHS } from './paths';
import { routes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <ToastProvider>
      <RouterProvider router={router} />
    </ToastProvider>,
  );
  return router;
}

describe('app routes', () => {
  it('renders the start page with the main navigation', () => {
    renderAt(PATHS.start);

    expect(screen.getByRole('heading', { level: 1, name: de.pages.start.title })).toBeVisible();
    const nav = screen.getByRole('navigation', { name: de.nav.label });
    for (const label of [de.nav.start, de.nav.decks, de.nav.aiCards, de.nav.settings]) {
      expect(nav).toContainElement(screen.getByRole('link', { name: label }));
    }
  });

  it.each([
    [PATHS.decks, de.pages.decks.title],
    [PATHS.aiCards, de.pages.aiCards.title],
    [PATHS.search, de.pages.search.title],
    [PATHS.settings, de.pages.settings.title],
  ])('renders %s with its title in the header and the document title', (path, title) => {
    renderAt(path);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeVisible();
    expect(document.title).toBe(`${title} – ${de.app.name}`);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('navigates between areas via the navigation and marks the active link', async () => {
    const user = userEvent.setup();
    const router = renderAt(PATHS.start);

    await user.click(screen.getByRole('link', { name: de.nav.decks }));

    expect(router.state.location.pathname).toBe(PATHS.decks);
    // Pages are loaded on demand (NF-PERF-02); the previous page stays until the chunk is there.
    expect(
      await screen.findByRole('heading', { level: 1, name: de.pages.decks.title }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: de.nav.decks })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: de.nav.start })).not.toHaveAttribute('aria-current');
  });

  it('search is reachable from the header and via Ctrl+K', async () => {
    const user = userEvent.setup();
    const router = renderAt(PATHS.decks);

    await user.keyboard('{Control>}k{/Control}');
    expect(router.state.location.pathname).toBe(PATHS.search);

    await user.click(screen.getByRole('link', { name: de.nav.start }));
    await user.click(screen.getByRole('link', { name: de.nav.search }));
    expect(router.state.location.pathname).toBe(PATHS.search);
  });

  it('offers a skip link to the main content', () => {
    renderAt(PATHS.start);

    expect(screen.getByRole('link', { name: de.app.skipToContent })).toHaveAttribute(
      'href',
      '#main',
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
  });

  it('shows a not-found page for unknown paths', () => {
    renderAt('/gibt-es-nicht');

    expect(screen.getByRole('heading', { level: 1, name: de.pages.notFound.title })).toBeVisible();
    expect(screen.getByRole('link', { name: de.pages.notFound.backToStart })).toBeVisible();
  });
});
