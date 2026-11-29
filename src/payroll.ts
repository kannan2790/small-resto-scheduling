import { round2, weekWindow } from './time.js';
import type { PayrollLine, Restaurant } from './types.js';

/** Quebec standard: overtime after 40 hours in a week. */
export const OVERTIME_THRESHOLD_HOURS = 40;

/**
 * Hours are real elapsed time (end - start), so a shift across the DST change is paid
 * for the hours actually worked. A shift belongs to the week in which it starts.
 */
export function computePayroll(r: Restaurant, weekStart: string): PayrollLine[] {
  const [from, to] = weekWindow(weekStart, r.timezone);
  return r.employees.map((e) => {
    const total = r.shifts
      .filter((s) => s.employeeId === e.id)
      .filter((s) => {
        const start = Date.parse(s.start);
        return start >= from && start < to;
      })
      .reduce((sum, s) => sum + (Date.parse(s.end) - Date.parse(s.start)) / 3_600_000, 0);
    const overtime = Math.max(0, total - OVERTIME_THRESHOLD_HOURS);
    return {
      employeeId: e.id,
      name: e.name,
      totalHours: round2(total),
      regularHours: round2(total - overtime),
      overtimeHours: round2(overtime),
    };
  });
}
