import React, { useEffect } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { enqueueSnackbar } from "notistack";
import { StatStrip } from "../ui";
import { getAllExpenses, getDailyEarnings, getOrders } from "../../https";
import { QK } from "../../constants/queryKeys";
import { useOpenOrders } from "../../hooks/useOpenOrders";
import { useToday } from "../../hooks/useToday";
import { notCancelled, totalDue, withOpen } from "../../utils/order";
import { rupees } from "../../utils/money";
import type { Order } from "../../types";

const REFRESH_MS = 30_000;

function dayBefore(day: string) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const TodayStats: React.FC = () => {
  const todayStr = useToday();
  const yesterdayStr = dayBefore(todayStr);
  const { orders: openOrders } = useOpenOrders();

  const { data: earningsRes, isError } = useQuery({
    queryKey: [QK.earnings],
    queryFn: getDailyEarnings,
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });

  const { data: todayOrdersRes } = useQuery({
    queryKey: [QK.orders, "today", todayStr],
    queryFn: () => getOrders({ startDate: todayStr, endDate: todayStr }),
    placeholderData: keepPreviousData,
    refetchInterval: REFRESH_MS,
  });

  const { data: yesterdayOrdersRes } = useQuery({
    queryKey: [QK.orders, "yesterday", yesterdayStr],
    queryFn: () => getOrders({ startDate: yesterdayStr, endDate: yesterdayStr }),
    placeholderData: keepPreviousData,
  });

  const { data: todayExpensesRes } = useQuery({
    queryKey: [QK.expenses, "today", todayStr],
    queryFn: () => getAllExpenses({ startDate: todayStr, endDate: todayStr }),
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (isError) enqueueSnackbar("Failed to load earnings data", { variant: "error" });
  }, [isError]);

  // Money received today, as the server counts it: orders, counter sales and dues collected.
  const earningsData = earningsRes?.data?.data as { todayEarning?: number; percentageChange?: number } | undefined;
  const received = Math.floor(earningsData?.todayEarning ?? 0);
  const change = earningsData?.percentageChange ?? 0;
  const spent = Math.floor(Number((todayExpensesRes?.data as { total?: number })?.total ?? 0));
  const left = received - spent;

  const todayOrders: Order[] = todayOrdersRes?.data?.data ?? [];
  const yesterdayOrders: Order[] = yesterdayOrdersRes?.data?.data ?? [];
  const due = totalDue(withOpen(todayOrders, openOrders));

  return (
    <StatStrip stats={[
      {
        label: "Received today",
        value: rupees(received),
        tone: "good",
        hint: change !== 0 && received !== 0 ? `${change > 0 ? "▲" : "▼"} ${Math.round(Math.abs(change))}%` : undefined,
      },
      { label: "Spent today", value: rupees(spent) },
      { label: "Left", value: rupees(left), tone: left < 0 ? "bad" : "default" },
      { label: "Due", value: rupees(due), tone: due > 0 ? "bad" : "default" },
      { label: "Orders today", value: notCancelled(todayOrders).length, hint: `${notCancelled(yesterdayOrders).length} yesterday` },
    ]} />
  );
};

export default TodayStats;
