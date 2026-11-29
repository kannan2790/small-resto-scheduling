import { test, expect } from '../fixtures';

test('health returns status and build info', { tag: ['@smoke', '@system', '@schema'] }, async ({ api, request }) => {
  const response = await request.get('/health');
  const body = await api.expectResponse<{ status: string; version: string }>(response, 'health', 200);
  expect(body.status).toBe('ok');
  expect(response.headers()['x-app-version']).toBe(body.version);
});

test('every response with a body carries x-app-version', { tag: ['@sanity', '@system'] }, async ({ api, request, restaurant }) => {
  const shift = { employeeId: 'emp-priya', start: '2026-12-01T09:00:00-05:00', end: '2026-12-01T10:00:00-05:00' };
  const cases = [
    { status: 200, response: await request.get(restaurant.url) },
    { status: 201, response: await request.post('/api/test/restaurants') },
    { status: 400, response: await restaurant.getPayroll() },
    { status: 404, response: await request.get('/api/restaurants/does-not-exist') },
    { status: 409, response: await restaurant.postShift(shift) },
    { status: 422, response: await restaurant.postShift({ ...shift, employeeId: 'emp-ghost' }) },
  ];
  for (const { status, response } of cases) {
    expect.soft(response.status(), response.url()).toBe(status);
    expect.soft(response.headers()['x-app-version'], `x-app-version on ${status}`).toBe(api.appVersion);
  }
});
