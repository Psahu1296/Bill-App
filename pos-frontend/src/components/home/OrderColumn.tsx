import React from "react";
import OrderRow from "../orders/OrderRow";
import { EmptyState } from "../ui";
import type { Order } from "../../types";

interface OrderColumnProps {
  title: string;
  orders: Order[];
  now: number;
  onOpen: (id: string) => void;
  loading: boolean;
  failed: boolean;
  empty: string;
  emptyAction?: React.ReactNode;
}

const OrderColumn: React.FC<OrderColumnProps> = ({ title, orders, now, onOpen, loading, failed, empty, emptyAction }) => (
  <section aria-label={title} className="surface self-start overflow-hidden rounded-xl">
    <h2 className="border-b border-dhaba-border/50 px-3 py-2.5 text-sm font-bold text-dhaba-text">
      {title}
      <span className="ml-1.5 tabular-nums text-dhaba-muted">{orders.length}</span>
    </h2>
    {orders.length > 0 ? (
      <ul>
        {orders.map((order) => (
          <OrderRow key={order._id} order={order} now={now} onOpen={() => onOpen(order._id)} />
        ))}
      </ul>
    ) : loading ? (
      <EmptyState title="Loading orders…" />
    ) : failed ? (
      <EmptyState title="Could not load orders" />
    ) : (
      <EmptyState title={empty} action={emptyAction} />
    )}
  </section>
);

export default OrderColumn;
