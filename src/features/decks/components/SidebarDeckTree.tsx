import { NavLink } from 'react-router';
import { deckPath } from '../../../app/paths';
import type { DeckNode } from '../../../domain/decks/deckTree';
import { de } from '../../../shared/i18n/de';
import { cn } from '../../../shared/ui';
import { useMediaQuery } from '../../../shared/hooks/useMediaQuery';
import { useDeckTree } from '../hooks/useDecks';
import { indentStyle } from './indent';

function SidebarNodes({ nodes }: { nodes: readonly DeckNode[] }) {
  return (
    <ul>
      {nodes.map((node) => (
        <li key={node.deck.id}>
          <NavLink
            to={deckPath(node.deck.id)}
            style={indentStyle(node.depth)}
            className={({ isActive }) =>
              cn(
                'flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-sm',
                isActive
                  ? 'bg-accent-subtle font-semibold text-accent'
                  : 'text-text-muted hover:bg-surface-muted hover:text-text',
              )
            }
          >
            <span className="truncate">{node.deck.name}</span>
            {node.counts.due > 0 && (
              <span className="shrink-0 text-xs" aria-hidden="true">
                {node.counts.due}
              </span>
            )}
          </NavLink>
          {node.children.length > 0 && <SidebarNodes nodes={node.children} />}
        </li>
      ))}
    </ul>
  );
}

/** The md breakpoint of the layout, from which the sidebar is shown (DESIGN.md §11.1). */
const WIDE_SCREEN = '(min-width: 768px)';

/** Deck tree below the navigation on wide screens (DESIGN.md §11.1); phones use the Decks page. */
export function SidebarDeckTree() {
  // Hidden by CSS alone, the tree would still recount all cards after every rating on phones.
  return useMediaQuery(WIDE_SCREEN) ? <DeckTreeNavigation /> : null;
}

function DeckTreeNavigation() {
  const data = useDeckTree();
  if (!data || data.tree.length === 0) {
    return null;
  }
  return (
    <nav
      aria-label={de.decks.sidebarLabel}
      className="hidden min-h-0 flex-1 overflow-y-auto border-t border-border px-3 py-3 md:block"
    >
      <SidebarNodes nodes={data.tree} />
    </nav>
  );
}
