// Rule 6: a shift is at most 16 real hours (rule 3). Spec: end must be after start.
import { test, expect } from '../fixtures';

const rejected = [
  { name: 'end equal to start', start: '2026-12-03T09:00:00-05:00', end: '2026-12-03T09:00:00-05:00', tags: [] },
  { name: 'end before start', start: '2026-12-03T09:00:00-05:00', end: '2026-12-03T08:00:00-05:00', tags: [] },
  { name: '16 h 1 min', start: '2026-12-03T06:00:00-05:00', end: '2026-12-03T22:01:00-05:00', tags: ['@sanity'] },
  { name: '16 h 1 s', start: '2026-12-03T06:00:00-05:00', end: '2026-12-03T22:00:01-05:00', tags: [] },
  // 16 h on the clock, 17 real hours.
  { name: '17 real hours across fall-back', start: '2026-10-31T18:00:00-04:00', end: '2026-11-01T10:00:00-05:00', tags: ['@dst'] },
];
for (const { name, start, end, tags } of rejected) {
  test(`${name} is rejected with 422`, { tag: ['@shifts', '@duration', ...tags] }, async ({ restaurant }) => {
    await restaurant.expectRejected({ employeeId: 'emp-priya', start, end }, 422);
  });
}

const allowed = [
  { name: 'exactly 16 h', start: '2026-12-03T06:00:00-05:00', end: '2026-12-03T22:00:00-05:00', tags: ['@sanity'] },
  // 15 h on the clock, 16 real hours.
  { name: 'exactly 16 real hours across fall-back', start: '2026-10-31T18:00:00-04:00', end: '2026-11-01T09:00:00-05:00', tags: ['@dst'] },
  // 17 h on the clock, 16 real hours.
  { name: 'exactly 16 real hours across spring-forward', start: '2027-03-13T18:00:00-05:00', end: '2027-03-14T11:00:00-04:00', tags: ['@dst'] },
];
for (const { name, start, end, tags } of allowed) {
  test(`${name} is allowed`, { tag: ['@shifts', '@duration', ...tags] }, async ({ restaurant }) => {
    const shift = await restaurant.addShift('emp-priya', start, end);
    expect((await restaurant.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
  });
}

test('too long and overlapping returns 422, not 409', { tag: ['@shifts', '@duration', '@validation'] }, async ({ restaurant }) => {
  await restaurant.expectRejected(
    { employeeId: 'emp-priya', start: '2026-12-01T00:00:00-05:00', end: '2026-12-01T17:00:00-05:00' },
    422,
  );
});
