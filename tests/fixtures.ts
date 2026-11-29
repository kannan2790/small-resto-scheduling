/**
 * Shared fixtures for the API tests.
 * Every test gets its own freshly seeded restaurant, so all tests can run in parallel.
 * Sources: the business rules and decisions in CLAUDE.md, and api/openapi.yaml.
 */
import { readFileSync } from 'node:fs';
import { test as base, expect, type APIRequestContext, type APIResponse } from '@playwright/test';
import { Ajv } from 'ajv';
import addFormatsModule from 'ajv-formats';
import { parse } from 'yaml';

export { expect };

// ---------- types ----------

export type Role = 'server' | 'cook' | 'manager' | 'dishwasher';
export interface NewShift { employeeId: string; start: string; end: string; role?: Role }
export interface Shift { id: string; employeeId: string; role: Role; start: string; end: string }
export interface Employee { id: string; name: string; role: Role }
export interface PayrollLine {
  employeeId: string; name: string; totalHours: number; regularHours: number; overtimeHours: number;
}
export interface Payroll { weekStart: string; lines: PayrollLine[] }
export interface ErrorBody { error: string }

// ---------- seed data, as documented in openapi.yaml ----------

export const EMPLOYEES: Employee[] = [
  { id: 'emp-emilie', name: 'Émilie Tremblay', role: 'server' },
  { id: 'emp-jf', name: 'Jean-François Côté', role: 'cook' },
  { id: 'emp-lucas', name: 'Lucas Martin', role: 'dishwasher' },
  { id: 'emp-priya', name: 'Priya Nair', role: 'manager' },
];

const seed = (employeeId: string, start: string, end: string) => ({ employeeId, start, end });

/** All 8 seeded shifts, in ascending start order. */
export const SEED_SHIFTS = [
  seed('emp-jf', '2026-10-31T22:00:00-04:00', '2026-11-01T06:00:00-05:00'),
  seed('emp-emilie', '2026-11-30T10:00:00-05:00', '2026-11-30T18:30:00-05:00'),
  seed('emp-priya', '2026-12-01T08:00:00-05:00', '2026-12-01T16:00:00-05:00'),
  seed('emp-emilie', '2026-12-01T10:00:00-05:00', '2026-12-01T18:30:00-05:00'),
  seed('emp-emilie', '2026-12-02T10:00:00-05:00', '2026-12-02T18:30:00-05:00'),
  seed('emp-emilie', '2026-12-03T10:00:00-05:00', '2026-12-03T18:30:00-05:00'),
  seed('emp-emilie', '2026-12-04T10:00:00-05:00', '2026-12-04T18:30:00-05:00'),
  seed('emp-lucas', '2026-12-05T22:00:00-05:00', '2026-12-06T03:00:00-05:00'),
];

/** The time format of seeded shifts is not documented, so compare them as instants. */
export const asInstants = (shifts: { employeeId: string; start: string; end: string }[]) =>
  shifts.map((s) => ({ employeeId: s.employeeId, start: Date.parse(s.start), end: Date.parse(s.end) }));

// ---------- schema validation against openapi.yaml ----------

const spec = parse(readFileSync(new URL('../api/openapi.yaml', import.meta.url), 'utf8'));
const ajv = new Ajv({ strict: false, allErrors: true, validateSchema: false });
// ajv-formats is CommonJS: the plugin is either the import itself or its `default`.
const addFormats = ((addFormatsModule as any).default ?? addFormatsModule) as (a: Ajv) => void;
addFormats(ajv);
ajv.addSchema(spec, 'openapi');

const OPERATIONS = {
  health: ['get', '/health'],
  createRestaurant: ['post', '/api/test/restaurants'],
  getRestaurant: ['get', '/api/restaurants/{restaurantId}'],
  listEmployees: ['get', '/api/restaurants/{restaurantId}/employees'],
  listShifts: ['get', '/api/restaurants/{restaurantId}/shifts'],
  createShift: ['post', '/api/restaurants/{restaurantId}/shifts'],
  deleteShift: ['delete', '/api/restaurants/{restaurantId}/shifts/{shiftId}'],
  payroll: ['get', '/api/restaurants/{restaurantId}/payroll'],
} as const;
export type Operation = keyof typeof OPERATIONS;

const pointer = (...parts: string[]) =>
  parts.map((p) => encodeURIComponent(p.replace(/~/g, '~0').replace(/\//g, '~1'))).join('/');

/** Returns the schema errors of `body` for the response documented for this operation and status. */
function schemaErrors(operation: Operation, status: number, body: unknown) {
  const [method, path] = OPERATIONS[operation];
  const documented = spec.paths[path][method].responses[String(status)];
  if (!documented) throw new Error(`openapi.yaml documents no ${status} response for ${method} ${path}`);
  const base: string = documented.$ref
    ? documented.$ref.slice(1)
    : '/' + pointer('paths', path, method, 'responses', String(status));
  const validate = ajv.getSchema(`openapi#${base}/${pointer('content', 'application/json', 'schema')}`);
  if (!validate) throw new Error(`No JSON schema for ${method} ${path} ${status}`);
  validate(body);
  return validate.errors ?? [];
}

// ---------- API client ----------

export class Api {
  constructor(readonly request: APIRequestContext, readonly appVersion: string) {}

  /**
   * Asserts the exact status code, the x-app-version header (on every response with a body)
   * and the response schema. Returns the parsed body.
   */
  async expectResponse<T = unknown>(response: APIResponse, operation: Operation, status: number): Promise<T> {
    expect(response.status(), `${response.url()} -> ${await response.text()}`).toBe(status);
    if (status === 204) {
      expect((await response.body()).length, '204 must have no body').toBe(0);
      return undefined as T;
    }
    // Soft: a header problem is reported without hiding the result of the other assertions.
    expect.soft(response.headers()['x-app-version'], `x-app-version on ${status} ${operation}`).toBe(this.appVersion);
    expect(response.headers()['content-type']).toMatch(/^application\/json\b/);
    const body = await response.json();
    expect(schemaErrors(operation, status, body), `schema of ${status} ${operation}`).toEqual([]);
    return body as T;
  }

  /** Creates a new, isolated, freshly seeded restaurant. */
  async newRestaurant(): Promise<Restaurant> {
    const response = await this.request.post('/api/test/restaurants');
    const { id, name } = await this.expectResponse<{ id: string; name: string }>(response, 'createRestaurant', 201);
    return new Restaurant(this, id, name);
  }
}

export class Restaurant {
  readonly url: string;

  constructor(private readonly api: Api, readonly id: string, readonly name: string) {
    this.url = `/api/restaurants/${id}`;
  }

  // Raw requests: the test decides what status to expect.
  postShift(data: object) {
    return this.api.request.post(`${this.url}/shifts`, { data });
  }

  deleteShift(shiftId: string) {
    return this.api.request.delete(`${this.url}/shifts/${shiftId}`);
  }

  getShifts(weekStart?: string) {
    return this.api.request.get(`${this.url}/shifts`, weekStart === undefined ? {} : { params: { weekStart } });
  }

  getPayroll(weekStart?: string) {
    return this.api.request.get(`${this.url}/payroll`, weekStart === undefined ? {} : { params: { weekStart } });
  }

  // Helpers that expect success.
  async addShift(employeeId: string, start: string, end: string, role?: Role): Promise<Shift> {
    const data: NewShift = { employeeId, start, end, ...(role && { role }) };
    return this.api.expectResponse<Shift>(await this.postShift(data), 'createShift', 201);
  }

  async shifts(weekStart?: string): Promise<Shift[]> {
    return this.api.expectResponse<Shift[]>(await this.getShifts(weekStart), 'listShifts', 200);
  }

  /** The id of an existing shift, looked up by employee and start instant. */
  async shiftId(employeeId: string, start: string): Promise<string> {
    const matches = (await this.shifts()).filter(
      (s) => s.employeeId === employeeId && Date.parse(s.start) === Date.parse(start),
    );
    expect(matches, `exactly one shift of ${employeeId} at ${start}`).toHaveLength(1);
    return matches[0].id;
  }

  async payroll(weekStart: string): Promise<Payroll> {
    const body = await this.api.expectResponse<Payroll>(await this.getPayroll(weekStart), 'payroll', 200);
    expect(body.weekStart).toBe(weekStart);
    expect(body.lines.map((l) => l.employeeId).sort()).toEqual(EMPLOYEES.map((e) => e.id));
    for (const line of body.lines) {
      expect(
        Math.abs(line.totalHours - (line.regularHours + line.overtimeHours)),
        `total = regular + overtime for ${line.employeeId}`,
      ).toBeLessThanOrEqual(0.01);
    }
    return body;
  }

  /** [total, regular, overtime] of one employee for one week. */
  async hours(employeeId: string, weekStart: string): Promise<[number, number, number]> {
    const line = (await this.payroll(weekStart)).lines.find((l) => l.employeeId === employeeId)!;
    return [line.totalHours, line.regularHours, line.overtimeHours];
  }

  /** Posts a shift that must be rejected, and checks that nothing changed. */
  async expectRejected(data: object, status: 400 | 409 | 422): Promise<ErrorBody> {
    const before = await this.shifts();
    const response = await this.postShift(data);
    // Check the data first-hand even when the status is wrong, so a report shows both problems.
    expect.soft(response.status(), 'status of the rejected request').toBe(status);
    expect(await this.shifts(), 'a rejected request must not change data').toEqual(before);
    return this.api.expectResponse<ErrorBody>(response, 'createShift', status);
  }
}

// ---------- fixtures ----------

export const test = base.extend<{ api: Api; restaurant: Restaurant }>({
  api: async ({ request }, use) => {
    const response = await request.get('/health');
    expect(response.status()).toBe(200);
    const { version } = await response.json();
    expect(version).toMatch(/\S/);
    await use(new Api(request, version));
  },
  restaurant: async ({ api }, use) => {
    await use(await api.newRestaurant());
  },
});
