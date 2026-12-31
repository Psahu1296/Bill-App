import { useCallback, useState } from "react";
import type { Dish, DishVariant } from "../../../types";
import type { AmbiguousItem, ResolvedItem, VoiceParseResult } from "./useVoiceRecorder";

export interface ConfirmedItem extends ResolvedItem {
  /** `${dish._id}_${variant.size}` */
  key: string;
}

const toKey = (dish: Dish, variant: DishVariant) => `${dish._id}_${variant.size}`;

const defaultVariant = (dish: Dish): DishVariant =>
  dish.variants.find((v) => v.size === "Full") ??
  dish.variants.find((v) => v.size === "Regular") ??
  dish.variants[0];

/** What was heard, as it is being corrected. `heard` is false until a recording has been read. */
export function useVoiceReview() {
  const [heard, setHeard] = useState(false);
  const [confirmed, setConfirmed] = useState<ConfirmedItem[]>([]);
  const [ambiguous, setAmbiguous] = useState<AmbiguousItem[]>([]);
  const [unmatched, setUnmatched] = useState<string[]>([]);

  const load = useCallback((result: VoiceParseResult) => {
    setConfirmed(result.resolved.map((r) => ({ ...r, key: toKey(r.dish, r.variant) })));
    setAmbiguous(result.ambiguous);
    setUnmatched(result.unmatched);
    setHeard(true);
  }, []);

  const reset = () => {
    setHeard(false);
    setConfirmed([]);
    setAmbiguous([]);
    setUnmatched([]);
  };

  const changeQty = (key: string, delta: number) =>
    setConfirmed((prev) =>
      prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i)).filter((i) => i.quantity > 0),
    );

  const changeVariant = (oldKey: string, dish: Dish, variant: DishVariant) => {
    const newKey = toKey(dish, variant);
    if (newKey === oldKey) return;
    setConfirmed((prev) => {
      const current = prev.find((i) => i.key === oldKey);
      if (!current) return prev;
      // Two lines of one size become one.
      if (prev.some((i) => i.key === newKey)) {
        return prev
          .map((i) => (i.key === newKey ? { ...i, quantity: i.quantity + current.quantity } : i))
          .filter((i) => i.key !== oldKey);
      }
      return prev.map((i) => (i.key === oldKey ? { ...i, key: newKey, variant } : i));
    });
  };

  const pickCandidate = (item: AmbiguousItem, dish: Dish) => {
    const variant = defaultVariant(dish);
    const key = toKey(dish, variant);
    setConfirmed((prev) =>
      prev.some((i) => i.key === key)
        ? prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + item.quantity } : i))
        : [...prev, { key, dish, variant, quantity: item.quantity }],
    );
    setAmbiguous((prev) => prev.filter((a) => a.query !== item.query));
  };

  const dismissUnmatched = (phrase: string) => setUnmatched((prev) => prev.filter((u) => u !== phrase));

  return { heard, confirmed, ambiguous, unmatched, load, reset, changeQty, changeVariant, pickCandidate, dismissUnmatched };
}

export type VoiceReviewState = ReturnType<typeof useVoiceReview>;
