import { afterEach, describe, expect, it, vi } from "vitest";
import { addDaysKey, formatYearMonthDay, parseDayKey, todayKey, todayKeyOffset } from "./date";

describe("day key helpers", () => {
  afterEach(() => vi.useRealTimers());

  it("parseDayKey returns local midnight", () => {
    const d = parseDayKey("2026-03-09");
    expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours()]).toEqual([2026, 2, 9, 0]);
  });

  it("addDaysKey crosses month/year boundaries", () => {
    expect(addDaysKey("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysKey("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDaysKey("2026-01-15", 30)).toBe("2026-02-14");
    expect(addDaysKey("2026-01-15", 0)).toBe("2026-01-15");
  });

  it("addDaysKey is DST-safe", () => {
    // US spring forward 2026-03-08, fall back 2026-11-01 (no-op in zones without DST).
    expect(addDaysKey("2026-03-07", 2)).toBe("2026-03-09");
    expect(addDaysKey("2026-03-09", -2)).toBe("2026-03-07");
    expect(addDaysKey("2026-10-31", 2)).toBe("2026-11-02");
    expect(addDaysKey("2026-11-02", -2)).toBe("2026-10-31");
  });

  it("todayKey uses local date, not UTC (01:00 local)", () => {
    // Local 01:00 on 2026-05-10 in whatever TZ the test runs in.
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 4, 10, 1, 0, 0));
    expect(todayKey()).toBe("2026-05-10");
    expect(todayKeyOffset(-1)).toBe("2026-05-09");
    expect(formatYearMonthDay(new Date())).toBe("2026-05-10");
  });

  it("at 20:00 UTC (01:30 IST next day) todayKey is next local day when TZ is Asia/Kolkata", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-05-09T20:00:00Z"));
    const expected = new Date().getTimezoneOffset() === -330 ? "2026-05-10" : null;
    if (expected) expect(todayKey()).toBe(expected);
    else expect(todayKey()).toBe(formatYearMonthDay(new Date()));
  });
});
