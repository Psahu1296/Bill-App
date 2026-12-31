import React from "react";
import type { Dish, DishVariant } from "../../types";

interface Props {
  dish: Dish;
  /** Cart counts in `dish.variants` order, comma-joined: a primitive keeps the memo working. */
  counts: string;
  highlighted: boolean;
  onAdd: (dish: Dish, variant: DishVariant, qty: number) => void;
}

const DishTile: React.FC<Props> = ({ dish, counts, highlighted, onAdd }) => {
  const isNonVeg = dish.type === "non-veg";
  const countList = counts.split(",").map(Number);
  const variants = dish.variants
    .map((variant, i) => ({ variant, count: countList[i] || 0 }))
    .sort((a, b) => a.variant.price - b.variant.price);

  return (
    <div
      className={`rounded-xl p-2 flex flex-col justify-between gap-2 bg-dhaba-card border border-dhaba-border/40
        ${highlighted ? "ring-2 ring-dhaba-accent" : ""} ${dish.isAvailable ? "" : "opacity-40"}`}
    >
      <div className="flex items-start gap-1.5">
        <span
          className={`mt-0.5 shrink-0 inline-flex items-center justify-center w-3.5 h-3.5 rounded-sm border ${isNonVeg ? "border-red-500" : "border-green-500"}`}
          title={isNonVeg ? "Non-veg" : "Veg"}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isNonVeg ? "bg-red-500" : "bg-green-500"}`} />
        </span>
        <h3 className="text-sm font-semibold leading-tight line-clamp-2 text-dhaba-text">{dish.name}</h3>
      </div>

      <div className="flex gap-1.5">
        {variants.map(({ variant, count }) => (
          <button
            key={variant.size}
            type="button"
            disabled={!dish.isAvailable}
            onClick={() => onAdd(dish, variant, 1)}
            aria-label={`Add ${variant.size} ${dish.name}, ₹${variant.price}`}
            className={`relative flex-1 min-h-[44px] rounded-lg px-1 text-xs font-bold transition-colors disabled:cursor-not-allowed
              ${count > 0 ? "bg-dhaba-accent text-dhaba-bg" : "bg-dhaba-surface text-dhaba-text hover:bg-dhaba-surface-hover"}`}
          >
            {variant.size} ₹{variant.price}
            {count > 0 && (
              <span className="absolute -top-1.5 -right-1 rounded-full bg-dhaba-bg text-dhaba-accent border border-dhaba-accent px-1.5 text-[10px] font-extrabold">
                ×{count}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

export default React.memo(DishTile);
