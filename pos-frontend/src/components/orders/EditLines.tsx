import React from "react";
import { cartLineKey } from "../../utils/orderEdit";
import { variantLabel } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { CartItem } from "../../types";

interface EditLinesProps {
  lines: CartItem[];
  onSetQuantity: (index: number, quantity: number) => void;
}

const STEP = "h-9 w-9 shrink-0 rounded-lg bg-dhaba-surface text-sm font-bold text-dhaba-text hover:bg-dhaba-surface-hover";

const EditLines: React.FC<EditLinesProps> = ({ lines, onSetQuantity }) => {
  const manyRounds = new Set(lines.map((line) => line.batch ?? 0)).size > 1;

  return (
    <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto">
      {lines.length === 0 && <li className="py-8 text-center text-sm text-dhaba-muted">No items left</li>}
      {lines.map((line, index) => (
        <li key={`${cartLineKey(line)}|${index}`} className="surface space-y-1.5 rounded-xl p-2">
          <div className="flex justify-between gap-2 text-sm">
            <span className="min-w-0 font-semibold text-dhaba-text">
              {line.name}
              {variantLabel(line.variantSize) && <span className="ml-1 text-xs text-dhaba-accent">{variantLabel(line.variantSize)}</span>}
              {manyRounds && line.batch && <span className="ml-2 text-xs text-dhaba-muted">Round {line.batch}</span>}
            </span>
            <span className="shrink-0 font-bold tabular-nums text-dhaba-accent">{rupees(line.price)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" className={STEP} aria-label={`One less ${line.name}`} onClick={() => onSetQuantity(index, line.quantity - 1)}>−</button>
            <span className="w-10 text-center text-sm font-bold tabular-nums text-dhaba-text">{line.quantity}</span>
            <button type="button" className={STEP} aria-label={`One more ${line.name}`} onClick={() => onSetQuantity(index, line.quantity + 1)}>+</button>
          </div>
        </li>
      ))}
    </ul>
  );
};

export default EditLines;
