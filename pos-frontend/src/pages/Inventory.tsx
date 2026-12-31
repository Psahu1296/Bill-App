import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import InventoryTable from "../components/inventory/InventoryTable";
import MaterialSheet from "../components/inventory/MaterialSheet";
import { isLow } from "../components/inventory/stock";
import { EmptyState, Page, StatStrip } from "../components/ui";
import { getInventoryDashboard } from "../https";
import { QK } from "../constants/queryKeys";
import type { InventoryItem } from "../types";

const NONE: InventoryItem[] = [];

const Inventory: React.FC = () => {
  const [selected, setSelected] = useState<string | null>(null);
  const { data, isLoading, isError } = useQuery({
    queryKey: [QK.inventory],
    queryFn: () => getInventoryDashboard().then((r) => r.data.data as InventoryItem[]),
    // Purchases and orders move the stock from other screens.
    staleTime: 0,
    refetchOnMount: "always",
  });
  const items = data ?? NONE;
  const open = items.find((i) => i.rawMaterial === selected);
  const low = items.filter(isLow).length;

  return (
    <Page
      title="Inventory"
      toolbar={
        <StatStrip stats={[
          { label: "Low", value: low, tone: low > 0 ? "bad" : "default" },
          { label: "In stock", value: items.filter((i) => i.activeCycle).length },
          { label: "Tracked", value: items.length },
        ]} />
      }
    >
      {isError ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger-text">Failed to load inventory</p>
      ) : data?.length === 0 ? (
        <EmptyState
          title="Add raw material presets in Expenses to start tracking stock"
          action={<Link to="/expenses" className="press inline-flex h-10 items-center rounded-xl border border-dhaba-border px-4 text-sm font-bold text-dhaba-text">Go to Expenses</Link>}
        />
      ) : (
        <InventoryTable items={items} loading={isLoading} selected={selected} onSelect={(i) => setSelected(i.rawMaterial)} />
      )}
      {open && <MaterialSheet key={open.rawMaterial} item={open} onClose={() => setSelected(null)} />}
    </Page>
  );
};

export default Inventory;
