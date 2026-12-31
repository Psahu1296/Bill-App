import React from "react";
import CycleHistory from "./CycleHistory";
import DaysTag from "./DaysTag";
import Fold from "./Fold";
import LinkedDishes from "./LinkedDishes";
import PieceMapEditor from "./PieceMapEditor";
import RestockPlanner from "./RestockPlanner";
import TrackingForm from "./TrackingForm";
import { lastBoughtLabel, usageLabel } from "./stock";
import { Sheet, StatStrip, type Stat } from "../ui";
import type { InventoryItem } from "../../types";

const DAY_MS = 86_400_000;

const statsOf = (item: InventoryItem): Stat[] => {
  const lasts = { label: "Lasts", value: <DaysTag days={item.prediction.daysRemaining} /> };
  if (item.trackingMode === "time-linked") {
    const active = item.activeCycle ? Math.floor((Date.now() - new Date(item.activeCycle.startDate).getTime()) / DAY_MS) : null;
    return [
      lasts,
      { label: "Days a fill lasts", value: item.avgDaysLasted?.toFixed(1) ?? "–" },
      { label: "Days in use", value: active ?? "–" },
      { label: "Finished stocks", value: item.closedCyclesCount },
    ];
  }
  return [
    lasts,
    { label: `Sold per day (${item.consumptionUnit})`, value: item.dailyUnitRate.toFixed(1) },
    { label: `Stock per ${item.consumptionUnit.replace(/s$/, "")}`, value: item.consumptionRate !== null ? usageLabel(item.consumptionRate, item.stockUnit) : "–" },
    { label: "Sold from this stock", value: item.activeUnitsConsumed ?? "–" },
  ];
};

const MaterialSheet: React.FC<{ item: InventoryItem; onClose: () => void }> = ({ item, onClose }) => {
  const byOrders = item.trackingMode === "order-linked";
  return (
    <Sheet open size="md" onClose={onClose} title={item.rawMaterial} subtitle={`Last bought: ${lastBoughtLabel(item)}`}>
      <div className="space-y-3">
        <RestockPlanner item={item} />
        <StatStrip stats={statsOf(item)} />
        {byOrders && <Fold title="Dishes that use it">{() => <LinkedDishes rawMaterial={item.rawMaterial} />}</Fold>}
        {byOrders && <Fold title="Pieces per size">{(close) => <PieceMapEditor item={item} onDone={close} />}</Fold>}
        <Fold title="Tracking">{(close) => <TrackingForm item={item} onDone={close} />}</Fold>
        <Fold title="History">{() => <CycleHistory item={item} />}</Fold>
      </div>
    </Sheet>
  );
};

export default MaterialSheet;
