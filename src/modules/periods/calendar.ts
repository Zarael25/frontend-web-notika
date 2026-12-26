import type { Institution } from "../institutions/registry";

export const terms = ["1.er trimestre", "2.º trimestre", "3.er trimestre"] as const;
export type Calendar = { active: string; years: Record<string, number> };

export function calendarFor(item?: Institution): Calendar {
  if (item?.calendar) return item.calendar;
  const years: Record<string, number> = { "2026": 1 };
  if (item?.id === "jose" || item?.id === "elena") years["2025"] = 3;
  return { active: "2026", years };
}

export function validCalendar(value: Calendar) {
  return value && typeof value.active === "string" && value.years && typeof value.years === "object" &&
    Object.hasOwn(value.years, value.active) && Object.entries(value.years).every(([year, term]) =>
      /^[1-9]\d{3}$/.test(year) && [1, 2, 3].includes(term));
}

export function orderedYears(calendar: Calendar) {
  return Object.keys(calendar.years).sort().reverse();
}
