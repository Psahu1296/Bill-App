export type Period = "today" | "week" | "month" | "year" | "all";

const pad = (n: number) => String(n).padStart(2, "0");

/** YYYY-MM-DD as the clock on the wall reads it. toISOString() would give the UTC day. */
export const isoDay = (date: Date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const getTodayISO = () => isoDay();

export const daysAgo = (n: number, now: Date = new Date()) =>
  isoDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n));

const STARTS: Record<Exclude<Period, "all">, (now: Date) => string> = {
  today: (now) => isoDay(now),
  week: (now) => daysAgo(6, now),
  month: (now) => isoDay(new Date(now.getFullYear(), now.getMonth(), 1)),
  year: (now) => isoDay(new Date(now.getFullYear(), 0, 1)),
};

/** The startDate and endDate filters for a period; none for all time. */
export const periodDates = (period: Period, now: Date = new Date()): Record<string, string> =>
  period === "all" ? {} : { startDate: STARTS[period](now), endDate: isoDay(now) };

/** 1 January to 31 December of the year before this one. */
export const lastYearRange = (now: Date = new Date()) => {
  const year = now.getFullYear() - 1;
  return { from: `${year}-01-01`, to: `${year}-12-31` };
};

/** The delete range for orders more than 30 days old. The server includes the whole of `endDate`. */
export const oldOrdersRange = (now: Date = new Date()) => ({ startDate: "2020-01-01", endDate: daysAgo(31, now) });
