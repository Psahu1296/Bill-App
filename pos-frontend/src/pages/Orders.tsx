import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, DataTable, inputClass, Page, StatStrip, Tabs } from "../components/ui";
import OrderPanel from "../components/orders/OrderPanel";
import OrderSearch from "../components/orders/OrderSearch";
import PayRemainingModal from "../components/orders/PayRemainingModal";
import { orderColumns } from "../components/orders/orderColumns";
import { SEARCH_LIMIT, useOrdersList } from "../hooks/useOrdersList";
import { useSelectedOrder } from "../hooks/useSelectedOrder";
import { useNow } from "../hooks/useNow";
import { useNotifications } from "../context/NotificationContext";
import { ORDER_TABS, type OrderTabId } from "../constants/orderStatus";
import { balanceOf, byUrgency, notCancelled, totalDue } from "../utils/order";
import { rupees } from "../utils/money";

const Orders: React.FC = () => {
  const navigate = useNavigate();
  const { notifications, clearNotification } = useNotifications();
  const {
    orders, loading, selectedDate, isToday, pickDate,
    searchInput, setSearchInput, clearSearch, search, isSearchMode,
  } = useOrdersList();
  const { selectedId, selected, select } = useSelectedOrder(orders, loading);
  const now = useNow();
  const [payingId, setPayingId] = useState<string | null>(null);
  const paying = orders.find((o) => o._id === payingId);

  // A tab picked for one view (today, another day, a search) does not carry into the next.
  const view = isSearchMode ? "search" : selectedDate;
  const [picked, setPicked] = useState<{ view: string; tab: OrderTabId } | null>(null);
  const tab = picked?.view === view ? picked.tab : isToday && !isSearchMode ? "open" : "all";
  const active = ORDER_TABS.find((t) => t.id === tab)!;
  const rows = orders.filter((o) => active.match(o.orderStatus)).sort(byUrgency);

  // Money from a dues payment counts on the day it was paid, not here.
  const received = orders.reduce((sum, o) => sum + (o.amountPaid || 0) - (o.paidFromDues || 0), 0);
  const due = totalDue(orders);

  return (
    <Page
      title="Orders"
      actions={
        <>
          <OrderSearch value={searchInput} onChange={setSearchInput} onClear={clearSearch} />
          <input
            type="date"
            aria-label="Order date"
            value={selectedDate}
            disabled={isSearchMode}
            onChange={(e) => pickDate(e.target.value)}
            className={`${inputClass} !w-auto disabled:opacity-40`}
          />
          {!isToday && <Button onClick={() => pickDate(null)}>Today</Button>}
          <Button onClick={() => navigate("/orders/add-past")}>Add past order</Button>
        </>
      }
      toolbar={
        <div className="space-y-3">
          <Tabs
            label="Order status"
            value={tab}
            onChange={(id) => setPicked({ view, tab: id })}
            items={ORDER_TABS.map(({ id, label, match }) => ({
              id,
              label,
              count: orders.filter((o) => match(o.orderStatus)).length,
            }))}
          />
          <StatStrip stats={[
            { label: "Received", value: rupees(received), tone: "good" },
            { label: "Due", value: rupees(due), tone: due > 0 ? "bad" : "default" },
            { label: "Orders", value: notCancelled(orders).length },
          ]} />
        </div>
      }
    >
      <DataTable
        label="Orders"
        rows={rows}
        columns={orderColumns({ hasNotification: (id) => notifications.has(id), now, onNeedsPayment: setPayingId })}
        rowKey={(order) => order._id}
        onRowClick={(order) => { clearNotification(order._id); select(order._id); }}
        selectedKey={selectedId}
        loading={loading}
        empty={isSearchMode ? `No orders found for "${search}"` : "No orders"}
      />
      {isSearchMode && orders.length >= SEARCH_LIMIT && (
        <p className="text-center text-sm text-dhaba-muted">
          Showing the newest {SEARCH_LIMIT} matches. Type more to narrow it down.
        </p>
      )}

      <OrderPanel order={selected} onClose={() => select(null)} />
      {paying && (
        <PayRemainingModal
          order={paying}
          balanceDue={balanceOf(paying)}
          onClose={() => setPayingId(null)}
          onSuccess={() => setPayingId(null)}
        />
      )}
    </Page>
  );
};

export default Orders;
