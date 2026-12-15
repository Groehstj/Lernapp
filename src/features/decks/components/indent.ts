import type { CSSProperties } from 'react';

/** DESIGN.md F-DECK-02: deeper levels stay usable by capping the visual indentation at 4 levels. */
const MAX_VISUAL_DEPTH = 4;
const INDENT_REM = 1;

export function indentStyle(depth: number): CSSProperties {
  return {
    paddingInlineStart: `${String(0.75 + Math.min(depth, MAX_VISUAL_DEPTH) * INDENT_REM)}rem`,
  };
}
