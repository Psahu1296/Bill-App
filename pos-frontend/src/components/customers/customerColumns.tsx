import React from "react";
import StatusPill from "../orders/StatusPill";
import LedgerBadge from "../shared/LedgerBadge";
import { Button, type Column } from "../ui";
import { balanceOf, dateLabel, isPaid, itemsLabel, WALK_IN_PHONE } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { CustomerProfile, LedgerTransaction, Order } from "../../types";

const muted = (text: string) => <span className="text-dhaba-muted">{text}</span>;
const owed = (amount: number) => <span className="font-bold text-dhaba-danger-text">{rupees(amount)}</span>;

export const customerColumns = (onSettle: (customer: CustomerProfile) => void): Column<CustomerProfile>[] => [
  {
    id: "name",
    header: "Name",
    width: "minmax(0,2fr)",
    sortBy: (c) => c.name,
    cell: (c) => (
      <div className="flex items-center gap-2">
        <span className="truncate font-bold text-dhaba-text">{c.name}</span>
        {c.isLedgerOnly && <LedgerBadge />}
      </div>
    ),
  },
  { id: "phone", header: "Phone", desktopOnly: true, cell: (c) => (c.phone === WALK_IN_PHONE ? muted("Walk-in") : c.phone) },
  {
    id: "orders",
    header: "Orders",
    align: "right",
    width: "minmax(0,0.6fr)",
    desktopOnly: true,
    sortBy: (c) => c.totalOrders,
    cell: (c) => (!c.isLedgerOnly && c.totalOrders > 0 ? c.totalOrders : muted("–")),
  },
  {
    id: "last",
    header: "Last order",
    desktopOnly: true,
    sortBy: (c) => (c.lastOrderedAt ? new Date(c.lastOrderedAt).getTime() : 0),
    cell: (c) => muted(dateLabel(c.lastOrderedAt)),
  },
  {
    id: "due",
    header: "Due",
    align: "right",
    sortBy: (c) => c.balanceDue,
    cell: (c) => (c.balanceDue > 0 ? owed(c.balanceDue) : muted("–")),
  },
  {
    id: "settle",
    header: "",
    align: "right",
    width: "90px",
    cell: (c) =>
      c.balanceDue > 0 && (
        <Button size="sm" onClick={(e) => { e.stopPropagation(); onSettle(c); }}>Settle</Button>
      ),
  },
];

export const customerOrderColumns: Column<Order>[] = [
  {
    id: "date",
    header: "Date",
    width: "minmax(88px,1fr)",
    sortBy: (o) => new Date(o.orderDate).getTime(),
    cell: (o) => dateLabel(o.orderDate),
  },
  { id: "items", header: "Items", width: "minmax(0,2.5fr)", desktopOnly: true, cell: (o) => itemsLabel(o.items) },
  { id: "total", header: "Total", align: "right", width: "minmax(0,0.7fr)", cell: (o) => rupees(o.bills.totalWithTax) },
  {
    id: "due",
    header: "Due",
    align: "right",
    width: "minmax(0,0.7fr)",
    cell: (o) => (o.orderStatus === "Cancelled" ? muted("–") : isPaid(o) ? muted("Paid") : owed(balanceOf(o))),
  },
  { id: "status", header: "Status", align: "right", width: "96px", cell: (o) => <StatusPill status={o.orderStatus} /> },
];

/** The entry types that raise what is owed; the rest lower it. */
const RAISES_DUE = new Set(["full_payment_due", "balance_increased", "opening_balance"]);

export const ledgerColumns: Column<LedgerTransaction>[] = [
  { id: "date", header: "Date", width: "88px", cell: (t) => dateLabel(t.timestamp) },
  {
    id: "what",
    header: "What",
    width: "minmax(0,3fr)",
    cell: (t) => t.notes || t.transactionType.replace(/_/g, " "),
  },
  {
    id: "amount",
    header: "Amount",
    align: "right",
    cell: (t) =>
      RAISES_DUE.has(t.transactionType)
        ? owed(t.amount)
        : <span className="font-bold text-dhaba-success">−{rupees(t.amount)}</span>,
  },
];
