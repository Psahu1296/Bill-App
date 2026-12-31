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
import { daysAgo, isoDay, lastYearRange } from "../../utils/dates";
import { byMonth, isLongRange, toChart, type DaySummary } from "../../utils/dashboardRange";
import { rupees } from "../../utils/money";
import { Button, inputClass, StatStrip, Tabs } from "../ui";

const PERIOD_TABS = [
  { id: "day", label: "Today" },
  { id: "week", label: "This week" },
  { id: "month", label: "This month" },
  { id: "year", label: "This year" },
  { id: "lastYear", label: "Last year" },
  { id: "custom", label: "Custom" },
];

const TypeMap: Record<string, string> = {
  day: "daily", week: "weekly", month: "monthly", year: "yearly",
};

/** Shown for a number that has not loaded: ₹0 would read as no sales. */
const NOT_LOADED = "–";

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
  // Last year and Custom are read as a range of days; the other tabs have their own totals.
  const isRange = isCustom || period === "lastYear";

  const todayStr = isoDay();
  const [customFrom, setCustomFrom] = React.useState(() => daysAgo(6));
  const [customTo, setCustomTo] = React.useState(todayStr);
  const range = isCustom ? { from: customFrom, to: customTo } : lastYearRange();
  const rangeValid = Boolean(range.from && range.to && range.from <= range.to);

  // ── Preset financial data ────────────────────────────────────────────────────
  const expensesQ = useQuery({
    queryKey: [QK.expensesSummary, period],
    queryFn: () => getExpensesByPeriod(period),
    enabled: !isRange,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  const earningsQ = useQuery({
    queryKey: [QK.dashboardEarnings],
    queryFn: getDashboardEarningsSummary,
    enabled: !isRange,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Preset chart ─────────────────────────────────────────────────────────────
  const chartQ = useQuery({
    queryKey: [QK.dashboardChart, period],
    queryFn: () => getDashboardChartData(period),
    enabled: !isRange,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Last year and Custom (daily summary range) ─────────────────────────────────
  const rangeQ = useQuery({
    queryKey: [QK.dailySummaryRange, range.from, range.to],
    queryFn: () => getDailySummaryRange(range.from, range.to),
    enabled: isRange && rangeValid,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Live inventory / order counts ────────────────────────────────────────────
  const dishesQ = useQuery({
    queryKey: [QK.dishes],
    queryFn: getDishes,
    placeholderData: keepPreviousData,
    refetchInterval: 120_000,
  });

  const tablesQ = useQuery({
    queryKey: [QK.tables],
    queryFn: getTables,
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const ordersQ = useQuery({
    queryKey: [QK.orders, "in-progress"],
    queryFn: () => getOrders({ orderStatus: "In Progress" }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const readyQ = useQuery({
    queryKey: [QK.orders, "ready"],
    queryFn: () => getOrders({ orderStatus: "Ready" }),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  // ── Top dishes (respects preset period OR custom range) ──────────────────────
  const periodRange = getPeriodRange(period);
  const dishesFrom = isRange ? range.from : periodRange.from;
  const dishesTo   = isRange ? range.to   : periodRange.to;

  const topDishesQ = useQuery({
    queryKey: [QK.topRevenueDishes, dishesFrom, dishesTo],
    queryFn: () => getTopRevenueDishes({ limit: 6, from: dishesFrom, to: dishesTo }),
    enabled: !isRange || rangeValid,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Today's daily summary for payment split donut ────────────────────────────
  const dailySummaryQ = useQuery({
    queryKey: [QK.dailySummary, todayStr],
    queryFn: () => getDailySummary(todayStr),
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  });

  // ── Derived values ───────────────────────────────────────────────────────────
  const rangeItems = rangeValid ? (rangeQ.data?.data as { data?: DaySummary[] } | undefined)?.data : undefined;
  const monthly = rangeItems !== undefined && isLongRange(rangeItems);

  // Financial cards. Undefined means not loaded, which is not the same as zero.
  const earningsData = earningsQ.data?.data?.data as Record<string, { total: number; percentageChange: number }> | undefined;
  const earnings     = earningsData?.[TypeMap[period]];

  const income = isRange
    ? rangeItems?.reduce((s, d) => s + d.revenue, 0)
    : earnings?.total;

  const expenses = isRange
    ? rangeItems?.reduce((s, d) => s + d.expenses.total, 0)
    : (expensesQ.data?.data?.data as { totalExpenses?: number } | undefined)?.totalExpenses;

  const percent = isRange ? 0 : Math.round(earnings?.percentageChange ?? 0);

  // Chart data
  const presetChartData = (chartQ.data?.data as { data?: { labels: string[]; income: number[]; expenses: number[]; orders: number[] } })?.data;
  const rangeChartData  = rangeItems && toChart(monthly ? byMonth(rangeItems) : rangeItems);

  const chartData    = isRange ? rangeChartData : presetChartData;
  const chartLoading = isRange ? rangeQ.isLoading : chartQ.isLoading;

  // A failed refresh keeps the last numbers, so only what has nothing to show counts.
  const failed = [
    ...(isRange ? (rangeValid ? [rangeQ] : []) : [earningsQ, expensesQ, chartQ]),
    dishesQ, tablesQ, ordersQ, readyQ, topDishesQ, dailySummaryQ,
  ].filter((q) => q.isError && !q.data);

  // Live cards
  const dishes     = (dishesQ.data?.data?.data  as Dish[]  | undefined) ?? [];
  // Parcel is stored as a table but nobody sits at it.
  const tables     = ((tablesQ.data?.data?.data as Table[] | undefined) ?? []).filter((t) => !t.isVirtual);
  const inProgress = (ordersQ.data?.data?.data  as Order[] | undefined) ?? [];
  const ready      = (readyQ.data?.data?.data   as Order[] | undefined) ?? [];

  const totalDishes     = dishes.length;
  const availableDishes = dishes.filter((d) => d.isAvailable).length;
  const totalTables     = tables.length;
  const bookedTables    = tables.filter((t) => t.status === "Booked").length;
  const activeOrders    = inProgress.length + ready.length;
  const uniqueCategories = new Set(dishes.map((d) => d.type)).size;

  const dateClass = `${inputClass} !w-auto`;
  const summary = (dailySummaryQ.data?.data as { data?: { avg_order_value: number } })?.data;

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

      {isCustom && !rangeValid && (
        <p className="text-sm text-dhaba-muted">Pick a From date that is on or before the To date.</p>
      )}

      {failed.length > 0 && (
        <div role="alert" className="surface flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
          <p className="text-sm font-semibold text-dhaba-danger-text">Some numbers didn't load. Check the internet and try again.</p>
          <Button onClick={() => failed.forEach((q) => void q.refetch())}>Try again</Button>
        </div>
      )}

      <StatStrip stats={[
        { label: "Income", value: income === undefined ? NOT_LOADED : rupees(Math.floor(income)), tone: "good", hint: percent ? `${percent > 0 ? "+" : ""}${percent}%` : undefined },
        { label: "Expenses", value: expenses === undefined ? NOT_LOADED : rupees(Math.floor(expenses)), tone: "bad" },
        ...(summary?.avg_order_value != null ? [{ label: "Avg order today", value: rupees(summary.avg_order_value) }] : []),
        { label: "Active orders", value: ordersQ.data && readyQ.data ? activeOrders : NOT_LOADED, tone: "accent", hint: ready.length > 0 ? `${ready.length} ready` : undefined },
        { label: "Tables occupied", value: tablesQ.data ? `${bookedTables} / ${totalTables}` : NOT_LOADED },
        { label: "Dishes available", value: dishesQ.data ? `${availableDishes} / ${totalDishes}` : NOT_LOADED },
        { label: "Dish types", value: dishesQ.data ? uniqueCategories : NOT_LOADED },
      ]} />

      {/* ── Charts ── */}
      <DashboardCharts
        data={chartData}
        isLoading={chartLoading}
        period={period}
        monthly={monthly}
        customRange={isCustom ? { from: customFrom, to: customTo } : undefined}
        topDishes={isRange && !rangeValid ? undefined : (topDishesQ.data?.data as { data?: { name: string; totalRevenue: number; totalQuantity: number; orderCount: number }[] })?.data}
        paymentSplit={(dailySummaryQ.data?.data as { data?: { payment_split: { cash: number; upi: number; card: number; credit: number } } })?.data?.payment_split}
      />
    </div>
  );
};

export default Metrics;
