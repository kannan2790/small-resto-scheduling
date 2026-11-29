import { test, expect, type NewShift, type Role } from '../fixtures';

const valid: NewShift = {
  employeeId: 'emp-priya',
  start: '2026-12-03T09:00:00-05:00',
  end: '2026-12-03T17:00:00-05:00',
};
/** Generated ids can't be known in advance. */
const generatedId = expect.stringMatching(/\S/);

test('create a valid shift', { tag: ['@smoke', '@shifts', '@schema'] }, async ({ restaurant }) => {
  const shift = await restaurant.addShift(valid.employeeId, valid.start, valid.end);
  expect(shift).toEqual({ id: generatedId, ...valid, role: 'manager' });
  expect((await restaurant.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
});

test('omitted role defaults to the employee role', { tag: ['@sanity', '@shifts'] }, async ({ restaurant }) => {
  const shift = await restaurant.addShift('emp-jf', valid.start, valid.end);
  expect(shift.role).toBe('cook');
});

for (const role of ['server', 'cook', 'manager', 'dishwasher'] as Role[]) {
  test(`any employee may work the role "${role}"`, { tag: ['@shifts'] }, async ({ restaurant }) => {
    const shift = await restaurant.addShift('emp-lucas', valid.start, valid.end, role);
    expect(shift.role).toBe(role);
    expect((await restaurant.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
  });
}

const formats = [
  { name: 'UTC "Z"', start: '2026-12-03T14:00:00Z', end: '2026-12-03T22:00:00Z' },
  { name: 'a non-Montreal offset', start: '2026-12-03T15:00:00+01:00', end: '2026-12-03T23:00:00+01:00' },
  { name: 'seconds', start: '2026-12-03T09:00:15-05:00', end: '2026-12-03T17:00:45-05:00' },
  { name: 'milliseconds', start: '2026-12-03T09:00:00.000-05:00', end: '2026-12-03T17:00:00.000-05:00' },
];
for (const { name, start, end } of formats) {
  test(`start and end with ${name} are returned exactly as sent`, { tag: ['@shifts'] }, async ({ restaurant }) => {
    const shift = await restaurant.addShift('emp-priya', start, end);
    expect(shift).toEqual({ id: generatedId, employeeId: 'emp-priya', role: 'manager', start, end });
    expect((await restaurant.shifts()).filter((s) => s.id === shift.id)).toEqual([shift]);
  });
}

test('a one-second shift is allowed', { tag: ['@shifts', '@duration'] }, async ({ restaurant }) => {
  const start = '2026-12-03T09:00:00-05:00';
  const end = '2026-12-03T09:00:01-05:00';
  const shift = await restaurant.addShift('emp-priya', start, end);
  expect(shift).toEqual({ id: generatedId, employeeId: 'emp-priya', role: 'manager', start, end });
});

test('unknown extra fields are ignored', { tag: ['@shifts', '@validation'] }, async ({ api, restaurant }) => {
  const response = await restaurant.postShift({ ...valid, foo: 1 });
  const shift = await api.expectResponse(response, 'createShift', 201);
  expect(shift).toEqual({ id: generatedId, ...valid, role: 'manager' });
});

test('a body that is not valid JSON returns 400', { tag: ['@shifts', '@validation'] }, async ({ api, request, restaurant }) => {
  // BUG-3: on the deployed GCP revision the Functions Framework rejects malformed JSON itself
  // and returns an HTML 400 without our headers. Expected to fail only when BASE_URL is set.
  test.fail(!!process.env.BASE_URL, 'BUG-3: deployed function returns HTML for malformed JSON');
  const before = await restaurant.shifts();
  const response = await request.post(`${restaurant.url}/shifts`, {
    headers: { 'content-type': 'application/json' },
    data: Buffer.from('{bad json'), // a Buffer is sent as is; a string would be re-encoded as JSON
  });
  await api.expectResponse(response, 'createShift', 400);
  expect(await restaurant.shifts()).toEqual(before);
});

for (const field of ['employeeId', 'start', 'end'] as const) {
  test(`missing ${field} returns 400`, { tag: ['@shifts', '@validation'] }, async ({ restaurant }) => {
    const { [field]: _omitted, ...body } = valid;
    await restaurant.expectRejected(body, 400);
  });
}

const badRequests = [
  { name: 'numeric employeeId', body: { ...valid, employeeId: 123 } },
  { name: 'null start', body: { ...valid, start: null } },
  { name: 'numeric end', body: { ...valid, end: 1796335200000 } },
  { name: 'start without an offset', body: { ...valid, start: '2026-12-03T09:00:00' } },
  { name: 'end without an offset', body: { ...valid, end: '2026-12-03T17:00:00' } },
  { name: 'start that is not a date', body: { ...valid, start: 'tomorrow' } },
];
for (const { name, body } of badRequests) {
  test(`${name} returns 400`, { tag: ['@shifts', '@validation'] }, async ({ restaurant }) => {
    await restaurant.expectRejected(body, 400);
  });
}

test('unknown employee returns 422', { tag: ['@sanity', '@shifts'] }, async ({ restaurant }) => {
  await restaurant.expectRejected({ ...valid, employeeId: 'emp-ghost' }, 422);
});

test('unknown role returns 422', { tag: ['@shifts', '@validation'] }, async ({ restaurant }) => {
  await restaurant.expectRejected({ ...valid, role: 'bartender' }, 422);
});

test('bad timestamp is reported before unknown employee (400)', { tag: ['@shifts', '@validation'] }, async ({ restaurant }) => {
  await restaurant.expectRejected({ ...valid, employeeId: 'emp-ghost', start: '2026-12-03T09:00:00' }, 400);
});

test('creating a shift in an unknown restaurant returns 404', { tag: ['@shifts'] }, async ({ api, request }) => {
  const response = await request.post('/api/restaurants/does-not-exist/shifts', { data: valid });
  await api.expectResponse(response, 'createShift', 404);
});
