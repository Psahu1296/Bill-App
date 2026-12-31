import React from "react";
import { FaTimes } from "react-icons/fa";
import type { CartItem } from "./cart";
import { rupees } from "../../utils/money";

interface CartListProps {
  items: CartItem[];
  /** A sale adds money; staff and owner use costs it. */
  isSale: boolean;
  onRemove: (key: string) => void;
}

const CartList: React.FC<CartListProps> = ({ items, isSale, onRemove }) => {
  const sign = isSale ? "+" : "-";
  const tone = isSale ? "text-dhaba-success" : "text-dhaba-danger-text";

  return (
    <ul className="surface divide-y divide-dhaba-border/40 rounded-xl px-3">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 py-1 text-sm">
          <span className="mr-auto min-w-0 truncate font-semibold text-dhaba-text">
            {item.itemName ?? item.variantLabel} <span className="font-normal text-dhaba-muted">× {item.quantity}</span>
          </span>
          <span className={`font-bold tabular-nums ${tone}`}>{sign}{rupees(item.quantity * item.pricePerUnit)}</span>
          <button type="button" aria-label={`Remove ${item.itemName ?? item.variantLabel}`} onClick={() => onRemove(item.key)} className="icon-btn">
            <FaTimes />
          </button>
        </li>
      ))}
    </ul>
  );
};

export default CartList;
