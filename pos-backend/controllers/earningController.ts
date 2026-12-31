import { addDays, addMonths, getDaysInMonth } from "date-fns";
import { Request, Response, NextFunction } from "express";
import createHttpError from "http-errors";
import {
  startOfDay, endOfDay, subDays,
  startOfWeek, subWeeks,
  startOfMonth, endOfMonth, subMonths,
  startOfYear, subYears,
  format,
} from "date-fns";
import { toZonedTime, fromZonedTime } from "date-fns-tz";
import { Order, Expense } from "../models";
import { receivedBy, Unit } from "../services/earnings";
import {
  TIMEZONE,
  getZonedStartOfDayUtc, getZonedEndOfDayUtc,
  getZonedStartOfWeekUtc, getZonedEndOfWeekUtc,
  getZonedStartOfMonthUtc, getZonedEndOfMonthUtc,
  getZonedStartOfYearUtc, getZonedEndOfYearUtc,
} from "../utils/istDays";

const calculatePercentageChange = (current: number, previous: number): number => {
  if (previous === 0 && current === 0) return 0;
  if (previous === 0) return 100;
  return parseFloat((((current - previous) / previous) * 100).toFixed(2));
};

/** The key receivedBy() uses for this instant. */
const keyOf = (date: Date, unit: Unit = "day") =>
  format(toZonedTime(date, TIMEZONE), unit === "day" ? "yyyy-MM-dd" : "yyyy-MM-dd'T'HH");

/** Total of the entries from start to end, both included. */
const totalIn = (received: Map<string, number>, start: Date, end: Date, unit: Unit = "day") => {
  const from = keyOf(start, unit);
  const to = keyOf(end, unit);
  let total = 0;
  for (const [key, value] of received) if (key >= from && key <= to) total += value;
  return total;
};

export const getDailyEarnings = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const today     = new Date();
    const yesterday = subDays(today, 1);
    const received  = await receivedBy("day", getZonedStartOfDayUtc(yesterday), getZonedEndOfDayUtc(today));

    const todayEarning     = received.get(keyOf(today)) ?? 0;
    const yesterdayEarning = received.get(keyOf(yesterday)) ?? 0;
    const percentageChange = calculatePercentageChange(todayEarning, yesterdayEarning);

    res.status(200).json({ success: true, data: { todayEarning, yesterdayEarning, percentageChange } });
  } catch (error) {
    next(error);
  }
};

export const getPeriodEarnings = async (req: Request, res: Response, next: NextFunction) => {
  const { periodType } = req.params;
  const numPeriods = parseInt(req.query.numPeriods as string) ||
    (periodType === "day" ? 7 : periodType === "week" ? 4 : periodType === "month" ? 12 : 5);

  try {
    let groupByFormat: string;
    let startOf: (date: Date) => Date;
    let endOf: (date: Date) => Date;

    switch (periodType) {
      case "day":
        groupByFormat = "yyyy-MM-dd";
        startOf = getZonedStartOfDayUtc;
        endOf = getZonedEndOfDayUtc;
        break;
      case "week":
        groupByFormat = "yyyy-II";
        startOf = getZonedStartOfWeekUtc;
        endOf = getZonedEndOfWeekUtc;
        break;
      case "month":
        groupByFormat = "yyyy-MM";
        startOf = getZonedStartOfMonthUtc;
        endOf = getZonedEndOfMonthUtc;
        break;
      case "year":
        groupByFormat = "yyyy";
        startOf = getZonedStartOfYearUtc;
        endOf = getZonedEndOfYearUtc;
        break;
      default:
        return next(createHttpError(400, "Invalid periodType. Use 'day', 'week', 'month', or 'year'."));
    }

    // Walk back from today: the period before one ends 1 ms before it starts.
    const periods: { start: Date; end: Date }[] = [];
    let anchor = new Date();
    for (let i = 0; i < numPeriods; i++) {
      const start = startOf(anchor);
      periods.unshift({ start, end: endOf(anchor) });
      anchor = new Date(start.getTime() - 1);
    }

    const received = await receivedBy("day", periods[0].start, periods[periods.length - 1].end);
    const formattedEarnings = periods.map(({ start, end }) => ({
      period: format(toZonedTime(start, TIMEZONE), groupByFormat),
      earnings: totalIn(received, start, end),
    }));

    res.status(200).json({ success: true, data: formattedEarnings });
  } catch (error) {
    next(error);
  }
};

export const getDashboardEarningsSummary = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const today = new Date();

    const periodAndPrevious = (startOf: (d: Date) => Date, endOf: (d: Date) => Date) => {
      const start = startOf(today);
      const before = new Date(start.getTime() - 1);
      return { current: { start, end: endOf(today) }, previous: { start: startOf(before), end: endOf(before) } };
    };
    const day   = periodAndPrevious(getZonedStartOfDayUtc,   getZonedEndOfDayUtc);
    const week  = periodAndPrevious(getZonedStartOfWeekUtc,  getZonedEndOfWeekUtc);
    const month = periodAndPrevious(getZonedStartOfMonthUtc, getZonedEndOfMonthUtc);
    const year  = periodAndPrevious(getZonedStartOfYearUtc,  getZonedEndOfYearUtc);

    // Last year holds every earlier period, except the week that spans New Year.
    const start = new Date(Math.min(year.previous.start.getTime(), week.previous.start.getTime()));
    const received = await receivedBy("day", start, year.current.end);

    const summarise = ({ current, previous }: typeof day) => {
      const total = totalIn(received, current.start, current.end);
      return { total, percentageChange: calculatePercentageChange(total, totalIn(received, previous.start, previous.end)) };
    };

    res.status(200).json({
      success: true,
      data: { daily: summarise(day), weekly: summarise(week), monthly: summarise(month), yearly: summarise(year) },
    });
  } catch (error) {
    next(error);
  }
};

export const getEarningsRange = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { from, to } = req.query as { from?: string; to?: string };
    if (!from || !to) return next(createHttpError(400, "Both from and to query params are required."));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      return next(createHttpError(400, "Invalid date format. Use YYYY-MM-DD."));
    }

    const fromDate = new Date(from);
    const toDate = new Date(to);
    const diffDays = Math.round((toDate.getTime() - fromDate.getTime()) / 86400000);
    if (diffDays < 0) return next(createHttpError(400, "from must be before or equal to to."));

    const revenueMap = await receivedBy("day", getZonedStartOfDayUtc(fromDate), getZonedEndOfDayUtc(toDate));

    // Zero-fill every date in the range
    const result: { date: string; revenue: number }[] = [];
    for (let i = 0; i <= diffDays; i++) {
      const dateStr = format(addDays(fromDate, i), "yyyy-MM-dd");
      result.push({ date: dateStr, revenue: revenueMap.get(dateStr) ?? 0 });
    }

    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

export const getChartData = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const period = (req.query.period as string) || "day";
    const now = new Date();
    const zonedNow = toZonedTime(now, TIMEZONE);

    type Bucket = { start: Date; end: Date };
    const unit: Unit = period === "day" ? "hour" : "day";
    let labels: string[];
    let buckets: Bucket[];

    const zonedToUtc = (d: Date) => fromZonedTime(d, TIMEZONE);

    switch (period) {
      case "day": {
        const dayStart = startOfDay(zonedNow);
        labels = Array.from({ length: 24 }, (_, i) => {
          const h = i % 12 || 12;
          return `${h}${i < 12 ? "am" : "pm"}`;
        });
        buckets = Array.from({ length: 24 }, (_, i) => ({
          start: zonedToUtc(new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate(), i, 0, 0, 0)),
          end:   zonedToUtc(new Date(dayStart.getFullYear(), dayStart.getMonth(), dayStart.getDate(), i, 59, 59, 999)),
        }));
        break;
      }
      case "week": {
        const weekStart = startOfWeek(zonedNow, { weekStartsOn: 1 });
        labels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
        buckets = Array.from({ length: 7 }, (_, i) => {
          const day = addDays(weekStart, i);
          return { start: zonedToUtc(startOfDay(day)), end: zonedToUtc(endOfDay(day)) };
        });
        break;
      }
      case "month": {
        const monthStart = startOfMonth(zonedNow);
        const days = getDaysInMonth(zonedNow);
        labels = Array.from({ length: days }, (_, i) => String(i + 1));
        buckets = Array.from({ length: days }, (_, i) => {
          const day = addDays(monthStart, i);
          return { start: zonedToUtc(startOfDay(day)), end: zonedToUtc(endOfDay(day)) };
        });
        break;
      }
      case "year": {
        const yearStart = startOfYear(zonedNow);
        labels = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        buckets = Array.from({ length: 12 }, (_, i) => {
          const month = addMonths(yearStart, i);
          return { start: zonedToUtc(startOfMonth(month)), end: zonedToUtc(endOfMonth(month)) };
        });
        break;
      }
      default:
        return next(createHttpError(400, "Invalid period. Use day, week, month, or year."));
    }

    const rangeStart = buckets[0].start;
    const rangeEnd   = buckets[buckets.length - 1].end;

    const [received, expenseRaw, orderRaw] = await Promise.all([
      receivedBy(unit, rangeStart, rangeEnd),
      Expense.find(
        { expenseDate: { $gte: rangeStart, $lte: rangeEnd } },
        { expenseDate: 1, amount: 1 }
      ).lean(),
      Order.find(
        { orderDate: { $gte: rangeStart, $lte: rangeEnd }, orderStatus: { $ne: "Cancelled" } },
        { orderDate: 1 }
      ).lean(),
    ]);

    const bucket = <T extends { date: Date }>(rows: T[], getDate: (r: T) => Date) =>
      buckets.map(({ start, end }) =>
        rows.filter(r => { const d = getDate(r); return d >= start && d <= end; })
      );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const expenseBuckets = bucket(expenseRaw as any[], r => new Date((r as any).expenseDate));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const orderBuckets   = bucket(orderRaw   as any[], r => new Date((r as any).orderDate));

    res.status(200).json({
      success: true,
      data: {
        labels,
        income:   buckets.map(({ start, end }) => Math.round(totalIn(received, start, end, unit))),
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expenses: expenseBuckets.map(b => Math.round(b.reduce((s, r) => s + ((r as any).amount ?? 0), 0))),
        orders:   orderBuckets.map(b   => b.length),
      },
    });
  } catch (error) {
    next(error);
  }
};
