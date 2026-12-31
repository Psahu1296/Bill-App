import React, { useRef, useState } from "react";
import { variantLabel } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { DishVariant } from "../../types";
import { inputClass } from "../ui";

interface PriceCellProps {
  dishName: string;
  variants: DishVariant[];
  onSave: (size: string, price: number) => void;
}

/** Each price is a button that turns into a number box. Enter or leaving saves, Esc cancels. */
const PriceCell: React.FC<PriceCellProps> = ({ dishName, variants, onSave }) => {
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  // Enter and Esc take the box away, which can fire its leave handler a second time.
  const open = useRef(false);

  const start = (variant: DishVariant) => {
    open.current = true;
    setDraft(String(variant.price));
    setEditing(variant.size);
  };

  const finish = (variant: DishVariant, save: boolean) => {
    if (!open.current) return;
    open.current = false;
    setEditing(null);
    const price = draft.trim() === "" ? NaN : Number(draft);
    if (save && Number.isFinite(price) && price >= 0 && price !== variant.price) onSave(variant.size, price);
  };

  // A phone has room for one price a line, and a row for two lines. More than two scroll sideways.
  const stacked = variants.length === 2;

  return (
    <div className={`flex items-center gap-1.5 overflow-x-auto scrollbar-none ${stacked ? "max-sm:flex-col max-sm:items-start max-sm:gap-0" : ""}`}>
      {variants.map((variant, index) => {
        const size = variants.length > 1 ? variant.size : variantLabel(variant.size);
        return (
          <React.Fragment key={variant.size}>
            {index > 0 && <span className={`text-dhaba-muted ${stacked ? "max-sm:hidden" : ""}`}>·</span>}
            {editing === variant.size ? (
              <input
                type="number"
                min="0"
                autoFocus
                aria-label={`${dishName} ${size} price`}
                value={draft}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => finish(variant, true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") finish(variant, true);
                  if (e.key === "Escape") finish(variant, false);
                }}
                className={`${inputClass} !h-9 !w-20 shrink-0 !rounded-lg !px-2 ${stacked ? "max-sm:!h-6" : ""}`}
              />
            ) : (
              <button
                type="button"
                onClick={() => start(variant)}
                title="Change price"
                className={`h-9 shrink-0 rounded-lg px-1.5 text-dhaba-text hover:bg-dhaba-surface-hover ${stacked ? "max-sm:h-6" : ""}`}
              >
                {size && <span className="mr-1 text-dhaba-muted">{size}</span>}
                <span className="font-bold tabular-nums">{rupees(variant.price)}</span>
              </button>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

export default PriceCell;
