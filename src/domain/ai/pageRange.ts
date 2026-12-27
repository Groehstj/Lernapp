const RANGE = /(\d+)\s*[-–—]\s*(\d+)/;

/**
 * F-AI-13: the following section of the same length, e.g. "31-58" → "59-86". Free text such as
 * "Kapitel 3" has no follow-up the app could know; then null and the user types it.
 */
export function nextPageRange(pageRange: string): string | null {
  const match = RANGE.exec(pageRange);
  if (match?.[1] === undefined || match[2] === undefined) {
    return null;
  }
  const start = Number(match[1]);
  const end = Number(match[2]);
  if (end < start) {
    return null;
  }
  return `${String(end + 1)}-${String(end + 1 + end - start)}`;
}
