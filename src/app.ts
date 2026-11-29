import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { computePayroll } from './payroll.js';
import { MemoryStore, type Store } from './store.js';
import { DATE_ONLY, ISO_WITH_OFFSET, weekWindow } from './time.js';
import type { Role, Shift } from './types.js';

/** Set per environment at deploy time: local | ci | pr | staging | prod */
const APP_ENV = process.env.APP_ENV ?? 'local';
/** Set by CI from the git tag or commit SHA, so every response says which build it came from. */
const APP_VERSION = process.env.APP_VERSION ?? 'dev';
const MAX_SHIFT_HOURS = 16;
const ROLES: Role[] = ['server', 'cook', 'manager', 'dishwasher'];

const store: Store = new MemoryStore();
const WEB_DIST = resolve(process.env.WEB_DIST ?? join(process.cwd(), 'web', 'dist'));

type Req = IncomingMessage & { body?: unknown };

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('x-app-version', APP_VERSION);
  res.end(JSON.stringify(body));
}

const fail = (res: ServerResponse, status: number, error: string) => send(res, status, { error });

/** Works both under the GCP Functions Framework (body already parsed) and a plain Node server. */
async function readJson(req: Req): Promise<unknown> {
  if (req.body !== undefined && !(Buffer.isBuffer(req.body) && req.body.length === 0)) {
    return typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  }
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

function serveStatic(pathname: string, res: ServerResponse) {
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let file = join(WEB_DIST, safe);
  if (!file.startsWith(WEB_DIST) || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(WEB_DIST, 'index.html'); // SPA fallback
  }
  if (!existsSync(file)) return fail(res, 404, 'UI not built. Run: npm run build');
  res.statusCode = 200;
  res.setHeader('content-type', MIME[extname(file)] ?? 'application/octet-stream');
  res.end(readFileSync(file));
}

export async function app(req: Req, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = req.method ?? 'GET';

  try {
    if (path === '/health') {
      return send(res, 200, { status: 'ok', env: APP_ENV, version: APP_VERSION });
    }

    // Test-data endpoint. Never exposed in production.
    if (path === '/api/test/restaurants' && method === 'POST') {
      if (APP_ENV === 'prod') return fail(res, 404, 'Not found');
      const r = store.createSeeded();
      return send(res, 201, { id: r.id, name: r.name });
    }

    const m = path.match(/^\/api\/restaurants\/([^/]+)(\/.*)?$/);
    if (m) {
      const restaurant = store.get(decodeURIComponent(m[1]));
      if (!restaurant) return fail(res, 404, 'Restaurant not found');
      const sub = m[2] ?? '';

      if (sub === '' && method === 'GET') {
        return send(res, 200, { id: restaurant.id, name: restaurant.name, timezone: restaurant.timezone });
      }

      if (sub === '/employees' && method === 'GET') {
        return send(res, 200, restaurant.employees);
      }

      if (sub === '/shifts' && method === 'GET') {
        const weekStart = url.searchParams.get('weekStart');
        let shifts = restaurant.shifts;
        if (weekStart) {
          if (!DATE_ONLY.test(weekStart)) return fail(res, 400, 'weekStart must be YYYY-MM-DD');
          const [from, to] = weekWindow(weekStart, restaurant.timezone);
          shifts = shifts.filter((s) => Date.parse(s.start) >= from && Date.parse(s.start) < to);
        }
        return send(res, 200, [...shifts].sort((a, b) => Date.parse(a.start) - Date.parse(b.start)));
      }

      if (sub === '/shifts' && method === 'POST') {
        let body: Record<string, unknown>;
        try {
          body = (await readJson(req)) as Record<string, unknown>;
        } catch {
          return fail(res, 400, 'Body must be valid JSON');
        }
        const { employeeId, start, end, role } = body ?? {};
        if (typeof employeeId !== 'string' || typeof start !== 'string' || typeof end !== 'string') {
          return fail(res, 400, 'employeeId, start and end are required');
        }
        if (!ISO_WITH_OFFSET.test(start) || !ISO_WITH_OFFSET.test(end) || isNaN(Date.parse(start)) || isNaN(Date.parse(end))) {
          return fail(res, 400, 'start and end must be ISO 8601 with a timezone offset');
        }
        const employee = restaurant.employees.find((e) => e.id === employeeId);
        if (!employee) return fail(res, 422, 'Unknown employee');
        if (role !== undefined && !ROLES.includes(role as Role)) return fail(res, 422, 'Unknown role');

        const s = Date.parse(start);
        const e = Date.parse(end);
        if (e <= s) return fail(res, 422, 'end must be after start');
        if ((e - s) / 3_600_000 > MAX_SHIFT_HOURS) return fail(res, 422, `Shift cannot exceed ${MAX_SHIFT_HOURS} hours`);

        const overlap = restaurant.shifts.find(
          (x) => x.employeeId === employeeId && s < Date.parse(x.end) && e > Date.parse(x.start),
        );
        if (overlap) return fail(res, 409, `Overlaps shift ${overlap.id}`);

        const shift: Shift = { id: `sh-${randomUUID()}`, employeeId, role: (role as Role) ?? employee.role, start, end };
        restaurant.shifts.push(shift);
        store.save(restaurant);
        return send(res, 201, shift);
      }

      const del = sub.match(/^\/shifts\/([^/]+)$/);
      if (del && method === 'DELETE') {
        const idx = restaurant.shifts.findIndex((x) => x.id === del[1]);
        if (idx === -1) return fail(res, 404, 'Shift not found');
        restaurant.shifts.splice(idx, 1);
        store.save(restaurant);
        res.statusCode = 204;
        return res.end();
      }

      if (sub === '/payroll' && method === 'GET') {
        const weekStart = url.searchParams.get('weekStart');
        if (!weekStart || !DATE_ONLY.test(weekStart)) return fail(res, 400, 'weekStart must be YYYY-MM-DD');
        return send(res, 200, { weekStart, lines: computePayroll(restaurant, weekStart) });
      }

      return fail(res, 405, 'Method not allowed');
    }

    if (path.startsWith('/api/')) return fail(res, 404, 'Not found');
    return serveStatic(path, res);
  } catch (err) {
    console.error(JSON.stringify({ severity: 'ERROR', message: String(err), path, method }));
    return fail(res, 500, 'Internal error');
  }
}
