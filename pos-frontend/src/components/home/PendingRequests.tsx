import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { getDishRequests, getPreOrders } from "../../https";
import { QK } from "../../constants/queryKeys";

const STALE_MS = 2 * 60_000;

const counted = (count: number, one: string) => (count > 0 ? `${count} ${one}${count > 1 ? "s" : ""}` : "");

/** One slim line, only while a customer is waiting for an answer. */
const PendingRequests: React.FC = () => {
  const { data: dishRes } = useQuery({
    queryKey: [QK.dishRequests, "pending"],
    queryFn: () => getDishRequests({ status: "pending" }),
    staleTime: STALE_MS,
  });
  const { data: preOrderRes } = useQuery({
    queryKey: [QK.preOrders, "pending"],
    queryFn: () => getPreOrders({ status: "pending" }),
    staleTime: STALE_MS,
  });

  const dishes = ((dishRes?.data as { data?: unknown[] })?.data ?? []).length;
  const preOrders = ((preOrderRes?.data as { data?: unknown[] })?.data ?? []).length;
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
