/** One day of the server's daily summary, as far as the dashboard needs it. */
export interface DaySummary {
  date: string;
  revenue: number;
  order_count: number;
  expenses: { total: number };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Past about three months, a point for each day is too many to read. */
export const isLongRange = (days: DaySummary[]) => days.length > 92;

/** Adds the days up into months, in order, with the month (YYYY-MM) as the date. */
export function byMonth(days: DaySummary[]): DaySummary[] {
  const months = new Map<string, DaySummary>();
  for (const day of days) {
    const date = day.date.slice(0, 7);
    const month = months.get(date) ?? { date, revenue: 0, order_count: 0, expenses: { total: 0 } };
    months.set(date, {
      date,
      revenue: month.revenue + day.revenue,
      order_count: month.order_count + day.order_count,
      expenses: { total: month.expenses.total + day.expenses.total },
    });
  }
  return [...months.values()];
}

/** "2026-03" reads "Mar 26"; "2026-03-10" reads "03-10". */
const labelOf = (date: string) =>
  date.length === 7 ? `${MONTHS[Number(date.slice(5)) - 1]} ${date.slice(2, 4)}` : date.slice(5);

export const toChart = (rows: DaySummary[]) => ({
  labels: rows.map((r) => labelOf(r.date)),
  income: rows.map((r) => r.revenue),
  expenses: rows.map((r) => r.expenses.total),
  orders: rows.map((r) => r.order_count),
});
