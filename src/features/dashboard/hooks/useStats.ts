import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import { DEFAULT_DAY_START_HOUR } from '../../../data/schemas';
import { getNextStudyDayStart } from '../../../shared/lib/time';
import { useSettings } from '../../settings/hooks/useSettings';
import { statsService, type DashboardData, type StatisticsData } from './statsService';

/** Slack after the day boundary so the new study day has surely begun. */
const DAY_CHANGE_SLACK_MS = 1000;

/**
 * Live queries only rerun when data changes; a page left open over the day boundary would keep
 * showing yesterday's "today". The counter goes up whenever a new study day starts (F-GOAL-02).
 */
function useStudyDayCounter(): number {
  const dayStartHour = useSettings()?.dayStartHour ?? DEFAULT_DAY_START_HOUR;
  const [day, setDay] = useState(0);
  useEffect(() => {
    const delay = getNextStudyDayStart(Date.now(), dayStartHour) - Date.now();
    const timer = window.setTimeout(() => {
      setDay((value) => value + 1);
    }, delay + DAY_CHANGE_SLACK_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [dayStartHour, day]);
  return day;
}

/** Live dashboard numbers (F-DASH-01..04); undefined while loading. */
export function useDashboard(): DashboardData | undefined {
  const day = useStudyDayCounter();
  return useLiveQuery(() => statsService.dashboard(), [day]);
}

/**
 * Live statistics of one deck with its subdecks or all decks (F-DASH-08). The deck travels with
 * the result so a switch never shows the previous deck's numbers under the new choice.
 */
export function useStatistics(
  deckId: string | null,
): { deckId: string | null; data: StatisticsData } | undefined {
  const day = useStudyDayCounter();
  const result = useLiveQuery(
    async () => ({ deckId, data: await statsService.statistics(deckId) }),
    [deckId, day],
  );
  return result?.deckId === deckId ? result : undefined;
}
