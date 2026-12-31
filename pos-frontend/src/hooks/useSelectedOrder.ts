import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { getOrderById } from "../https";
import { QK } from "../constants/queryKeys";
import { errorMessage } from "../utils/orderGuard";
import type { Order } from "../types";

const PARAM = "order";

/** The order named by `?order=<id>`: taken from the list so it follows refetches, else fetched. */
export function useSelectedOrder(orders: Order[], loading: boolean) {
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get(PARAM);
  const listed = orders.find((o) => o._id === selectedId);

  const { data, error } = useQuery({
    queryKey: [QK.orders, "one", selectedId],
    queryFn: () => getOrderById(selectedId!),
    enabled: Boolean(selectedId) && !listed && !loading,
  });

  useEffect(() => {
    if (error) enqueueSnackbar(errorMessage(error, "Could not load the order."), { variant: "error" });
  }, [error]);

  const found = listed ?? (data?.data?.data as Order | undefined);
  // An order leaving the list must not close its panel while it is fetched again.
  const last = useRef<Order | null>(null);
  if (found) last.current = found;
  const kept = last.current?._id === selectedId ? last.current : null;

  return {
    selectedId,
    selected: found ?? kept,
    select: (id: string | null) => setSearchParams(id ? { [PARAM]: id } : {}, { replace: true }),
  };
}
