import React, { useEffect, useState } from "react";
import DishRequestDetails from "../components/requests/DishRequestDetails";
import DishRequestTable from "../components/requests/DishRequestTable";
import PreOrderDetails from "../components/requests/PreOrderDetails";
import PreOrderTable from "../components/requests/PreOrderTable";
import { DISH_STATUSES, dishStatusCfg, PREORDER_STATUSES, preOrderStatusCfg } from "../components/requests/RequestsHelpers";
import { isWaiting, useDishRequests, usePreOrders } from "../components/requests/useRequests";
import RefusalList from "../components/refusals/RefusalList";
import { useAppSelector } from "../redux/hooks";
import { inputClass, Page, Sheet, Tabs } from "../components/ui";

const ALL = "all";
type AnswerTab = "dish" | "preorder";
type Tab = AnswerTab | "refused";

const STATUS_OPTIONS: Record<AnswerTab, { id: string; label: string }[]> = {
  dish: DISH_STATUSES.map((id) => ({ id, label: dishStatusCfg[id].label })),
  preorder: PREORDER_STATUSES.map((id) => ({ id, label: preOrderStatusCfg[id].label })),
};

const Requests: React.FC = () => {
  const [tab, setTab] = useState<Tab>("dish");
  const [filters, setFilters] = useState<Record<AnswerTab, string>>({ dish: ALL, preorder: ALL });
  const [openId, setOpenId] = useState<string | null>(null);
  const dishes = useDishRequests();
  const preOrders = usePreOrders();

  // This screen is where they are answered: never open it on a remembered list.
  const { refetch: reloadDishes } = dishes;
  const { refetch: reloadPreOrders } = preOrders;
  useEffect(() => { reloadDishes(); reloadPreOrders(); }, [reloadDishes, reloadPreOrders]);

  const isAdmin = useAppSelector((state) => state.user.role) === "Admin";
  const filter = tab === "refused" ? ALL : filters[tab];
  const shown = <Item extends { status: string }>(items: Item[]) => items.filter((i) => filter === ALL || i.status === filter);
  const dishList = dishes.data ?? [];
  const preOrderList = preOrders.data ?? [];
  const openDish = tab === "dish" ? dishList.find((d) => d._id === openId) : undefined;
  const openPreOrder = tab === "preorder" ? preOrderList.find((p) => p._id === openId) : undefined;
  const failed = tab === "dish"
    ? dishes.isError && "Failed to load dish requests"
    : tab === "preorder" && preOrders.isError && "Failed to load pre-orders";

  return (
    <Page
      title="Requests"
      toolbar={
        <div className="flex flex-wrap items-center gap-3">
          <Tabs
            label="Request type"
            items={[
              { id: "dish", label: "Dish requests", count: dishList.filter(isWaiting).length },
              { id: "preorder", label: "Pre-orders", count: preOrderList.filter(isWaiting).length },
              ...(isAdmin ? [{ id: "refused" as const, label: "Refused" }] : []),
            ]}
            value={tab}
            onChange={(next: Tab) => { setTab(next); setOpenId(null); }}
          />
          {tab !== "refused" && <select aria-label="Status" value={filter} onChange={(e) => setFilters((f) => ({ ...f, [tab]: e.target.value }))} className={`${inputClass} sm:!w-48`}>
            <option value={ALL}>All statuses</option>
            {STATUS_OPTIONS[tab].map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>}
        </div>
      }
    >
      {failed ? (
        <p role="alert" className="text-sm font-bold text-dhaba-danger-text">{failed}</p>
      ) : tab === "refused" ? (
        <RefusalList />
      ) : tab === "dish" ? (
        <DishRequestTable rows={shown(dishList)} loading={dishes.isLoading} selected={openId} onSelect={(d) => setOpenId(d._id)} />
      ) : (
        <PreOrderTable rows={shown(preOrderList)} loading={preOrders.isLoading} selected={openId} onSelect={(p) => setOpenId(p._id)} />
      )}
      {/* Keyed by the last change, so the fields show what the server now holds. */}
      {openDish && (
        <Sheet open onClose={() => setOpenId(null)} title={openDish.dishName}>
          <DishRequestDetails key={`${openDish._id}:${openDish.updatedAt}`} item={openDish} />
        </Sheet>
      )}
      {openPreOrder && (
        <Sheet open size="md" onClose={() => setOpenId(null)} title={openPreOrder.customerName} subtitle={preOrderStatusCfg[openPreOrder.status]?.label}>
          <PreOrderDetails key={`${openPreOrder._id}:${openPreOrder.updatedAt}`} item={openPreOrder} />
        </Sheet>
      )}
    </Page>
  );
};

export default Requests;
