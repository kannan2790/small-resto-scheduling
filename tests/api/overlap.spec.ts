// Rule 5: no overlapping shifts for one employee; back-to-back is allowed.
import { test, expect } from '../fixtures';

// sh-p1: emp-priya, Tue Dec 1 08:00-16:00 Montreal.
const overlapping = [
  { name: 'partial overlap at the end', start: '2026-12-01T15:00:00-05:00', end: '2026-12-01T18:00:00-05:00', tags: ['@smoke', '@sanity'] },
  { name: 'partial overlap at the start', start: '2026-12-01T06:00:00-05:00', end: '2026-12-01T09:00:00-05:00', tags: [] },
  { name: 'new shift inside the existing one', start: '2026-12-01T10:00:00-05:00', end: '2026-12-01T12:00:00-05:00', tags: [] },
  { name: 'new shift covering the existing one', start: '2026-12-01T07:00:00-05:00', end: '2026-12-01T17:00:00-05:00', tags: [] },
  { name: 'identical times', start: '2026-12-01T08:00:00-05:00', end: '2026-12-01T16:00:00-05:00', tags: [] },
  { name: 'one-second overlap', start: '2026-12-01T15:59:59-05:00', end: '2026-12-01T18:00:00-05:00', tags: [] },
  { name: 'same instants written in UTC', start: '2026-12-01T20:00:00Z', end: '2026-12-01T22:00:00Z', tags: [] },
];
for (const { name, start, end, tags } of overlapping) {
  test(`${name} is rejected with 409`, { tag: ['@shifts', '@overlap', ...tags] }, async ({ restaurant }) => {
    const body = await restaurant.expectRejected({ employeeId: 'emp-priya', start, end }, 409);
    expect(body.error).toContain('sh-p1');
  });
}

const backToBack = [
  { name: 'after', start: '2026-12-01T16:00:00-05:00', end: '2026-12-01T20:00:00-05:00', tags: ['@sanity'] },
  { name: 'before', start: '2026-12-01T04:00:00-05:00', end: '2026-12-01T08:00:00-05:00', tags: [] },
  { name: 'after, written in UTC,', start: '2026-12-01T21:00:00Z', end: '2026-12-01T23:00:00Z', tags: [] },
];
for (const { name, start, end, tags } of backToBack) {
  test(`back-to-back ${name} an existing shift is allowed`, { tag: ['@shifts', '@overlap', ...tags] }, async ({ restaurant }) => {
    const shift = await restaurant.addShift('emp-priya', start, end);
    expect((await restaurant.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
  });
}

test('different employees may work at the same time', { tag: ['@sanity', '@shifts', '@overlap'] }, async ({ restaurant }) => {
  const shift = await restaurant.addShift('emp-jf', '2026-12-01T08:00:00-05:00', '2026-12-01T16:00:00-05:00');
  expect((await restaurant.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
});

test('overlap with a shift created through the API names that shift', { tag: ['@shifts', '@overlap'] }, async ({ restaurant }) => {
  const first = await restaurant.addShift('emp-priya', '2026-12-10T09:00:00-05:00', '2026-12-10T17:00:00-05:00');
  const body = await restaurant.expectRejected(
    { employeeId: 'emp-priya', start: '2026-12-10T16:00:00-05:00', end: '2026-12-10T18:00:00-05:00' },
    409,
  );
  expect(body.error).toContain(first.id);
});

test('overlap with the tail of an overnight shift is rejected', { tag: ['@shifts', '@overlap'] }, async ({ restaurant }) => {
  const overnight = await restaurant.shiftId('emp-lucas', '2026-12-05T22:00:00-05:00');
  const body = await restaurant.expectRejected(
    { employeeId: 'emp-lucas', start: '2026-12-06T02:00:00-05:00', end: '2026-12-06T06:00:00-05:00' },
    409,
  );
  expect(body.error).toContain(overnight);
});

test('overlap uses real instants in the repeated fall-back hour', { tag: ['@shifts', '@overlap', '@dst'] }, async ({ restaurant }) => {
  const dstShift = await restaurant.shiftId('emp-jf', '2026-10-31T22:00:00-04:00');
  const body = await restaurant.expectRejected(
    { employeeId: 'emp-jf', start: '2026-11-01T01:30:00-05:00', end: '2026-11-01T02:30:00-05:00' },
    409,
  );
  expect(body.error).toContain(dstShift);
});

test('back-to-back with the DST shift is allowed', { tag: ['@shifts', '@overlap', '@dst'] }, async ({ restaurant }) => {
  const shift = await restaurant.addShift('emp-jf', '2026-11-01T06:00:00-05:00', '2026-11-01T10:00:00-05:00');
  expect((await restaurant.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
});
