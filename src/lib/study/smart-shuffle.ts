import type { ProgressStore } from "../storage/progress";

export function smartShuffleItems<Item>(items: Item[], cards: ProgressStore["cards"], getKey: (item: Item) => string) {
  const now = Date.now();
  return items
    .map((item) => {
      const card = cards[getKey(item)];
      const isDue = Boolean(card?.nextReview && new Date(card.nextReview).getTime() <= now);
      const missedRate = card ? card.incorrect / (card.correct + 1) : 0;
      const priority = (card?.difficult ? 10 : 0) + missedRate * 4 + (isDue ? 3 : 0);
      return { item, rank: priority + Math.random() * 0.8 };
    })
    .sort((a, b) => b.rank - a.rank)
    .map(({ item }) => item);
}
