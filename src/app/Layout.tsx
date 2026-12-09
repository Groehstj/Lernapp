import { NavLink, Outlet } from 'react-router';
import { de } from '../shared/i18n/de';
import { PATHS } from './paths';

const NAV_ITEMS = [
  { to: PATHS.start, label: de.nav.start },
  { to: PATHS.decks, label: de.nav.decks },
  { to: PATHS.aiCards, label: de.nav.aiCards },
  { to: PATHS.settings, label: de.nav.settings },
] as const;

export function Layout() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <span className="app-name">{de.app.name}</span>
      </header>
      <nav className="app-nav" aria-label={de.nav.label}>
        <ul>
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              {/* `end` keeps "Start" from being marked active on every sub-route. */}
              <NavLink to={item.to} end={item.to === PATHS.start}>
                {item.label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
