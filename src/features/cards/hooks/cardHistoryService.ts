import { studyRepository } from '../../../data/repositories/studyRepository';

/** Learning history of one card (F-HIST-02) and resetting it (F-CARD-13); supplies the time. */
export const cardHistoryService = {
  reviewsOf: (cardId: string) => studyRepository.reviewsOfCard(cardId),
  resetProgress: (cardId: string) => studyRepository.resetProgress([cardId], Date.now()),
};
