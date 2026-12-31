import React from "react";
import StatusPill from "./StatusPill";
import RowAction from "./RowAction";
import type { Column } from "../ui";
import { agoLabel, balanceOf, isPaid, isWalkIn, itemsLabel, paymentWarnings, placeOf } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { Order } from "../../types";

interface ColumnOptions {
  hasNotification: (orderId: string) => boolean;
  now: number;
  onNeedsPayment: (orderId: string) => void;
}

export const orderColumns = ({ hasNotification, now, onNeedsPayment }: ColumnOptions): Column<Order>[] => [
  {
    id: "place",
    header: "Place",
    width: "minmax(0,1.5fr)",
    cell: (order) => (
      <div className="flex items-center gap-2">
        {hasNotification(order._id) && <span aria-label="Updated" className="h-2 w-2 shrink-0 rounded-full bg-dhaba-accent" />}
        <span className="truncate font-bold text-dhaba-text">{placeOf(order)}</span>
        <StatusPill status={order.orderStatus} />
        {paymentWarnings(order).length > 0 && (
          <span className="shrink-0 rounded-full bg-dhaba-danger/15 px-2.5 py-1 text-xs font-bold text-dhaba-danger-text">Check</span>
        )}
      </div>
    ),
  },
  {
    id: "customer",
    header: "Customer",
    cell: (order) =>
      isWalkIn(order) ? <span className="text-dhaba-muted">Walk-in</span> : order.customerDetails.name,
  },
  { id: "items", header: "Items", width: "minmax(0,2fr)", desktopOnly: true, cell: (order) => itemsLabel(order.items) },
  {
    id: "time",
    header: "Time",
    width: "minmax(0,0.7fr)",
    sortBy: (order) => new Date(order.orderDate).getTime(),
    cell: (order) => <span className="text-dhaba-muted">{agoLabel(order.orderDate, now)}</span>,
  },
  { id: "total", header: "Total", align: "right", width: "minmax(0,0.7fr)", cell: (order) => rupees(order.bills.totalWithTax) },
  {
    id: "due",
    header: "Due",
    align: "right",
    width: "minmax(0,0.7fr)",
    cell: (order) =>
      order.orderStatus === "Cancelled"
        ? <span className="text-dhaba-muted">–</span>
        : isPaid(order)
        ? <span className="text-dhaba-muted">Paid</span>
        : <span className="font-bold text-dhaba-danger-text">{rupees(balanceOf(order))}</span>,
  },
  {
    id: "action",
    header: "",
    align: "right",
    width: "90px",
    cell: (order) => <RowAction order={order} onNeedsPayment={() => onNeedsPayment(order._id)} />,
  },
];
