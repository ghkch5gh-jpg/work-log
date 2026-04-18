import { format } from "date-fns";

export function formatDate(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return format(date, "yyyy-MM-dd");
}

export function todayISO(): string {
  return formatDate(new Date());
}

export function yesterdayISO(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return formatDate(d);
}

export function addDaysISO(iso: string, delta: number): string {
  const d = new Date(iso);
  d.setDate(d.getDate() + delta);
  return formatDate(d);
}

export function formatKorean(iso: string): string {
  const d = new Date(iso);
  const days = ["일", "월", "화", "수", "목", "금", "토"];
  return `${format(d, "yyyy년 M월 d일")} (${days[d.getDay()]})`;
}

export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

export function startOfWeekISO(iso: string): string {
  const d = new Date(iso);
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return formatDate(d);
}

export function weekRangeISO(iso: string): string[] {
  const start = startOfWeekISO(iso);
  return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
}

export function startOfMonthISO(iso: string): string {
  const d = new Date(iso);
  d.setDate(1);
  return formatDate(d);
}

export function endOfMonthISO(iso: string): string {
  const d = new Date(iso);
  d.setMonth(d.getMonth() + 1);
  d.setDate(0);
  return formatDate(d);
}

export function daysBetween(a: string, b: string): number {
  const d1 = new Date(a);
  const d2 = new Date(b);
  return Math.round((d2.getTime() - d1.getTime()) / 86400000);
}

export function dDayLabel(deadline: string): string {
  const diff = daysBetween(todayISO(), deadline);
  if (diff === 0) return "D-Day";
  if (diff > 0) return `D-${diff}`;
  return `D+${Math.abs(diff)}`;
}
