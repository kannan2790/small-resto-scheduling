import { test, expect, EMPLOYEES, type Employee } from '../fixtures';

test('creating a test restaurant returns a unique id', { tag: ['@smoke', '@restaurants', '@schema'] }, async ({ api }) => {
  const first = await api.newRestaurant();
  const second = await api.newRestaurant();
  expect(first.id).not.toBe(second.id);
});

test('a shift created in one restaurant does not appear in another', { tag: ['@sanity', '@restaurants'] }, async ({ api }) => {
  const a = await api.newRestaurant();
  const b = await api.newRestaurant();
  const before = await b.shifts();
  await a.addShift('emp-priya', '2026-12-03T09:00:00-05:00', '2026-12-03T17:00:00-05:00');
  expect(await b.shifts()).toEqual(before);
});

test('overlaps are only checked within the same restaurant', { tag: ['@restaurants', '@overlap'] }, async ({ api }) => {
  const a = await api.newRestaurant();
  const b = await api.newRestaurant();
  const times = ['2026-12-03T09:00:00-05:00', '2026-12-03T17:00:00-05:00'] as const;
  await a.addShift('emp-priya', ...times);
  const shift = await b.addShift('emp-priya', ...times);
  expect((await b.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
});

test('payroll only counts shifts of the same restaurant', { tag: ['@restaurants', '@payroll'] }, async ({ api }) => {
  const a = await api.newRestaurant();
  const b = await api.newRestaurant();
  await a.addShift('emp-priya', '2026-12-10T09:00:00-05:00', '2026-12-10T17:00:00-05:00');
  expect(await a.hours('emp-priya', '2026-12-07')).toEqual([8, 8, 0]);
  expect(await b.hours('emp-priya', '2026-12-07')).toEqual([0, 0, 0]);
});

test('get a restaurant', { tag: ['@smoke', '@restaurants', '@schema'] }, async ({ api, request, restaurant }) => {
  const body = await api.expectResponse(await request.get(restaurant.url), 'getRestaurant', 200);
  expect(body).toEqual({ id: restaurant.id, name: restaurant.name, timezone: 'America/Montreal' });
});

test('get an unknown restaurant returns 404', { tag: ['@restaurants', '@schema'] }, async ({ api, request }) => {
  const response = await request.get('/api/restaurants/does-not-exist');
  await api.expectResponse(response, 'getRestaurant', 404);
});

test('list the seeded employees', { tag: ['@smoke', '@restaurants', '@schema'] }, async ({ api, request, restaurant }) => {
  const response = await request.get(`${restaurant.url}/employees`);
  const body = await api.expectResponse<Employee[]>(response, 'listEmployees', 200);
  expect([...body].sort((a, b) => a.id.localeCompare(b.id))).toEqual(EMPLOYEES);
});

test('employees of an unknown restaurant returns 404', { tag: ['@restaurants'] }, async ({ api, request }) => {
  const response = await request.get('/api/restaurants/does-not-exist/employees');
  await api.expectResponse(response, 'listEmployees', 404);
});
