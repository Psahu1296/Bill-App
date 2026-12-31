import React from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  getDashboardEarningsSummary,
  getExpensesByPeriod,
  getOrders,
  getDishes,
  getTables,
  getDashboardChartData,
  getTopRevenueDishes,
  getDailySummary,
  getDailySummaryRange,
} from "../../https";
import DashboardCharts from "./DashboardCharts";
import type { Dish, Order, Table } from "../../types";
import { QK } from "../../constants/queryKeys";
import { daysAgo, isoDay } from "../../utils/dates";
import { rupees } from "../../utils/money";
import { inputClass, StatStrip, Tabs } from "../ui";

const PERIOD_TABS = [
  { id: "day", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
  { id: "custom", label: "Custom" },
];

const TypeMap: Record<string, string> = {
  day: "daily", week: "weekly", month: "monthly", year: "yearly",
};

interface DailySummaryItem {
  date: string;
  revenue: number;
  order_count: number;
  expenses: { total: number };
}

function getPeriodRange(period: string): { from: string; to: string } {
  const today = new Date();
  const todayStr = isoDay(today);
  switch (period) {
    case "week": {
      const day = today.getDay();
      const monday = new Date(today);
      monday.setDate(today.getDate() - (day === 0 ? 6 : day - 1));
      return { from: isoDay(monday), to: todayStr };
    }
    case "month":
      return { from: isoDay(new Date(today.getFullYear(), today.getMonth(), 1)), to: todayStr };
    case "year":
      return { from: isoDay(new Date(today.getFullYear(), 0, 1)), to: todayStr };
    default:
      return { from: todayStr, to: todayStr };
  }
}

const Metrics: React.FC = () => {
  const [period, setPeriod] = React.useState("day");
  const isCustom = period === "custom";

  const todayStr = isoDay();
  const [customFrom, setCustomFrom] = React.useState(() => daysAgo(6));
  const [customTo, setCustomTo] = React.useState(todayStr);

  // ── Preset financial data ────────────────────────────────────────────────────
  const { data: expensesRes } = useQuery({
    queryKey: [QK.expensesSummary, period],
    queryFn: () => getExpensesByPeriod(period),
    enabled: !isCustom,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  const { data: earningsRes } = useQuery({
    queryKey: [QK.dashboardEarnings],
    queryFn: getDashboardEarningsSummary,
    enabled: !isCustom,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Preset chart ─────────────────────────────────────────────────────────────
  const { data: chartRes, isLoading: presetChartLoading } = useQuery({
    queryKey: [QK.dashboardChart, period],
    queryFn: () => getDashboardChartData(period),
    enabled: !isCustom,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Custom range chart (daily summary range) ─────────────────────────────────
  const { data: rangeRes, isLoading: rangeLoading } = useQuery({
    queryKey: [QK.dailySummaryRange, customFrom, customTo],
    queryFn: () => getDailySummaryRange(customFrom, customTo),
    enabled: isCustom,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Live inventory / order counts ────────────────────────────────────────────
  const { data: dishesRes } = useQuery({
    queryKey: [QK.dishes],
    queryFn: getDishes,
    placeholderData: keepPreviousData,
    refetchInterval: 120_000,
  });

  const { data: tablesRes } = useQuery({
    queryKey: [QK.tables],
    queryFn: getTables,
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const { data: ordersRes } = useQuery({
    queryKey: [QK.orders, "in-progress"],
    queryFn: () => getOrders({ orderStatus: "In Progress" }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const { data: readyRes } = useQuery({
    queryKey: [QK.orders, "ready"],
    queryFn: () => getOrders({ orderStatus: "Ready" }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  // ── Top dishes (respects preset period OR custom range) ──────────────────────
  const periodRange = getPeriodRange(period);
  const dishesFrom = isCustom ? customFrom : periodRange.from;
  const dishesTo   = isCustom ? customTo   : periodRange.to;

  const { data: topDishesRes } = useQuery({
    queryKey: [QK.topRevenueDishes, dishesFrom, dishesTo],
    queryFn: () => getTopRevenueDishes({ limit: 6, from: dishesFrom, to: dishesTo }),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Today's daily summary for payment split donut ────────────────────────────
  const { data: dailySummaryRes } = useQuery({
    queryKey: [QK.dailySummary, todayStr],
    queryFn: () => getDailySummary(todayStr),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Derived values ───────────────────────────────────────────────────────────
  const rangeItems = (rangeRes?.data as { data?: DailySummaryItem[] } | undefined)?.data ?? [];

  // Financial cards
  const earningsData = earningsRes?.data?.data as Record<string, { total: number; percentageChange: number }> | undefined;
  const earnings     = earningsData?.[TypeMap[period]];

  const displayIncome: number = isCustom
    ? rangeItems.reduce((s, d) => s + d.revenue, 0)
    : Math.floor(earnings?.total ?? 0);

  const displayExpenses: number | undefined = isCustom
    ? rangeItems.reduce((s, d) => s + d.expenses.total, 0)
    : (expensesRes?.data?.data as { totalExpenses?: number } | undefined)?.totalExpenses;

  const percent = isCustom ? 0 : Math.round(earnings?.percentageChange ?? 0);

  // Chart data
  const presetChartData = (chartRes?.data as { data?: { labels: string[]; income: number[]; expenses: number[]; orders: number[] } })?.data;

  const customChartData = isCustom && rangeItems.length > 0
    ? {
        labels:   rangeItems.map(d => d.date.slice(5)),
        income:   rangeItems.map(d => d.revenue),
        expenses: rangeItems.map(d => d.expenses.total),
        orders:   rangeItems.map(d => d.order_count),
      }
    : undefined;

  const chartData   = isCustom ? customChartData : presetChartData;
  const chartLoading = isCustom ? rangeLoading : presetChartLoading;

  // Live cards
  const dishes     = (dishesRes?.data?.data  as Dish[]  | undefined) ?? [];
  // Parcel is stored as a table but nobody sits at it.
  const tables     = ((tablesRes?.data?.data as Table[] | undefined) ?? []).filter((t) => !t.isVirtual);
  const inProgress = (ordersRes?.data?.data  as Order[] | undefined) ?? [];
  const ready      = (readyRes?.data?.data   as Order[] | undefined) ?? [];

  const totalDishes     = dishes.length;
  const availableDishes = dishes.filter((d) => d.isAvailable).length;
  const totalTables     = tables.length;
  const bookedTables    = tables.filter((t) => t.status === "Booked").length;
  const activeOrders    = inProgress.length + ready.length;
  const uniqueCategories = new Set(dishes.map((d) => d.type)).size;

  const chartPeriodLabel = isCustom ? "custom" : period;
  const dateClass = `${inputClass} !w-auto`;
  const summary = (dailySummaryRes?.data as { data?: { avg_order_value: number } })?.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Tabs label="Period" items={PERIOD_TABS} value={period} onChange={setPeriod} />
        {isCustom && (
          <div className="flex items-center gap-2 text-sm text-dhaba-muted">
            <input type="date" aria-label="From" value={customFrom} max={customTo} onChange={(e) => setCustomFrom(e.target.value)} className={dateClass} />
            to
            <input type="date" aria-label="To" value={customTo} min={customFrom} max={todayStr} onChange={(e) => setCustomTo(e.target.value)} className={dateClass} />
          </div>
        )}
      </div>

      <StatStrip stats={[
        { label: "Income", value: rupees(displayIncome), tone: "good", hint: percent ? `${percent > 0 ? "+" : ""}${percent}%` : undefined },
        { label: "Expenses", value: displayExpenses != null ? rupees(Math.floor(displayExpenses)) : "No data", tone: "bad" },
        ...(summary?.avg_order_value != null ? [{ label: "Avg order today", value: rupees(summary.avg_order_value) }] : []),
        { label: "Active orders", value: activeOrders, tone: "accent", hint: ready.length > 0 ? `${ready.length} ready` : undefined },
        { label: "Tables occupied", value: `${bookedTables} / ${totalTables}` },
        { label: "Dishes available", value: `${availableDishes} / ${totalDishes}` },
        { label: "Dish types", value: uniqueCategories },
      ]} />

      {/* ── Charts ── */}
      <DashboardCharts
        data={chartData}
        isLoading={chartLoading}
        period={chartPeriodLabel}
        customRange={isCustom ? { from: customFrom, to: customTo } : undefined}
        topDishes={(topDishesRes?.data as { data?: { name: string; totalRevenue: number; totalQuantity: number; orderCount: number }[] })?.data}
        paymentSplit={(dailySummaryRes?.data as { data?: { payment_split: { cash: number; upi: number; card: number; credit: number } } })?.data?.payment_split}
      />
    </div>
  );
};

export default Metrics;
