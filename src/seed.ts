import type { Restaurant } from './types.js';

/**
 * Deterministic synthetic seed data. No real people, no production data.
 * Edge cases are baked in on purpose so every environment exercises them:
 *  - accented French names (encoding, sorting, locators)
 *  - an overnight shift crossing midnight
 *  - a shift across the DST change (Nov 1, 2026: 02:00 EDT -> 01:00 EST), which is 9 real hours, not 8
 *  - an employee pushed past 40 h in one week (Quebec overtime threshold)
 */
export function buildSeedRestaurant(id: string): Restaurant {
  return {
    id,
    name: 'Café Saint-Henri',
    timezone: 'America/Montreal',
    employees: [
      { id: 'emp-emilie', name: 'Émilie Tremblay', role: 'server' },
      { id: 'emp-jf', name: 'Jean-François Côté', role: 'cook' },
      { id: 'emp-priya', name: 'Priya Nair', role: 'manager' },
      { id: 'emp-lucas', name: 'Lucas Martin', role: 'dishwasher' },
    ],
    shifts: [
      // DST weekend: 22:00 EDT Oct 31 -> 06:00 EST Nov 1 = 9 actual hours
      { id: 'sh-dst', employeeId: 'emp-jf', role: 'cook', start: '2026-10-31T22:00:00-04:00', end: '2026-11-01T06:00:00-05:00' },

      // Week of Mon Nov 30, 2026. Émilie: 5 x 8.5h = 42.5h -> 2.5h overtime
      { id: 'sh-e1', employeeId: 'emp-emilie', role: 'server', start: '2026-11-30T10:00:00-05:00', end: '2026-11-30T18:30:00-05:00' },
      { id: 'sh-e2', employeeId: 'emp-emilie', role: 'server', start: '2026-12-01T10:00:00-05:00', end: '2026-12-01T18:30:00-05:00' },
      { id: 'sh-e3', employeeId: 'emp-emilie', role: 'server', start: '2026-12-02T10:00:00-05:00', end: '2026-12-02T18:30:00-05:00' },
      { id: 'sh-e4', employeeId: 'emp-emilie', role: 'server', start: '2026-12-03T10:00:00-05:00', end: '2026-12-03T18:30:00-05:00' },
      { id: 'sh-e5', employeeId: 'emp-emilie', role: 'server', start: '2026-12-04T10:00:00-05:00', end: '2026-12-04T18:30:00-05:00' },

      // Overnight: Sat 22:00 -> Sun 03:00 = 5h
      { id: 'sh-l1', employeeId: 'emp-lucas', role: 'dishwasher', start: '2026-12-05T22:00:00-05:00', end: '2026-12-06T03:00:00-05:00' },

      { id: 'sh-p1', employeeId: 'emp-priya', role: 'manager', start: '2026-12-01T08:00:00-05:00', end: '2026-12-01T16:00:00-05:00' },
    ],
  };
}
