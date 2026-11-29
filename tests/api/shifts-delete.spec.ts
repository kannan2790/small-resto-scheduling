import { test, expect } from '../fixtures';

test('delete a shift', { tag: ['@smoke', '@shifts'] }, async ({ api, restaurant }) => {
  const before = await restaurant.shifts();
  expect(before.filter((s) => s.id === 'sh-p1')).toHaveLength(1);
  await api.expectResponse(await restaurant.deleteShift('sh-p1'), 'deleteShift', 204);
  expect(await restaurant.shifts()).toEqual(before.filter((s) => s.id !== 'sh-p1'));
});

test('a past shift can be deleted', { tag: ['@shifts'] }, async ({ api, restaurant }) => {
  const id = await restaurant.shiftId('emp-jf', '2026-10-31T22:00:00-04:00');
  const before = await restaurant.shifts();
  await api.expectResponse(await restaurant.deleteShift(id), 'deleteShift', 204);
  expect(await restaurant.shifts()).toEqual(before.filter((s) => s.id !== id));
});

test('a shift created through the API can be deleted', { tag: ['@shifts'] }, async ({ api, restaurant }) => {
  const before = await restaurant.shifts();
  const shift = await restaurant.addShift('emp-priya', '2026-12-10T09:00:00-05:00', '2026-12-10T17:00:00-05:00');
  await api.expectResponse(await restaurant.deleteShift(shift.id), 'deleteShift', 204);
  expect(await restaurant.shifts()).toEqual(before);
});

test('deleting an unknown shift returns 404', { tag: ['@shifts'] }, async ({ api, restaurant }) => {
  const before = await restaurant.shifts();
  await api.expectResponse(await restaurant.deleteShift('sh-nope'), 'deleteShift', 404);
  expect(await restaurant.shifts()).toEqual(before);
});

test('deleting the same shift twice returns 404 the second time', { tag: ['@shifts'] }, async ({ api, restaurant }) => {
  await api.expectResponse(await restaurant.deleteShift('sh-p1'), 'deleteShift', 204);
  await api.expectResponse(await restaurant.deleteShift('sh-p1'), 'deleteShift', 404);
});

test('deleting from an unknown restaurant returns 404', { tag: ['@shifts'] }, async ({ api, request }) => {
  const response = await request.delete('/api/restaurants/does-not-exist/shifts/sh-p1');
  await api.expectResponse(response, 'deleteShift', 404);
});

test('deleting a shift does not affect another restaurant', { tag: ['@shifts', '@restaurants'] }, async ({ api }) => {
  const a = await api.newRestaurant();
  const b = await api.newRestaurant();
  const before = await b.shifts();
  await api.expectResponse(await a.deleteShift('sh-p1'), 'deleteShift', 204);
  expect(await b.shifts()).toEqual(before);
});

test('deleting a shift frees its time slot', { tag: ['@shifts', '@overlap'] }, async ({ api, restaurant }) => {
  await api.expectResponse(await restaurant.deleteShift('sh-p1'), 'deleteShift', 204);
  const shift = await restaurant.addShift('emp-priya', '2026-12-01T08:00:00-05:00', '2026-12-01T16:00:00-05:00');
  expect((await restaurant.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
});
