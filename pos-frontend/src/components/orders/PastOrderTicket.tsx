import React from "react";
import CustomerFields from "../shared/CustomerFields";
import ChipPicker from "../home/ChipPicker";
import EditLines from "./EditLines";
import PastOrderSummary from "./PastOrderSummary";
import { Button, Field, inputClass } from "../ui";
import { useToday } from "../../hooks/useToday";
import type { PastOrder } from "../../hooks/usePastOrder";

const TAKEAWAY = "takeaway";
const DELIVERY = "delivery";

const PastOrderTicket: React.FC<{ order: PastOrder }> = ({ order }) => {
  const today = useToday();
  const places = [
    { id: TAKEAWAY, name: "Takeaway" },
    { id: DELIVERY, name: "Delivery" },
    ...order.tables.map((t) => ({ id: t._id, name: `Table ${t.tableNo}` })),
  ];
  const isOn = (id: string) =>
    id === TAKEAWAY || id === DELIVERY ? order.orderType === id : order.orderType === "dine-in" && order.tableId === id;

  return (
    <fieldset disabled={order.isPending} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
        <Button size="sm" variant={order.isDriver ? "success" : "secondary"} aria-pressed={order.isDriver} onClick={order.toggleDriver}>
          Driver
        </Button>
        <CustomerFields value={order.customer} onChange={order.setCustomer} disabled={order.isDriver} />

        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-dhaba-muted">Guests</p>
            <div className="flex h-11 items-center justify-between gap-2">
              <Button size="sm" aria-label="One guest less" onClick={() => order.setGuests(Math.max(1, order.guests - 1))}>−</Button>
              <span className="text-sm font-bold tabular-nums text-dhaba-text">{order.guests}</span>
              <Button size="sm" aria-label="One guest more" onClick={() => order.setGuests(order.guests + 1)}>+</Button>
            </div>
          </div>
          <Field label="Date">
            <input type="date" max={today} value={order.orderDate} onChange={(e) => order.setOrderDate(e.target.value)} className={inputClass} />
          </Field>
        </div>

        {order.tablesLoading ? (
          <p className="text-sm text-dhaba-muted">Loading tables…</p>
        ) : (
          <ChipPicker
            label="Order type and table"
            options={places}
            isOn={isOn}
            onToggle={({ id }) => (id === TAKEAWAY || id === DELIVERY ? order.setOrderType(id) : order.setOrderType("dine-in", id))}
            empty=""
          />
        )}

        {order.lines.length === 0 ? (
          <p className="py-4 text-center text-sm text-dhaba-muted">No items yet</p>
        ) : (
          <EditLines lines={order.lines} onSetQuantity={order.setQuantity} />
        )}

        <PastOrderSummary order={order} />
      </div>

      <Button variant="primary" size="lg" onClick={order.submit} disabled={order.lines.length === 0} loading={order.isPending}>
        Add order
      </Button>
    </fieldset>
  );
};

export default PastOrderTicket;
