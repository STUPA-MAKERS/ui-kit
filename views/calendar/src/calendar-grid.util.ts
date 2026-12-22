import { addDays } from 'date-fns/addDays';
import { addMonths } from 'date-fns/addMonths';
import { eachDayOfInterval } from 'date-fns/eachDayOfInterval';
import { endOfMonth } from 'date-fns/endOfMonth';
import { endOfWeek } from 'date-fns/endOfWeek';
import { getDate } from 'date-fns/getDate';
import { getMonth } from 'date-fns/getMonth';
import { getYear } from 'date-fns/getYear';
import { isSameDay } from 'date-fns/isSameDay';
import { isSameMonth } from 'date-fns/isSameMonth';
import { startOfMonth } from 'date-fns/startOfMonth';
import { startOfWeek } from 'date-fns/startOfWeek';
import { isoDay, parseDay, weekdayName } from './calendar-format';

/** A week starts on Monday. */
const MONDAY = { weekStartsOn: 1 } as const;

/** One day cell of a grid. */
export interface CalendarDay {
  readonly iso: string;
  readonly day: number;
  /** The day is in the shown month (else it fills a week before or after it). */
  readonly inMonth: boolean;
  readonly isToday: boolean;
}

/** A month as `{ year, month }`, `month` 0-based like `Date`. */
export interface MonthRef {
  readonly year: number;
  readonly month: number;
}

/** The month that holds this date. */
export function monthOf(d: Date): MonthRef {
  return { year: getYear(d), month: getMonth(d) };
}

/** The first day of a month, at local noon like every day of the views. */
function firstOf(ref: MonthRef): Date {
  return new Date(ref.year, ref.month, 1, 12);
}

/** The month `delta` months away. */
export function shiftMonth(ref: MonthRef, delta: number): MonthRef {
  return monthOf(addMonths(firstOf(ref), delta));
}

/** The day `delta` days away, as `YYYY-MM-DD`. An invalid day stays as it is. */
export function shiftDay(iso: string, delta: number): string {
  const d = parseDay(iso);
  return d ? isoDay(addDays(d, delta)) : iso;
}

/** The days from `start` to `end` as cells; `month` is the shown month, or null for none. */
function cells(start: Date, end: Date, month: Date | null, today: Date): readonly CalendarDay[] {
  return eachDayOfInterval({ start, end }).map(
    (d): CalendarDay => ({
      iso: isoDay(d),
      day: getDate(d),
      inMonth: month === null || isSameMonth(d, month),
      isToday: isSameDay(d, today),
    }),
  );
}

/**
 * The weeks of the month grid, Monday to Sunday. The first week starts on the Monday on
 * or before the first day of the month, the last week ends on the Sunday on or after the
 * last day: 4 to 6 weeks.
 */
export function monthGrid(ref: MonthRef, today: Date): readonly (readonly CalendarDay[])[] {
  const first = firstOf(ref);
  const days = cells(
    startOfWeek(startOfMonth(first), MONDAY),
    endOfWeek(endOfMonth(first), MONDAY),
    first,
    today,
  );
  return Array.from({ length: days.length / 7 }, (_, w) => days.slice(w * 7, w * 7 + 7));
}

/** The seven days, Monday to Sunday, of the week that holds `iso`. */
export function weekOf(iso: string, today: Date): readonly CalendarDay[] {
  const d = parseDay(iso) ?? today;
  return cells(startOfWeek(d, MONDAY), endOfWeek(d, MONDAY), null, today);
}

/** The days of a month, from the first to the last, for a row of the rows view (003654). */
export function monthDays(ref: MonthRef, today: Date): readonly CalendarDay[] {
  const first = firstOf(ref);
  return cells(startOfMonth(first), endOfMonth(first), null, today);
}

/** The twelve months of a year, January first. */
export function yearMonths(year: number): readonly MonthRef[] {
  return Array.from({ length: 12 }, (_, month) => ({ year, month }));
}

/** The first and the last day of a grid, for the request of its entries. */
export function gridRange(weeks: readonly (readonly CalendarDay[])[]): { readonly from: string; readonly to: string } {
  const lastWeek = weeks[weeks.length - 1];
  return { from: weeks[0][0].iso, to: lastWeek[lastWeek.length - 1].iso };
}

/**
 * The short weekday names, Monday first: "Mo" … "So". `locale` is the format locale.
 *
 * 2024-01-01 is a Monday.
 */
export function weekdayNames(locale: string): readonly string[] {
  return Array.from({ length: 7 }, (_, i) => weekdayName(new Date(2024, 0, 1 + i), locale));
}
