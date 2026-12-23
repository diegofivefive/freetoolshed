import { describe, expect, it } from "vitest";
import {
  addMonths, addWorkdays, ageOn, countDays, difference, formatDate, fromDayNumber, parseHolidays, parseIso, shift, toDayNumber, toIso, weekday,
  type CivilDate, type WorkWeek,
} from "../dates";

const d = (text: string): CivilDate => {
  const date = parseIso(text);
  if (!date) throw new Error(text);
  return date;
};
const WEEK: WorkWeek = { weekend: [0, 6], holidays: new Set() };

describe("day numbers", () => {
  it("agrees with the built-in calendar for 400 years", () => {
    for (let day = -80000; day < 80000; day += 13) {
      const iso = new Date(day * 86400000).toISOString().slice(0, 10);
      expect(toIso(fromDayNumber(day))).toBe(iso);
      expect(toDayNumber(d(iso))).toBe(day);
    }
  });
  it("knows weekdays and real dates", () => {
    expect(weekday(d("1970-01-01"))).toBe(4);
    expect(formatDate(d("2026-09-24"))).toBe("Thursday, September 24, 2026");
    expect(parseIso("2025-02-29")).toBeNull();
    expect(parseIso("2024-02-29")).not.toBeNull();
    expect(parseIso("2025-13-01")).toBeNull();
  });
});

describe("month ends", () => {
  it("clamps to the last day", () => {
    expect(toIso(addMonths(d("2025-01-31"), 1))).toBe("2025-02-28");
    expect(toIso(addMonths(d("2024-03-31"), -1))).toBe("2024-02-29");
    expect(toIso(addMonths(d("2025-01-15"), -1))).toBe("2024-12-15");
    expect(toIso(addMonths(d("2024-02-29"), 12))).toBe("2025-02-28");
    const moved = shift(d("2025-01-31"), { years: 0, months: 1, weeks: 1, days: 1 }, 1);
    expect(toIso(moved.date)).toBe("2025-03-08");
    expect(moved.clamped).toBe(true);
  });
  it("splits a difference into years, months and days", () => {
    expect(difference(d("2025-01-31"), d("2025-03-01"))).toEqual({ years: 0, months: 1, days: 1 });
    expect(difference(d("2020-02-29"), d("2025-02-28"))).toEqual({ years: 5, months: 0, days: 0 });
    expect(difference(d("2025-01-15"), d("2026-03-10"))).toEqual({ years: 1, months: 1, days: 23 });
  });
});

describe("working days", () => {
  it("matches counting one by one", () => {
    const holidays = new Set([toDayNumber(d("2025-12-25")), toDayNumber(d("2025-12-27"))]);
    for (let length = 0; length < 40; length++) {
      const from = d("2025-12-10");
      const to = fromDayNumber(toDayNumber(from) + length);
      let expected = 0;
      for (let day = toDayNumber(from); day < toDayNumber(to); day++) {
        const wd = weekday(fromDayNumber(day));
        if (wd !== 0 && wd !== 6 && !holidays.has(day)) expected++;
      }
      expect(countDays(from, to, false, { weekend: [0, 6], holidays }).workdays).toBe(expected);
    }
  });
  it("counts the end date when asked", () => {
    expect(countDays(d("2025-03-03"), d("2025-03-07"), false, WEEK)).toMatchObject({ total: 4, workdays: 4 });
    expect(countDays(d("2025-03-03"), d("2025-03-07"), true, WEEK)).toMatchObject({ total: 5, workdays: 5 });
  });
  it("adds working days", () => {
    expect(toIso(addWorkdays(d("2025-03-07"), 1, WEEK) as CivilDate)).toBe("2025-03-10");
    expect(toIso(addWorkdays(d("2025-03-10"), -1, WEEK) as CivilDate)).toBe("2025-03-07");
    const holidays = new Set([toDayNumber(d("2025-03-10"))]);
    expect(toIso(addWorkdays(d("2025-03-07"), 1, { weekend: [0, 6], holidays }) as CivilDate)).toBe("2025-03-11");
    expect(addWorkdays(d("2025-03-07"), 1, { weekend: [0, 1, 2, 3, 4, 5, 6], holidays })).toBeNull();
  });
  it("reads holidays", () => {
    const { days, problems } = parseHolidays("2025-12-25 Christmas\n1/1/2026, 2025-02-30\nMonday");
    expect([...days].map((day) => toIso(fromDayNumber(day)))).toEqual(["2025-12-25", "2026-01-01"]);
    expect(problems).toEqual(["2025-02-30", "Monday"]);
  });
});

describe("age", () => {
  it("counts to the day", () => {
    expect(ageOn(d("1990-05-15"), d("2025-05-14"))).toMatchObject({ years: 34, months: 11, days: 29, daysToBirthday: 1, turning: 35 });
    expect(ageOn(d("1990-05-15"), d("2025-05-15"))).toMatchObject({ years: 35, months: 0, days: 0, daysToBirthday: 0, turning: 35 });
    expect(ageOn(d("2025-05-15"), d("2025-05-15"))).toMatchObject({ years: 0, totalDays: 0, turning: 1, daysToBirthday: 365 });
    expect(ageOn(d("2025-05-15"), d("2025-05-14"))).toBeNull();
  });
  it("handles leap day birthdays", () => {
    expect(ageOn(d("2004-02-29"), d("2025-02-28"))).toMatchObject({ years: 20, daysToBirthday: 1 });
    expect(ageOn(d("2004-02-29"), d("2025-03-01"))).toMatchObject({ years: 21, months: 0, days: 0 });
    expect(ageOn(d("2004-02-29"), d("2024-02-29"))).toMatchObject({ years: 20, daysToBirthday: 0 });
  });
});
