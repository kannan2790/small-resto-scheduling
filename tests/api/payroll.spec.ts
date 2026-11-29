import { test, expect, type PayrollLine, type Restaurant } from '../fixtures';

const line = (employeeId: string, name: string, totalHours: number, regularHours: number, overtimeHours: number) =>
  ({ employeeId, name, totalHours, regularHours, overtimeHours });
const byId = (lines: PayrollLine[]) => [...lines].sort((a, b) => a.employeeId.localeCompare(b.employeeId));

/** One shift per day for emp-priya from 08:00, starting on the given Monday in December 2026. */
async function addDays(restaurant: Restaurant, monday: number, ends: string[]) {
  for (const [i, end] of ends.entries()) {
    const date = `2026-12-${String(monday + i).padStart(2, '0')}`;
    await restaurant.addShift('emp-priya', `${date}T08:00:00-05:00`, `${date}T${end}:00-05:00`);
  }
}

test('payroll for the seeded week', { tag: ['@smoke', '@sanity', '@payroll', '@overtime', '@schema'] }, async ({ restaurant }) => {
  const { lines } = await restaurant.payroll('2026-11-30');
  expect(byId(lines)).toEqual([
    line('emp-emilie', 'Émilie Tremblay', 42.5, 40, 2.5),
    line('emp-jf', 'Jean-François Côté', 0, 0, 0),
    line('emp-lucas', 'Lucas Martin', 5, 5, 0),
    line('emp-priya', 'Priya Nair', 8, 8, 0),
  ]);
});

test('the seeded fall-back shift is paid 9 hours', { tag: ['@sanity', '@payroll', '@dst'] }, async ({ restaurant }) => {
  const { lines } = await restaurant.payroll('2026-10-26');
  expect(byId(lines)).toEqual([
    line('emp-emilie', 'Émilie Tremblay', 0, 0, 0),
    line('emp-jf', 'Jean-François Côté', 9, 9, 0),
    line('emp-lucas', 'Lucas Martin', 0, 0, 0),
    line('emp-priya', 'Priya Nair', 0, 0, 0),
  ]);
});

test('a spring-forward shift is paid 7 hours', { tag: ['@payroll', '@dst'] }, async ({ restaurant }) => {
  await restaurant.addShift('emp-jf', '2027-03-13T22:00:00-05:00', '2027-03-14T06:00:00-04:00');
  expect(await restaurant.hours('emp-jf', '2027-03-08')).toEqual([7, 7, 0]);
});

test('exactly 40 hours is not overtime', { tag: ['@sanity', '@payroll', '@overtime'] }, async ({ restaurant }) => {
  await addDays(restaurant, 7, ['16:00', '16:00', '16:00', '16:00', '16:00']);
  expect(await restaurant.hours('emp-priya', '2026-12-07')).toEqual([40, 40, 0]);
});

test('40.25 hours gives 0.25 hours of overtime', { tag: ['@payroll', '@overtime'] }, async ({ restaurant }) => {
  await addDays(restaurant, 7, ['16:00', '16:00', '16:00', '16:00', '16:15']);
  expect(await restaurant.hours('emp-priya', '2026-12-07')).toEqual([40.25, 40, 0.25]);
});

test('deleting a shift removes the overtime', { tag: ['@payroll', '@overtime'] }, async ({ api, restaurant }) => {
  expect(await restaurant.hours('emp-emilie', '2026-11-30')).toEqual([42.5, 40, 2.5]);
  const id = await restaurant.shiftId('emp-emilie', '2026-12-04T10:00:00-05:00');
  await api.expectResponse(await restaurant.deleteShift(id), 'deleteShift', 204);
  expect(await restaurant.hours('emp-emilie', '2026-11-30')).toEqual([34, 34, 0]);
});

test('overtime is counted per week', { tag: ['@payroll', '@overtime'] }, async ({ restaurant }) => {
  await addDays(restaurant, 7, ['18:00', '18:00', '18:00']);
  await addDays(restaurant, 14, ['18:00', '18:00', '18:00']);
  expect(await restaurant.hours('emp-priya', '2026-12-07')).toEqual([30, 30, 0]);
  expect(await restaurant.hours('emp-priya', '2026-12-14')).toEqual([30, 30, 0]);
});

// Rules 1 and 2: which week does a shift belong to?
const boundaries = [
  {
    name: 'a shift crossing into the next week counts in its start week',
    start: '2026-12-13T20:00:00-05:00', end: '2026-12-14T04:00:00-05:00',
    week: '2026-12-07', other: '2026-12-14', hours: 8, tags: ['@sanity'],
  },
  {
    name: 'a shift starting Monday 00:00 counts in the new week',
    start: '2026-12-14T00:00:00-05:00', end: '2026-12-14T08:00:00-05:00',
    week: '2026-12-14', other: '2026-12-07', hours: 8, tags: [],
  },
  {
    name: 'a shift starting Sunday 23:59:59 counts in the old week',
    start: '2026-12-13T23:59:59-05:00', end: '2026-12-14T07:59:59-05:00',
    week: '2026-12-07', other: '2026-12-14', hours: 8, tags: [],
  },
  {
    name: 'the week is decided in Montreal time, not UTC',
    start: '2026-12-14T03:00:00Z', end: '2026-12-14T07:00:00Z', // Sun Dec 13 22:00 Montreal
    week: '2026-12-07', other: '2026-12-14', hours: 4, tags: [],
  },
  {
    name: 'Sunday 23:00 ending the fall-back week counts in that week',
    start: '2026-11-01T23:00:00-05:00', end: '2026-11-02T03:00:00-05:00',
    week: '2026-10-26', other: '2026-11-02', hours: 4, tags: ['@dst'],
  },
  {
    name: 'Monday 00:00 after the spring-forward week counts in the new week',
    start: '2027-03-15T00:00:00-04:00', end: '2027-03-15T04:00:00-04:00',
    week: '2027-03-15', other: '2027-03-08', hours: 4, tags: ['@dst'],
  },
];
for (const { name, start, end, week, other, hours, tags } of boundaries) {
  test(name, { tag: ['@payroll', '@week', ...tags] }, async ({ restaurant }) => {
    // emp-priya has no seeded shifts in any of these weeks.
    const shift = await restaurant.addShift('emp-priya', start, end);
    expect.soft(await restaurant.hours('emp-priya', week), `hours in week ${week}`).toEqual([hours, hours, 0]);
    expect.soft(await restaurant.hours('emp-priya', other), `hours in week ${other}`).toEqual([0, 0, 0]);
    expect.soft((await restaurant.shifts(week)).filter((s) => s.id === shift.id), `listed in ${week}`).toEqual([shift]);
    expect.soft((await restaurant.shifts(other)).filter((s) => s.id === shift.id), `not listed in ${other}`).toEqual([]);
  });
}

test('rejected shifts do not change payroll', { tag: ['@payroll', '@overlap', '@duration'] }, async ({ restaurant }) => {
  const before = await restaurant.payroll('2026-11-30');
  await restaurant.expectRejected(
    { employeeId: 'emp-priya', start: '2026-12-01T15:00:00-05:00', end: '2026-12-01T18:00:00-05:00' }, 409);
  await restaurant.expectRejected(
    { employeeId: 'emp-priya', start: '2026-12-03T00:00:00-05:00', end: '2026-12-03T17:00:00-05:00' }, 422);
  expect(await restaurant.payroll('2026-11-30')).toEqual(before);
});

test('missing weekStart returns 400', { tag: ['@payroll', '@validation'] }, async ({ api, restaurant }) => {
  await api.expectResponse(await restaurant.getPayroll(), 'payroll', 400);
});

for (const weekStart of ['2026/11/30', '2026-13-01', 'abc']) {
  test(`badly formatted weekStart "${weekStart}" returns 400 for payroll`, { tag: ['@payroll', '@validation'] }, async ({ api, restaurant }) => {
    // BUG-1: weekStart must be a valid Monday
    test.fail(weekStart === '2026-13-01');
    await api.expectResponse(await restaurant.getPayroll(weekStart), 'payroll', 400);
  });
}

for (const [day, weekStart] of [['Tuesday', '2026-12-01'], ['Sunday', '2026-12-06']]) {
  test(`weekStart on a ${day} returns 400 for payroll`, { tag: ['@payroll', '@week', '@validation'] }, async ({ api, restaurant }) => {
    // BUG-1: weekStart must be a valid Monday
    test.fail();
    await api.expectResponse(await restaurant.getPayroll(weekStart), 'payroll', 400);
  });
}

test('payroll of an unknown restaurant returns 404', { tag: ['@payroll'] }, async ({ api, request }) => {
  const response = await request.get('/api/restaurants/does-not-exist/payroll', { params: { weekStart: '2026-11-30' } });
  await api.expectResponse(response, 'payroll', 404);
});
