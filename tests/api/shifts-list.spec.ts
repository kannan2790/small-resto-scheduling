import { test, expect, asInstants, SEED_SHIFTS } from '../fixtures';

test('list all shifts, sorted by start', { tag: ['@smoke', '@shifts', '@schema'] }, async ({ restaurant }) => {
  expect(asInstants(await restaurant.shifts())).toEqual(asInstants(SEED_SHIFTS));
});

test('filter shifts by week', { tag: ['@sanity', '@shifts', '@week'] }, async ({ restaurant }) => {
  // Every seeded shift except the first one (Oct 31) is in the week of Nov 30.
  expect(asInstants(await restaurant.shifts('2026-11-30'))).toEqual(asInstants(SEED_SHIFTS.slice(1)));
});

test('a shift crossing into the next week is listed only in its start week', { tag: ['@sanity', '@shifts', '@week'] }, async ({ restaurant }) => {
  const shift = await restaurant.addShift('emp-priya', '2026-12-13T20:00:00-05:00', '2026-12-14T04:00:00-05:00');
  expect(await restaurant.shifts('2026-12-07')).toEqual([shift]);
  expect(await restaurant.shifts('2026-12-14')).toEqual([]);
});

test('shifts are sorted by real instant when offsets differ', { tag: ['@shifts'] }, async ({ restaurant }) => {
  // As text, "…T13:00:00Z" sorts after "…T09:00:00-05:00", but it is one hour earlier (08:00 Montreal).
  const later = await restaurant.addShift('emp-priya', '2026-12-08T09:00:00-05:00', '2026-12-08T10:00:00-05:00');
  const earlier = await restaurant.addShift('emp-jf', '2026-12-08T13:00:00Z', '2026-12-08T15:00:00Z');
  expect(await restaurant.shifts('2026-12-07')).toEqual([earlier, later]);
});

for (const weekStart of ['30-11-2026', 'abc']) {
  test(`badly formatted weekStart "${weekStart}" returns 400 for shifts`, { tag: ['@shifts', '@validation'] }, async ({ api, restaurant }) => {
    await api.expectResponse(await restaurant.getShifts(weekStart), 'listShifts', 400);
  });
}

for (const [day, weekStart] of [['Tuesday', '2026-12-01'], ['Sunday', '2026-12-06']]) {
  test(`weekStart on a ${day} returns 400 for shifts`, { tag: ['@shifts', '@week', '@validation'] }, async ({ api, restaurant }) => {
    // BUG-1: weekStart must be a valid Monday
    test.fail();
    await api.expectResponse(await restaurant.getShifts(weekStart), 'listShifts', 400);
  });
}

test('shifts of an unknown restaurant returns 404', { tag: ['@shifts'] }, async ({ api, request }) => {
  const response = await request.get('/api/restaurants/does-not-exist/shifts');
  await api.expectResponse(response, 'listShifts', 404);
});
