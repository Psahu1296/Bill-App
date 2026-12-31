import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import AddTableModal from "../components/dashboard/AddTableModal";
import OrderPanel from "../components/orders/OrderPanel";
import TableCard from "../components/tables/TableCard";
import { Button, EmptyState, Page, Tabs } from "../components/ui";
import { getTables } from "../https";
import { useNow } from "../hooks/useNow";
import { useOpenOrders } from "../hooks/useOpenOrders";
import { useSelectedOrder } from "../hooks/useSelectedOrder";
import { useAppSelector } from "../redux/hooks";
import { QK } from "../constants/queryKeys";
import type { Table } from "../types";

const FILTERS = [
  { id: "all", label: "All", match: () => true },
  { id: "busy", label: "Busy", match: (table: Table) => table.status === "Booked" },
  { id: "free", label: "Free", match: (table: Table) => table.status !== "Booked" },
] as const;

type FilterId = (typeof FILTERS)[number]["id"];

const Tables: React.FC = () => {
  const navigate = useNavigate();
  const isAdmin = useAppSelector((state) => state.user.role) === "Admin";
  const [filter, setFilter] = useState<FilterId>("all");
  const [adding, setAdding] = useState(false);
  const { orders, isLoading: ordersLoading, isError: ordersFailed } = useOpenOrders();
  const { selected, select } = useSelectedOrder(orders, ordersLoading);
  const now = useNow();

  const { data, isLoading, isError } = useQuery({
    queryKey: [QK.tables],
    queryFn: async () => getTables(),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (isError || ordersFailed) enqueueSnackbar("Something went wrong!", { variant: "error" });
  }, [isError, ordersFailed]);

  const tables: Table[] = data?.data?.data ?? [];
  const real = tables.filter((t) => !t.isVirtual);
  // The parcel counter is not a table: it stays first whatever the filter.
  const shown = [...tables.filter((t) => t.isVirtual), ...real.filter(FILTERS.find((f) => f.id === filter)!.match)];
  const orderOf = (table: Table) =>
    table.isVirtual ? undefined : orders.find((o) => o._id === table.currentOrder?._id);

  const open = (table: Table) => {
    const order = table.status === "Booked" ? orderOf(table) : undefined;
    if (order) select(order._id);
    else navigate(`/quick-order?table=${table._id}`);
  };

  return (
    <Page
      title="Tables"
      actions={isAdmin && <Button variant="primary" onClick={() => setAdding(true)}>Add table</Button>}
      toolbar={
        <Tabs
          label="Table status"
          value={filter}
          onChange={setFilter}
          items={FILTERS.map(({ id, label, match }) => ({ id, label, count: real.filter(match).length }))}
        />
      }
    >
      {shown.length === 0 ? (
        <EmptyState title={isLoading ? "Loading tables…" : isError ? "Could not load tables" : "No tables"} />
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-3">
          {shown.map((table) => (
            <TableCard
              key={table._id}
              table={table}
              order={orderOf(table)}
              now={now}
              isAdmin={isAdmin}
              onOpen={() => open(table)}
            />
          ))}
        </div>
      )}

      <OrderPanel order={selected} onClose={() => select(null)} />
      {adding && <AddTableModal setIsTableModalOpen={() => setAdding(false)} />}
    </Page>
  );
};

export default Tables;
