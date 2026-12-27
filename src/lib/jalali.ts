import { jalaaliMonthLength, toGregorian, toJalaali } from 'jalaali-js';

export const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

export const PERSIAN_WEEKDAYS = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنج‌شنبه',
  'جمعه',
  'شنبه',
] as const;

export const PERSIAN_WEEKDAYS_SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function getTodayIso(): string {
  return toIsoDate(new Date());
}

export function addDays(iso: string, delta: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + delta);
  return toIsoDate(dt);
}

export function getDatesBetween(startIso: string, endIso: string): string[] {
  const dates: string[] = [];
  let cursor = startIso;
  let guard = 0;
  while (cursor <= endIso && guard < 62) {
    dates.push(cursor);
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return dates;
}

export function toJalali(iso: string): { jy: number; jm: number; jd: number } {
  const dt = parseIsoDate(iso);
  return toJalaali(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

export function fromJalali(jy: number, jm: number, jd: number): string {
  const g = toGregorian(jy, jm, jd);
  return `${g.gy}-${pad2(g.gm)}-${pad2(g.gd)}`;
}

export function formatJalali(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '—';
  const { jy, jm, jd } = toJalali(iso.slice(0, 10));
  return toPersianDigits(`${jy}/${pad2(jm)}/${pad2(jd)}`);
}

export function formatJalaliShort(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '—';
  const { jm, jd } = toJalali(iso.slice(0, 10));
  return `${toPersianDigits(jd)} ${PERSIAN_MONTHS[jm - 1]}`;
}

export function formatJalaliLong(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return '—';
  const dt = parseIsoDate(iso.slice(0, 10));
  const { jy, jm, jd } = toJalaali(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  const weekday = PERSIAN_WEEKDAYS[dt.getDay()];
  return `${weekday} ${toPersianDigits(jd)} ${PERSIAN_MONTHS[jm - 1]} ${toPersianDigits(jy)}`;
}

export function formatJalaliRange(startIso: string, endIso: string): string {
  return `${formatJalali(startIso)} تا ${formatJalali(endIso)}`;
}

export function getPersianWeekday(iso: string): string {
  const dt = parseIsoDate(iso.slice(0, 10));
  return PERSIAN_WEEKDAYS[dt.getDay()];
}

export function getJalaliMonthLength(jy: number, jm: number): number {
  return jalaaliMonthLength(jy, jm);
}

/** Returns start & end Gregorian ISO dates for a given Jalali year and month */
export function getJalaliMonthBounds(jy: number, jm: number): { startIso: string; endIso: string; days: string[] } {
  const length = getJalaliMonthLength(jy, jm);
  const startIso = fromJalali(jy, jm, 1);
  const endIso = fromJalali(jy, jm, length);
  return { startIso, endIso, days: getDatesBetween(startIso, endIso) };
}

/** Returns Saturday-first column index (0 = شنبه ... 6 = جمعه) */
export function getPersianDayOfWeekIndex(iso: string): number {
  const dt = parseIsoDate(iso);
  return (dt.getDay() + 1) % 7;
}

export function getCurrentJalaliYearMonth(): { jy: number; jm: number; jd: number } {
  return toJalali(getTodayIso());
}

export function formatJalaliDateTime(isoTimestamp?: string): string {
  if (!isoTimestamp) return '—';
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return '—';
  const dateIso = toIsoDate(dt);
  const timeStr = `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
  return `${formatJalaliShort(dateIso)} · ${toPersianDigits(timeStr)}`;
}
