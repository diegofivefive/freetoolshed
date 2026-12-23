/**
 * Calendar dates without times or time zones. A date is a day number, so clock
 * changes and the visitor's time zone can't shift an answer by a day.
 */
export interface CivilDate {
  year: number;
  /** 1 to 12 */
  month: number;
  day: number;
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const MONTHS = [
  "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December",
];

export const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

export function daysInMonth(year: number, month: number): number {
  return month === 2 ? (isLeap(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** Days since 1 January 1970 in the Gregorian calendar. */
export function toDayNumber({ year, month, day }: CivilDate): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yearOfEra = y - era * 400;
  const dayOfYear = Math.floor((153 * (month + (month > 2 ? -3 : 9)) + 2) / 5) + day - 1;
  return era * 146097 + yearOfEra * 365 + Math.floor(yearOfEra / 4) - Math.floor(yearOfEra / 100) + dayOfYear - 719468;
}

export function fromDayNumber(dayNumber: number): CivilDate {
  const z = dayNumber + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day: doy - Math.floor((153 * mp + 2) / 5) + 1 };
}

export const weekday = (date: CivilDate) => (((toDayNumber(date) + 4) % 7) + 7) % 7;

/** Read YYYY-MM-DD, the format of date fields. Null when it isn't a real date. */
export function parseIso(text: string): CivilDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  return year >= 1 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month) ? { year, month, day } : null;
}

export function toIso({ year, month, day }: CivilDate): string {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export const formatDate = (date: CivilDate) =>
  `${WEEKDAYS[weekday(date)]}, ${MONTHS[date.month - 1]} ${date.day}, ${date.year}`;

/** Today on the visitor's own calendar. */
export function today(now = new Date()): CivilDate {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

/** Add months, moving to the last day when the target month is too short. */
export function addMonths(date: CivilDate, months: number): CivilDate {
  const index = date.year * 12 + date.month - 1 + months;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  return { year, month, day: Math.min(date.day, daysInMonth(year, month)) };
}

export const addDays = (date: CivilDate, days: number) => fromDayNumber(toDayNumber(date) + days);

export interface Span {
  years: number;
  months: number;
  weeks: number;
  days: number;
}

/** Years and months first, then weeks and days. `clamped` says a month end was moved. */
export function shift(date: CivilDate, span: Span, sign: 1 | -1): { date: CivilDate; clamped: boolean } {
  const moved = addMonths(date, sign * (span.years * 12 + span.months));
  return { date: addDays(moved, sign * (span.weeks * 7 + span.days)), clamped: moved.day !== date.day };
}

/** Whole years, months and days from one date to a later one. */
export function difference(from: CivilDate, to: CivilDate): { years: number; months: number; days: number } {
  let months = (to.year - from.year) * 12 + to.month - from.month;
  if (toDayNumber(addMonths(from, months)) > toDayNumber(to)) months--;
  const days = toDayNumber(to) - toDayNumber(addMonths(from, months));
  return { years: Math.floor(months / 12), months: months % 12, days };
}

export interface WorkWeek {
  /** Weekdays that are days off, 0 for Sunday. */
  weekend: number[];
  /** Day numbers. */
  holidays: Set<number>;
}

const isWorkday = (day: number, { weekend, holidays }: WorkWeek) =>
  !weekend.includes((((day + 4) % 7) + 7) % 7) && !holidays.has(day);

export interface DayCount {
  total: number;
  workdays: number;
  weekendDays: number;
  /** Holidays that took away a working day. */
  holidays: number;
}

/** Count the days from `from` up to `to`. The end date only counts when asked. */
export function countDays(from: CivilDate, to: CivilDate, includeEnd: boolean, week: WorkWeek): DayCount {
  const start = toDayNumber(from);
  const total = Math.max(0, toDayNumber(to) - start + (includeEnd ? 1 : 0));
  const isWeekend = (day: number) => week.weekend.includes((((day + 4) % 7) + 7) % 7);
  let weekendDays = Math.floor(total / 7) * week.weekend.length;
  for (let day = start + total - (total % 7); day < start + total; day++) if (isWeekend(day)) weekendDays++;
  let holidays = 0;
  for (const day of week.holidays) if (day >= start && day < start + total && !isWeekend(day)) holidays++;
  return { total, workdays: total - weekendDays - holidays, weekendDays, holidays };
}

/** The date `count` working days after (or before) a date. The start date isn't counted. */
export function addWorkdays(date: CivilDate, count: number, week: WorkWeek): CivilDate | null {
  if (week.weekend.length >= 7) return null;
  const step = count < 0 ? -1 : 1;
  let day = toDayNumber(date);
  for (let left = Math.abs(count); left > 0; ) {
    day += step;
    if (isWorkday(day, week)) left--;
  }
  return fromDayNumber(day);
}

/**
 * Read holidays typed one per line (or separated by commas) as YYYY-MM-DD or
 * month/day/year. Anything after the date is ignored, so names are fine.
 */
export function parseHolidays(text: string): { days: Set<number>; problems: string[] } {
  const days = new Set<number>();
  const problems: string[] = [];
  for (const entry of text.split(/[\n,;]+/).map((line) => line.trim()).filter(Boolean)) {
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})\b/.exec(entry);
    const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(entry);
    const pad = (part: string) => part.padStart(2, "0");
    const date = iso
      ? parseIso(`${iso[1]}-${pad(iso[2])}-${pad(iso[3])}`)
      : us
        ? parseIso(`${us[3]}-${pad(us[1])}-${pad(us[2])}`)
        : null;
    if (date) days.add(toDayNumber(date));
    else problems.push(entry);
  }
  return { days, problems };
}

export interface Age {
  years: number;
  months: number;
  days: number;
  totalDays: number;
  nextBirthday: CivilDate;
  daysToBirthday: number;
  turning: number;
}

/** Age on a date. Someone born on February 29 turns a year older on March 1 in other years. */
export function ageOn(birth: CivilDate, on: CivilDate): Age | null {
  const totalDays = toDayNumber(on) - toDayNumber(birth);
  if (totalDays < 0) return null;
  const birthdayIn = (year: number): CivilDate =>
    birth.month === 2 && birth.day === 29 && !isLeap(year) ? { year, month: 3, day: 1 } : { ...birth, year };
  let years = on.year - birth.year;
  if (toDayNumber(birthdayIn(on.year)) > toDayNumber(on)) years--;
  const last = birthdayIn(birth.year + years);
  const { months, days } = difference(last, on);
  let next = birthdayIn(on.year);
  if (toDayNumber(next) < toDayNumber(on) || on.year === birth.year) next = birthdayIn(on.year + 1);
  return {
    years,
    months,
    days,
    totalDays,
    nextBirthday: next,
    daysToBirthday: toDayNumber(next) - toDayNumber(on),
    turning: next.year - birth.year,
  };
}
