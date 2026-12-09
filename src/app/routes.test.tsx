import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { de } from '../shared/i18n/de';
import { PATHS } from './paths';
import { routes } from './routes';

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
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
    [PATHS.settings, de.pages.settings.title],
  ])('renders the placeholder page for %s', (path, title) => {
    renderAt(path);

    expect(screen.getByRole('heading', { level: 1, name: title })).toBeVisible();
  });

  it('navigates between areas via the navigation and marks the active link', async () => {
    const user = userEvent.setup();
    const router = renderAt(PATHS.start);

    await user.click(screen.getByRole('link', { name: de.nav.decks }));

    expect(router.state.location.pathname).toBe(PATHS.decks);
    expect(screen.getByRole('heading', { level: 1, name: de.pages.decks.title })).toBeVisible();
    expect(screen.getByRole('link', { name: de.nav.decks })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: de.nav.start })).not.toHaveAttribute('aria-current');
  });

  it('shows a not-found page for unknown paths', () => {
    renderAt('/gibt-es-nicht');

    expect(screen.getByRole('heading', { level: 1, name: de.pages.notFound.title })).toBeVisible();
    expect(screen.getByRole('link', { name: de.pages.notFound.backToStart })).toBeVisible();
  });
});
