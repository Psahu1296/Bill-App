import {
  startOfDay, endOfDay, startOfWeek, endOfWeek,
  startOfMonth, endOfMonth, startOfYear, endOfYear,
} from "date-fns";
import { toZonedTime, fromZonedTime } from "date-fns-tz";

export const TIMEZONE = "Asia/Kolkata";

export const getZonedStartOfDayUtc   = (date: Date) => fromZonedTime(startOfDay(toZonedTime(date, TIMEZONE)), TIMEZONE);
export const getZonedEndOfDayUtc     = (date: Date) => fromZonedTime(endOfDay(toZonedTime(date, TIMEZONE)), TIMEZONE);
export const getZonedStartOfWeekUtc  = (date: Date) => fromZonedTime(startOfWeek(toZonedTime(date, TIMEZONE), { weekStartsOn: 1 }), TIMEZONE);
export const getZonedEndOfWeekUtc    = (date: Date) => fromZonedTime(endOfWeek(toZonedTime(date, TIMEZONE), { weekStartsOn: 1 }), TIMEZONE);
export const getZonedStartOfMonthUtc = (date: Date) => fromZonedTime(startOfMonth(toZonedTime(date, TIMEZONE)), TIMEZONE);
export const getZonedEndOfMonthUtc   = (date: Date) => fromZonedTime(endOfMonth(toZonedTime(date, TIMEZONE)), TIMEZONE);
export const getZonedStartOfYearUtc  = (date: Date) => fromZonedTime(startOfYear(toZonedTime(date, TIMEZONE)), TIMEZONE);
export const getZonedEndOfYearUtc    = (date: Date) => fromZonedTime(endOfYear(toZonedTime(date, TIMEZONE)), TIMEZONE);

/** A filter for the Indian days `startDate` to `endDate` (YYYY-MM-DD), both included. No dates: no filter. */
export function dayRangeFilter(column: string, startDate?: string, endDate?: string): Record<string, { $gte?: Date; $lte?: Date }> {
  if (!startDate && !endDate) return {};
  return {
    [column]: {
      ...(startDate && { $gte: getZonedStartOfDayUtc(new Date(startDate)) }),
      ...(endDate && { $lte: getZonedEndOfDayUtc(new Date(endDate)) }),
    },
  };
}
