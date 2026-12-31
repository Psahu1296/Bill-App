import React from "react";
import { roundsOf, variantLabel } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { CartItem } from "../../types";

const OrderItems: React.FC<{ items: CartItem[] }> = ({ items }) => {
  const rounds = roundsOf(items);
  return (
    <div className="space-y-3">
      {rounds.map(([round, lines]) => (
        <div key={round}>
          {rounds.length > 1 && <h3 className="mb-1 text-xs font-bold text-dhaba-accent">Round {round}</h3>}
          <ul className="divide-y divide-dhaba-border/30">
            {lines.map((item, i) => (
              <li key={i} className="flex items-baseline gap-3 py-2 text-sm">
                <span className="w-9 shrink-0 font-bold tabular-nums text-dhaba-accent">{item.quantity} ×</span>
                <span className="min-w-0 flex-1 text-dhaba-text">
                  {item.name}
                  {variantLabel(item.variantSize) && <span className="ml-2 text-xs text-dhaba-muted">{variantLabel(item.variantSize)}</span>}
                </span>
                <span className="tabular-nums text-dhaba-text">{rupees(item.price)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
};

export default OrderItems;
