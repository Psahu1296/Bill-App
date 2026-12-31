import React from "react";
import OnlinePaymentChips from "./OnlinePaymentChips";
import StatusPill from "./StatusPill";
import { Button, useConfirm } from "../ui";
import { REJECT_CONFIRM, useOrderActions } from "../../hooks/useOrderActions";
import { agoLabel, balanceOf, isDelivery, isPaid, isWalkIn, itemsLabel, placeOf } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { Order } from "../../types";

interface OrderRowProps {
  order: Order;
  now: number;
  onOpen: () => void;
}

/** Accept or reject a new online order without opening it. */
const NewOrderActions: React.FC<{ order: Order }> = ({ order }) => {
  const confirm = useConfirm();
  // Neither step asks for money.
  const { setStatus, savingStatus } = useOrderActions(order, { onNeedsPayment: () => {} });
  const saving = savingStatus !== null;
  const reject = async () => {
    if (await confirm(REJECT_CONFIRM)) setStatus("Cancelled");
  };

  return (
    <div className="flex gap-2 px-3 pb-2.5">
      <Button size="sm" variant="success" loading={savingStatus === "Cooking"} disabled={saving} onClick={() => setStatus("Cooking")}>
        Accept
      </Button>
      <Button size="sm" variant="danger" loading={savingStatus === "Cancelled"} disabled={saving} onClick={reject}>
        Reject
      </Button>
    </div>
  );
};

const OrderRow: React.FC<OrderRowProps> = ({ order, now, onOpen }) => {
  const delivery = isDelivery(order);
  // Every online order is a delivery, so the customer is what tells two rows apart.
  const title = delivery && !isWalkIn(order) ? order.customerDetails.name : placeOf(order);

  return (
    <li className="border-b border-dhaba-border/30 last:border-b-0">
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-dhaba-surface-hover">
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="truncate text-sm font-bold text-dhaba-text">{title}</span>
            <span className="shrink-0 text-xs text-dhaba-muted">{agoLabel(order.orderDate, now)}</span>
          </span>
          <span className="block truncate text-sm text-dhaba-muted">{itemsLabel(order.items)}</span>
          {delivery && (
            <span className="mt-1 flex flex-wrap gap-1.5 empty:hidden">
              <OnlinePaymentChips order={order} />
            </span>
          )}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          <StatusPill status={order.orderStatus} />
          <span className={`text-sm font-bold tabular-nums ${isPaid(order) ? "text-dhaba-text" : "text-dhaba-danger-text"}`}>
            {isPaid(order) ? rupees(order.bills.totalWithTax) : `${rupees(balanceOf(order))} due`}
          </span>
        </span>
      </button>
      {delivery && order.orderStatus === "Pending" && <NewOrderActions order={order} />}
    </li>
  );
};

export default OrderRow;
