import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { getOpenOrders } from "../https";
import { QK } from "../constants/queryKeys";
import type { Order } from "../types";

const REFRESH_MS = 15_000;
const NONE: Order[] = [];

/** Every order still open (not Completed or Cancelled), whatever day it was taken. */
export function useOpenOrders(enabled = true) {
  const { data, isLoading, isError } = useQuery({
    queryKey: [QK.orders, "open"],
    queryFn: getOpenOrders,
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
    enabled,
  });
  return { orders: (data?.data?.data as Order[] | undefined) ?? NONE, isLoading, isError };
}
