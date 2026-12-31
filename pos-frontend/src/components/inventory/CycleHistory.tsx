import React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import Skeleton from "../shared/Skeleton";
import { Switch } from "../ui";
import { getInventoryCycleHistory, updateInventoryCycle } from "../../https";
import { QK } from "../../constants/queryKeys";
import { dateLabel } from "../../utils/order";
import type { InventoryItem, StockCycle } from "../../types";

/** Every stock bought, and how long each one lasted. */
const CycleHistory: React.FC<{ item: Pick<InventoryItem, "rawMaterial" | "consumptionUnit" | "trackingMode"> }> = ({
  item: { rawMaterial, consumptionUnit, trackingMode },
}) => {
  const queryClient = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: [QK.inventoryCycles, rawMaterial],
    queryFn: () => getInventoryCycleHistory(rawMaterial).then((r) => r.data.data as StockCycle[]),
  });

  const toggle = useMutation({
    mutationFn: ({ id, isEarlyRestock }: { id: string; isEarlyRestock: boolean }) =>
      updateInventoryCycle(id, { isEarlyRestock }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [QK.inventoryCycles, rawMaterial] });
      queryClient.invalidateQueries({ queryKey: [QK.inventory] });
      enqueueSnackbar("Stock updated", { variant: "success" });
    },
    onError: () => enqueueSnackbar("Failed to update stock", { variant: "error" }),
  });

  if (isLoading) return <Skeleton className="h-16 rounded-lg" count={3} />;
  if (!data || data.length === 0) return <p className="text-sm text-dhaba-muted">No stock recorded yet</p>;

  const outcome = (cycle: StockCycle) => {
    if (trackingMode === "time-linked") return `Lasted ${cycle.daysLasted?.toFixed(1) ?? "–"} days`;
    const each = cycle.unitsConsumed > 0 ? (cycle.quantityKg / cycle.unitsConsumed).toFixed(3) : "–";
    return `${cycle.unitsConsumed} ${consumptionUnit}, ${each} kg/${consumptionUnit}`;
  };

  return (
    <ul className="divide-y divide-dhaba-border/30">
      {data.map((cycle) => (
        <li key={cycle._id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <div className="min-w-0">
            <p className="font-bold text-dhaba-text">
              {cycle.quantityKg} kg
              {cycle.cycleStatus === "active" && <span className="ml-2 text-xs text-dhaba-accent">In stock</span>}
              {cycle.isEarlyRestock && <span className="ml-2 text-xs text-dhaba-orange">Bought early</span>}
            </p>
            <p className="text-xs text-dhaba-muted">
              {dateLabel(cycle.startDate)}{cycle.endDate && ` to ${dateLabel(cycle.endDate)}`}
            </p>
            {cycle.cycleStatus === "closed" && <p className="text-xs text-dhaba-muted">{outcome(cycle)}</p>}
          </div>
          {cycle.cycleStatus === "closed" && (
            <label className="flex shrink-0 items-center gap-2 text-xs text-dhaba-muted">
              Early
              <Switch checked={cycle.isEarlyRestock} label="Bought early" onChange={(isEarlyRestock) => toggle.mutate({ id: cycle._id, isEarlyRestock })} />
            </label>
          )}
        </li>
      ))}
    </ul>
  );
};

export default CycleHistory;
