import React from "react";
import { useQuery } from "@tanstack/react-query";
import Skeleton from "../shared/Skeleton";
import { getInventoryLinkedDishes } from "../../https";
import { QK } from "../../constants/queryKeys";

type LinkedDish = { name: string; variants: string[] };

const LinkedDishes: React.FC<{ rawMaterial: string }> = ({ rawMaterial }) => {
  const { data: dishes = [], isLoading } = useQuery({
    queryKey: [QK.inventoryLinkedDishes, rawMaterial],
    queryFn: () => getInventoryLinkedDishes(rawMaterial).then((r) => r.data.data as LinkedDish[]),
    staleTime: 5 * 60 * 1000,
  });

  if (isLoading) return <Skeleton className="h-8 rounded-lg" count={2} />;
  return (
    <div className="space-y-2 text-sm">
      {dishes.length === 0 ? (
        <p className="text-dhaba-muted">No dishes use this yet.</p>
      ) : (
        <ul className="divide-y divide-dhaba-border/30">
          {dishes.map((dish) => (
            <li key={dish.name} className="flex items-center justify-between gap-3 py-2">
              <span className="truncate text-dhaba-text">{dish.name}</span>
              <span className="shrink-0 text-xs text-dhaba-muted">{dish.variants.join(", ")}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-dhaba-muted">Missing a dish? Add its name or local name under Tracking.</p>
    </div>
  );
};

export default LinkedDishes;
