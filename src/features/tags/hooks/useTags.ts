import { useLiveQuery } from 'dexie-react-hooks';
import { tagRepository } from '../../../data/repositories/tagRepository';
import type { Tag } from '../../../data/schemas';

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });

/** All tags sorted by name, live; undefined while loading. */
export function useTags(): Tag[] | undefined {
  return useLiveQuery(async () =>
    (await tagRepository.getAll()).sort((a, b) => collator.compare(a.name, b.name)),
  );
}

/** Number of cards per tag id, live. */
export function useTagUsageCounts(): Map<string, number> | undefined {
  return useLiveQuery(() => tagRepository.getUsageCounts());
}

/** Tag use cases for the UI (F-TAG-03); supplies the current time. */
export const tagService = {
  rename: (id: string, name: string): Promise<Tag> => tagRepository.rename(id, name, Date.now()),
  merge: (sourceId: string, targetId: string): Promise<void> =>
    tagRepository.merge(sourceId, targetId, Date.now()),
  remove: (id: string): Promise<void> => tagRepository.remove(id, Date.now()),
};
