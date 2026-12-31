import React from "react";
import { Link } from "react-router-dom";
import { isWaiting, useDishRequests, usePreOrders } from "../requests/useRequests";

const counted = (count: number, one: string) => (count > 0 ? `${count} ${one}${count > 1 ? "s" : ""}` : "");

/** One slim line, only while a customer is waiting for an answer. */
const PendingRequests: React.FC = () => {
  const { data: dishRequests } = useDishRequests();
  const { data: preOrderRequests } = usePreOrders();

  const dishes = (dishRequests ?? []).filter(isWaiting).length;
  const preOrders = (preOrderRequests ?? []).filter(isWaiting).length;
  const summary = [counted(dishes, "dish request"), counted(preOrders, "pre-order")].filter(Boolean).join(", ");
  if (!summary) return null;

  return (
    <Link to="/requests" className="flex min-h-9 items-center justify-between gap-3 rounded-xl border border-dhaba-warning/40 bg-dhaba-warning/10 px-4 py-2 text-sm font-semibold text-dhaba-warning">
      {summary}
      <span aria-hidden="true">→</span>
    </Link>
  );
};

export default PendingRequests;
