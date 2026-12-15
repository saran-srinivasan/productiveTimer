import { MonthDay } from "../types/ledger";

export const formatYearMonthDay = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate(),
  ).padStart(2, "0")}`;

export const todayKey = (): string => formatYearMonthDay(new Date());

/** Parse "YYYY-MM-DD" to a Date at LOCAL midnight. */
export const parseDayKey = (key: string): Date => {
  const [y, m, d] = key.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

/** Add n calendar days (DST-safe, local) to a "YYYY-MM-DD" key. */
export const addDaysKey = (key: string, n: number): string => {
  const d = parseDayKey(key);
  d.setDate(d.getDate() + n);
  return formatYearMonthDay(d);
};

/** Local day key of the day n days before/after today. */
export const todayKeyOffset = (n: number): string => addDaysKey(todayKey(), n);

export const monthKey =(date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

export const monthTitle = (date: Date): string =>
  date.toLocaleDateString("en-US", { month: "long", year: "numeric" });

export const buildMonthDays = (monthDate: Date): (MonthDay | null)[] => {
  const year = monthDate.getFullYear();
  const month = monthDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay();
  const totalDays = new Date(year, month + 1, 0).getDate();
  const today = todayKey();
  const cells: (MonthDay | null)[] = [];

  for (let index = 0; index < firstDayIndex; index += 1) {
    cells.push(null);
  }

  for (let day = 1; day <= totalDays; day += 1) {
    const dateKey = `${year}-${String(month + 1).padStart(2, "0")}-${String(
      day,
    ).padStart(2, "0")}`;
    cells.push({
      dateKey,
      day,
      isCurrentMonth: true,
      isToday: dateKey === today,
    });
  }

  return cells;
};

/**
 * Safari-safe timestamp parser. Handles ISO strings, date-only "YYYY-MM-DD"
 * (local midnight) and SQLite `datetime('now')` output "YYYY-MM-DD HH:MM:SS"
 * (UTC), which Safari's `new Date()` rejects as Invalid Date.
 */
export function parseTimestamp(value: string | number | Date | null | undefined): Date {
  if (value instanceof Date) return value;
  if (typeof value === "number") return new Date(value);
  if (!value) return new Date(NaN);
  const s = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return new Date(`${s}T00:00:00`);
  const sqlite = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)$/.exec(s);
  if (sqlite) return new Date(`${sqlite[1]}T${sqlite[2]}Z`);
  return new Date(s);
}
