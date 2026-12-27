import { useLiveQuery } from 'dexie-react-hooks';
import { statsService, type DashboardData, type StatisticsData } from './statsService';

/** Live dashboard numbers (F-DASH-01..04); undefined while loading. */
export function useDashboard(): DashboardData | undefined {
  return useLiveQuery(() => statsService.dashboard(), []);
}

/**
 * Live statistics of one deck with its subdecks or all decks (F-DASH-08). The deck travels with
 * the result so a switch never shows the previous deck's numbers under the new choice.
 */
export function useStatistics(
  deckId: string | null,
): { deckId: string | null; data: StatisticsData } | undefined {
  const result = useLiveQuery(
    async () => ({ deckId, data: await statsService.statistics(deckId) }),
    [deckId],
  );
  return result?.deckId === deckId ? result : undefined;
}
