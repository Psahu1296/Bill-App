import React, { useState } from "react";
import { PLAN_DAYS, restockQty } from "./stock";
import { Tabs } from "../ui";
import type { InventoryItem } from "../../types";

const RANGES = [{ id: "7", label: "7 days" }, { id: "14", label: "14 days" }, { id: "30", label: "30 days" }] as const;

const RestockPlanner: React.FC<{ item: InventoryItem }> = ({ item }) => {
  const [days, setDays] = useState<(typeof RANGES)[number]["id"]>(`${PLAN_DAYS}`);
  const qty = restockQty(item, Number(days));
  const unknown = item.trackingMode === "time-linked" ? item.avgDaysLasted === null : item.consumptionRate === null;

  if (qty === null) {
    return item.activeCycle && unknown
      ? <p className="text-sm text-dhaba-muted">Needs one finished stock to work this out</p>
      : null;
  }
  return (
    <div className="surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-4">
      <div>
        <p className="text-xs font-semibold text-dhaba-muted">Buy</p>
        <p className="font-display text-2xl font-extrabold text-dhaba-accent">{qty} {item.stockUnit}</p>
      </div>
      <Tabs label="Buy to last" items={RANGES} value={days} onChange={setDays} />
    </div>
  );
};

export default RestockPlanner;
