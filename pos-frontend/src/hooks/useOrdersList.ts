import { useEffect, useMemo, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { getOrders } from "../https";
import { QK } from "../constants/queryKeys";
import { useToday } from "./useToday";
import { useOpenOrders } from "./useOpenOrders";
import type { Order } from "../types";

export const SEARCH_LIMIT = 100; // the server sends no more than this
const SEARCH_DELAY_MS = 400;
const MIN_SEARCH_LENGTH = 2;

/** The orders on screen: one day's, plus everything still open when that day is today, or a search. */
export function useOrdersList() {
  // null follows today, so the screen rolls over at midnight.
  const [pickedDate, setPickedDate] = useState<string | null>(null);
  const today = useToday();
  const selectedDate = pickedDate ?? today;
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const isToday = selectedDate === today;
  const isSearchMode = debouncedSearch.length >= MIN_SEARCH_LENGTH;

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(searchInput), SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [searchInput]);

  const { data: resData, isLoading, isError, error } = useQuery({
    queryKey: [QK.orders, selectedDate],
    queryFn: () => getOrders({ startDate: selectedDate, endDate: selectedDate }),
    placeholderData: keepPreviousData,
    refetchInterval: isToday ? 30_000 : false,
    enabled: !isSearchMode,
  });

  const { data: searchData, isLoading: searchLoading } = useQuery({
    queryKey: [QK.orders, "search", debouncedSearch],
    queryFn: () => getOrders({ search: debouncedSearch }),
    placeholderData: keepPreviousData,
    enabled: isSearchMode,
  });

  const { orders: openOrders } = useOpenOrders(isToday && !isSearchMode);

  useEffect(() => {
    if (isError) enqueueSnackbar("Failed to load orders: " + (error as Error).message, { variant: "error" });
  }, [isError, error]);

  const orders = useMemo<Order[]>(() => {
    if (isSearchMode) return (searchData?.data?.data as Order[]) ?? [];
    const dateFiltered: Order[] = resData?.data?.data ?? [];
    if (!isToday) return dateFiltered;
    // Merge date-filtered + active orders (dedup by _id)
    const map = new Map<string, Order>();
    [...dateFiltered, ...openOrders].forEach((o) => map.set(o._id, o));
    return Array.from(map.values());
  }, [resData, openOrders, isToday, isSearchMode, searchData]);

  const clearSearch = () => {
    setSearchInput("");
    setDebouncedSearch("");
  };

  /** null goes back to following today. */
  const pickDate = (date: string | null) => {
    setPickedDate(date === today ? null : date);
    clearSearch();
  };

  return {
    orders,
    loading: isLoading || searchLoading,
    selectedDate,
    isToday,
    pickDate,
    searchInput,
    setSearchInput,
    clearSearch,
    search: debouncedSearch,
    isSearchMode,
  };
}
