import React, { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from "recharts";
import { CHART_COLORS, RAW_MATERIAL_TYPE, typeLabel } from "./constants";
import { EmptyState } from "../ui";
import { rupees } from "../../utils/money";
import type { Expense } from "../../types";

const MAX_SLICES = 8;
const TOP_ITEMS = 5;

const TOOLTIP = {
  contentStyle: { backgroundColor: "hsl(var(--dhaba-card))", border: "1px solid hsl(var(--dhaba-border))", borderRadius: 8 },
  itemStyle: { color: "hsl(var(--dhaba-text))" },
};

const totalsBy = (expenses: Expense[], keyOf: (e: Expense) => string) => {
  const map: Record<string, number> = {};
  expenses.forEach((e) => { map[keyOf(e)] = (map[keyOf(e)] || 0) + e.amount; });
  return Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
};

/** Raw materials by item (Fish, Rice…), everything else by type. The tail is grouped to keep the chart readable. */
const slicesOf = (expenses: Expense[]) => {
  const sorted = totalsBy(expenses, (e) => (e.type === RAW_MATERIAL_TYPE ? e.name.trim() : typeLabel(e.type)));
  if (sorted.length <= MAX_SLICES) return sorted;
  const others = sorted.slice(MAX_SLICES).reduce((sum, d) => sum + d.value, 0);
  return [...sorted.slice(0, MAX_SLICES), { name: "Others", value: others }];
};

const topItemsOf = (expenses: Expense[]) => {
  const map: Record<string, { amount: number; quantity: number; unit: string; name: string }> = {};
  expenses.forEach((e) => {
    const name = e.name.trim();
    const item = (map[name.toLowerCase()] ??= { amount: 0, quantity: 0, unit: e.unit || "", name });
    item.amount += e.amount;
    if (e.quantity) item.quantity += e.quantity;
    if (!item.unit && e.unit) item.unit = e.unit;
  });
  return Object.values(map).sort((a, b) => b.amount - a.amount).slice(0, TOP_ITEMS);
};

const ExpenseCharts: React.FC<{ expenses: Expense[] }> = ({ expenses }) => {
  const slices = useMemo(() => slicesOf(expenses), [expenses]);
  const items = useMemo(() => topItemsOf(expenses), [expenses]);
  const byType = useMemo(() => totalsBy(expenses, (e) => typeLabel(e.type)), [expenses]);

  if (expenses.length === 0) return <EmptyState title="No expenses in this period" />;

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="surface rounded-xl p-4">
        <h2 className="mb-2 text-sm font-bold text-dhaba-muted">Where it went</h2>
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={slices} dataKey="value" nameKey="name" cx="50%" cy="45%" innerRadius={70} outerRadius={100} paddingAngle={2} stroke="none">
                {slices.map((slice, i) => <Cell key={slice.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Pie>
              <Tooltip {...TOOLTIP} formatter={(value) => rupees(Number(value))} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="surface rounded-xl p-4">
        <h2 className="mb-2 text-sm font-bold text-dhaba-muted">Top {TOP_ITEMS} items</h2>
        <div className="h-[320px]">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={items} layout="vertical">
              <XAxis type="number" hide />
              <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fill: "hsl(var(--dhaba-muted))", fontSize: 12 }} width={100} />
              <Tooltip
                {...TOOLTIP}
                cursor={{ fill: "hsl(var(--dhaba-surface-hover))" }}
                formatter={(value, _name, entry) => {
                  const item = entry.payload as (typeof items)[number];
                  return [`${rupees(Number(value))}${item.quantity ? ` (${item.quantity} ${item.unit})` : ""}`, "Spent"];
                }}
              />
              <Bar dataKey="amount" radius={[0, 4, 4, 0]}>
                {items.map((item, i) => <Cell key={item.name} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>
      <table className="surface w-full rounded-xl text-sm md:col-span-2">
        <thead>
          <tr className="text-left text-xs text-dhaba-muted">
            <th className="px-4 py-2 font-bold">Type</th>
            <th className="px-4 py-2 text-right font-bold">Total</th>
          </tr>
        </thead>
        <tbody>
          {byType.map(({ name, value }) => (
            <tr key={name} className="border-t border-dhaba-border/30">
              <td className="px-4 py-2 text-dhaba-text">{name}</td>
              <td className="px-4 py-2 text-right font-bold tabular-nums text-dhaba-text">{rupees(value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ExpenseCharts;
