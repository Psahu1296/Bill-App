import React from "react";
import {
  AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
  PieChart, Pie, Cell,
} from "recharts";
import { EmptyState } from "../ui";
import { DishTooltip, FinancialTooltip, OrdersTooltip, PaymentTooltip, type TopDish } from "./chartTooltips";

interface ChartData {
  labels: string[];
  income: number[];
  expenses: number[];
  orders: number[];
}

interface PaymentSplit {
  cash: number;
  upi: number;
  card: number;
  credit: number;
}

interface DashboardChartsProps {
  data: ChartData | undefined;
  isLoading: boolean;
  period: string;
  /** The range is charted by month, not by day. */
  monthly?: boolean;
  customRange?: { from: string; to: string };
  topDishes?: TopDish[];
  paymentSplit?: PaymentSplit;
}

const LABEL: Record<string, string> = {
  day: "Today (hourly)", week: "This Week (daily)",
  month: "This Month (daily)", year: "This Year (monthly)", lastYear: "Last Year (monthly)",
};

const PERIOD_LABEL: Record<string, string> = {
  day: "Today", week: "This Week", month: "This Month", year: "This Year", lastYear: "Last Year",
};

function customLabel(range: { from: string; to: string }, monthly: boolean): string {
  return `${range.from} → ${range.to} (${monthly ? "monthly" : "daily"})`;
}

const PAYMENT_COLORS: Record<string, string> = {
  cash:   "hsl(var(--dhaba-success))",
  upi:    "hsl(var(--dhaba-info))",
  card:   "hsl(var(--dhaba-accent))",
  credit: "hsl(var(--dhaba-danger))",
};

/** Short money for a chart axis: ₹1.2k, −₹600. */
function axisRupees(value: number): string {
  const size = Math.abs(value);
  const text = size >= 1000 ? `${Number((size / 1000).toFixed(1))}k` : String(size);
  return `${value < 0 ? "−" : ""}₹${text}`;
}

const DashboardCharts: React.FC<DashboardChartsProps> = ({
  data, isLoading, period, monthly = false, customRange, topDishes, paymentSplit,
}) => {
  const chartSubLabel = period === "custom" && customRange
    ? customLabel(customRange, monthly)
    : (LABEL[period] ?? period);
  const chartData = data?.labels.map((label, i) => ({
    label,
    income:   data.income[i]   ?? 0,
    expenses: data.expenses[i] ?? 0,
    profit:   (data.income[i] ?? 0) - (data.expenses[i] ?? 0),
    orders:   data.orders[i]   ?? 0,
  })) ?? [];

  const hasMoney = chartData.some((d) => d.income !== 0 || d.expenses !== 0);
  const hasOrders = chartData.some((d) => d.orders > 0);

  const tickStyle = { fill: "hsl(var(--dhaba-muted))", fontSize: 11 };

  const pieData = paymentSplit
    ? Object.entries(paymentSplit)
        .filter(([, v]) => v > 0)
        .map(([name, value]) => ({ name, value, fill: PAYMENT_COLORS[name] ?? "hsl(var(--dhaba-muted))" }))
    : [];

  const totalPayments = pieData.reduce((s, d) => s + d.value, 0);

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map(i => (
          <div key={i} className="surface rounded-2xl p-5 h-52 animate-pulse bg-dhaba-surface/40" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {data && !hasOrders && (
        <div className="surface rounded-2xl">
          <EmptyState title={period === "custom" || period === "lastYear"
            ? "No orders in this period."
            : "No orders yet in this period. Older ones are under Last year and Custom."} />
        </div>
      )}

      {/* ── Income vs Expenses + Profit ── */}
      {hasMoney && <div className="surface rounded-2xl p-5">
        <div className="mb-4">
          <h3 className="font-display font-bold text-dhaba-text text-base">Income vs Expenses</h3>
          <p className="text-xs text-dhaba-muted mt-0.5">{chartSubLabel}</p>
        </div>
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="incomeGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="hsl(var(--dhaba-success))" stopOpacity={0.25} />
                <stop offset="95%" stopColor="hsl(var(--dhaba-success))" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="expenseGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="hsl(var(--dhaba-danger))" stopOpacity={0.25} />
                <stop offset="95%" stopColor="hsl(var(--dhaba-danger))" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="profitGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="hsl(var(--dhaba-info))" stopOpacity={0.2} />
                <stop offset="95%" stopColor="hsl(var(--dhaba-info))" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--dhaba-border) / 0.4)" vertical={false} />
            <XAxis dataKey="label" tick={tickStyle} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <YAxis
              tick={tickStyle} axisLine={false} tickLine={false} width={55}
              tickFormatter={axisRupees}
            />
            <Tooltip content={<FinancialTooltip />} cursor={{ stroke: "hsl(var(--dhaba-border))", strokeWidth: 1 }} />
            <Legend
              iconType="circle" iconSize={8}
              formatter={v => <span style={{ color: "hsl(var(--dhaba-muted))", fontSize: 11, textTransform: "capitalize" }}>{v}</span>}
            />
            <Area type="monotone" dataKey="income"   stroke="hsl(var(--dhaba-success))" strokeWidth={2} fill="url(#incomeGrad)"  dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
            <Area type="monotone" dataKey="expenses" stroke="hsl(var(--dhaba-danger))"   strokeWidth={2} fill="url(#expenseGrad)" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
            <Area type="monotone" dataKey="profit"   stroke="hsl(var(--dhaba-info))" strokeWidth={1.5} strokeDasharray="4 3" fill="url(#profitGrad)" dot={false} activeDot={{ r: 4, strokeWidth: 0 }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>}

      {/* ── Order Count ── */}
      {hasOrders && <div className="surface rounded-2xl p-5">
        <div className="mb-4">
          <h3 className="font-display font-bold text-dhaba-text text-base">Orders</h3>
          <p className="text-xs text-dhaba-muted mt-0.5">{chartSubLabel}</p>
        </div>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 0 }} barCategoryGap="40%">
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--dhaba-border) / 0.4)" vertical={false} />
            <XAxis dataKey="label" tick={tickStyle} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <YAxis tick={tickStyle} axisLine={false} tickLine={false} width={30} allowDecimals={false} />
            <Tooltip content={<OrdersTooltip />} cursor={{ fill: "hsl(var(--dhaba-border) / 0.3)" }} />
            <Bar dataKey="orders" fill="hsl(var(--dhaba-accent))" radius={[4, 4, 0, 0]} maxBarSize={32} />
          </BarChart>
        </ResponsiveContainer>
      </div>}

      {/* ── Top Dishes by Revenue ── */}
      {topDishes && topDishes.length > 0 && (
        <div className="surface rounded-2xl p-5">
          <div className="mb-4">
            <h3 className="font-display font-bold text-dhaba-text text-base">Top Dishes by Revenue</h3>
            <p className="text-xs text-dhaba-muted mt-0.5">
              {period === "custom" && customRange
                ? `${customRange.from} → ${customRange.to}`
                : (PERIOD_LABEL[period] ?? period)}
            </p>
          </div>
          <ResponsiveContainer width="100%" height={topDishes.length * 44 + 20}>
            <BarChart
              data={topDishes}
              layout="vertical"
              margin={{ top: 0, right: 20, left: 0, bottom: 0 }}
              barCategoryGap="25%"
            >
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--dhaba-border) / 0.4)" horizontal={false} />
              <XAxis
                type="number" tick={tickStyle} axisLine={false} tickLine={false}
                tickFormatter={axisRupees}
              />
              <YAxis
                type="category" dataKey="name" tick={tickStyle} axisLine={false} tickLine={false}
                width={110}
                tickFormatter={v => v.length > 14 ? v.slice(0, 13) + "…" : v}
              />
              <Tooltip content={<DishTooltip />} cursor={{ fill: "hsl(var(--dhaba-border) / 0.3)" }} />
              <Bar dataKey="totalRevenue" fill="hsl(var(--dhaba-accent))" radius={[0, 4, 4, 0]} maxBarSize={20} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── Payment Split ── */}
      {pieData.length > 0 && (
        <div className="surface rounded-2xl p-5">
          <div className="mb-2">
            <h3 className="font-display font-bold text-dhaba-text text-base">Payment Methods</h3>
            <p className="text-xs text-dhaba-muted mt-0.5">Today's order split</p>
          </div>
          <div className="flex items-center gap-4">
            <ResponsiveContainer width={140} height={140}>
              <PieChart>
                <Pie
                  data={pieData} cx="50%" cy="50%"
                  innerRadius={40} outerRadius={62}
                  dataKey="value" paddingAngle={3}
                >
                  {pieData.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} stroke="transparent" />
                  ))}
                </Pie>
                <Tooltip content={<PaymentTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="flex flex-col gap-2 flex-1">
              {pieData.map((d) => (
                <div key={d.name} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ background: d.fill }} />
                    <span className="text-xs text-dhaba-muted capitalize">{d.name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-bold text-dhaba-text">{d.value}</span>
                    <span className="text-xs text-dhaba-muted">
                      ({Math.round((d.value / totalPayments) * 100)}%)
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DashboardCharts;
