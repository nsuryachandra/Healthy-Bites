import { addDays, differenceInCalendarDays, format, parseISO, isValid } from 'date-fns';
import { BRAND } from './constants.js';

/**
 * Returns today's calendar date string (YYYY-MM-DD) in the configured business timezone.
 */
export function getTodayInTimezone(timezone = BRAND.defaultTimezone, now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    return `${y}-${m}-${d}`;
  } catch {
    return format(now, 'yyyy-MM-dd');
  }
}

/**
 * Calculates inclusive end date for a subscription period.
 * For a 26-day period starting on 2026-01-01, day 26 is 2026-01-26 (start + 25 days).
 */
export function calculatePeriodEndDate(startDateStr, serviceDays = BRAND.servicePeriodDays) {
  if (!startDateStr || !Number.isInteger(serviceDays) || serviceDays < 1) {
    throw new Error('Valid start date and positive integer serviceDays are required.');
  }
  const start = parseDateOnly(startDateStr);
  const end = addDays(start, serviceDays - 1);
  return format(end, 'yyyy-MM-dd');
}

/**
 * Calculates how many calendar days have elapsed in a subscription period (clamped to [0, total]).
 */
export function calculateSubscriptionProgress(
  startDateStr,
  endDateStr,
  timezone = BRAND.defaultTimezone,
  now = new Date()
) {
  if (!startDateStr || !endDateStr) {
    return { elapsedDays: 0, remainingDays: 0, totalDays: 0, percent: 0 };
  }
  const start = parseDateOnly(startDateStr);
  const end = parseDateOnly(endDateStr);
  const today = parseDateOnly(getTodayInTimezone(timezone, now));

  const totalDays = Math.max(1, differenceInCalendarDays(end, start) + 1);
  const rawElapsed = differenceInCalendarDays(today, start) + 1;
  const elapsedDays = Math.min(totalDays, Math.max(0, rawElapsed));
  const remainingDays = Math.max(0, totalDays - elapsedDays);
  const percent = Math.round((elapsedDays / totalDays) * 100);

  return { elapsedDays, remainingDays, totalDays, percent };
}

/**
 * Parses a YYYY-MM-DD date string safely as a local calendar date (no UTC off-by-one shift).
 */
export function parseDateOnly(dateStr) {
  if (!dateStr) throw new Error('Date string is required.');
  const normalized = String(dateStr).slice(0, 10);
  const parsed = parseISO(normalized);
  if (!isValid(parsed)) {
    throw new Error(`Invalid date string: ${dateStr}`);
  }
  return parsed;
}

export function formatDisplayDate(dateStr, pattern = 'd MMM yyyy') {
  if (!dateStr) return '—';
  try {
    return format(parseDateOnly(dateStr), pattern);
  } catch {
    return '—';
  }
}

export function formatTimestamp(isoString, timezone = BRAND.defaultTimezone) {
  if (!isoString) return '—';
  try {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '—';
  }
}

/**
 * Preview confirmed delivery schedule dates based strictly on owner-configured frequency.
 * Returns [] when frequency is PENDING_CONFIRMATION — never fabricates unconfirmed dates.
 */
export function computeScheduledDates({
  startDateStr,
  serviceDays = BRAND.servicePeriodDays,
  deliveryFrequency = 'PENDING_CONFIRMATION',
  customWeekdays = [],
}) {
  if (!startDateStr || deliveryFrequency === 'PENDING_CONFIRMATION') {
    return [];
  }

  let allowedDays;
  switch (deliveryFrequency) {
    case 'DAILY':
      allowedDays = [0, 1, 2, 3, 4, 5, 6];
      break;
    case 'MON_SAT':
      allowedDays = [1, 2, 3, 4, 5, 6];
      break;
    case 'MON_FRI':
      allowedDays = [1, 2, 3, 4, 5];
      break;
    case 'CUSTOM':
      allowedDays = customWeekdays.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6);
      break;
    default:
      return [];
  }

  if (allowedDays.length === 0) return [];

  const results = [];
  let cursor = parseDateOnly(startDateStr);
  let safety = 0;
  while (results.length < serviceDays && safety < 180) {
    if (allowedDays.includes(cursor.getDay())) {
      results.push(format(cursor, 'yyyy-MM-dd'));
    }
    cursor = addDays(cursor, 1);
    safety += 1;
  }
  return results;
}
