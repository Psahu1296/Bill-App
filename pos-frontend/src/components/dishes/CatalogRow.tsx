import React from "react";
import DietDot from "./DietDot";
import type { CatalogEntry } from "./catalog";
import { rupees } from "../../utils/money";

interface CatalogRowProps {
  dish: CatalogEntry;
  selected: boolean;
  onToggle: () => void;
  action?: React.ReactNode;
}

const CatalogRow: React.FC<CatalogRowProps> = ({ dish, selected, onToggle, action }) => (
  <div className="flex items-center gap-2 border-b border-dhaba-border/30">
    <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 py-1.5">
      <input type="checkbox" checked={selected} onChange={onToggle} className="h-4 w-4 shrink-0 accent-dhaba-accent" />
      <DietDot type={dish.type} category={dish.category} />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold capitalize text-dhaba-text">{dish.name}</span>
      <span className="shrink-0 text-xs text-dhaba-muted">
        {dish.variants.map((v) => `${v.size} ${rupees(v.price)}`).join(" · ")}
      </span>
    </label>
    {action}
  </div>
);

export default CatalogRow;
