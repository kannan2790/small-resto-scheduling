import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { messages, type Lang } from './i18n';

type Role = 'server' | 'cook' | 'manager' | 'dishwasher';
interface Employee { id: string; name: string; role: Role }
interface Shift { id: string; employeeId: string; role: Role; start: string; end: string }
interface PayrollLine { employeeId: string; name: string; totalHours: number; regularHours: number; overtimeHours: number }

const params = new URLSearchParams(window.location.search);
const restaurantId = params.get('r') ?? 'demo';
const weekStart = params.get('weekStart') ?? '2026-11-30';
const TZ = 'America/Montreal';
const api = (p: string) => `/api/restaurants/${encodeURIComponent(restaurantId)}${p}`;

function initialLang(): Lang {
  const q = params.get('lang');
  if (q === 'en' || q === 'fr') return q;
  return navigator.language.toLowerCase().startsWith('en') ? 'en' : 'fr'; // French is the default
}

export function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = messages[lang];
  const [name, setName] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[] | null>(null);
  const [payroll, setPayroll] = useState<PayrollLine[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ employeeId: '', start: '', end: '' });

  const fmt = useMemo(
    () => new Intl.DateTimeFormat(lang === 'fr' ? 'fr-CA' : 'en-CA', { timeZone: TZ, weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
    [lang],
  );

  const load = useCallback(async () => {
    const [r, e, s, p] = await Promise.all([
      fetch(api('')).then((x) => x.json()),
      fetch(api('/employees')).then((x) => x.json()),
      fetch(api(`/shifts?weekStart=${weekStart}`)).then((x) => x.json()),
      fetch(api(`/payroll?weekStart=${weekStart}`)).then((x) => x.json()),
    ]);
    setName(r.name);
    setEmployees(e);
    setShifts(s);
    setPayroll(p.lines);
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const byId = (id: string) => employees.find((e) => e.id === id);
  const hours = (s: Shift) => ((Date.parse(s.end) - Date.parse(s.start)) / 3_600_000).toFixed(2);

  async function addShift(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    // datetime-local has no zone; the browser's zone is used. Sent as UTC ISO.
    const body = { employeeId: form.employeeId, start: new Date(form.start).toISOString(), end: new Date(form.end).toISOString() };
    const res = await fetch(api('/shifts'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (!res.ok) {
      const { error: msg } = await res.json();
      setError(res.status === 409 ? t.errOverlap : `${t.errGeneric} ${msg}`);
      return;
    }
    setForm({ employeeId: '', start: '', end: '' });
    await load();
  }

  async function remove(id: string) {
    await fetch(api(`/shifts/${id}`), { method: 'DELETE' });
    await load();
  }

  return (
    <main>
      <header>
        <h1>{name}</h1>
        <button type="button" onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}>{t.switchLang}</button>
      </header>
      <p>{t.weekOf} {weekStart}</p>

      <section aria-labelledby="schedule-h">
        <h2 id="schedule-h">{t.schedule}</h2>
        {shifts === null ? (
          <p>{t.loading}</p>
        ) : shifts.length === 0 ? (
          <p>{t.noShifts}</p>
        ) : (
          <table aria-labelledby="schedule-h">
            <thead>
              <tr><th>{t.employee}</th><th>{t.role}</th><th>{t.start}</th><th>{t.end}</th><th>{t.hours}</th><th></th></tr>
            </thead>
            <tbody>
              {shifts.map((s) => (
                <tr key={s.id} data-testid={`shift-${s.id}`}>
                  <td>{byId(s.employeeId)?.name}</td>
                  <td>{t.roles[s.role]}</td>
                  <td>{fmt.format(new Date(s.start))}</td>
                  <td>{fmt.format(new Date(s.end))}</td>
                  <td>{hours(s)}</td>
                  <td><button type="button" onClick={() => void remove(s.id)}>{t.delete}</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <form onSubmit={(e) => void addShift(e)}>
        <label>
          {t.employee}
          <select required value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })}>
            <option value="" disabled>—</option>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </label>
        <label>
          {t.start}
          <input type="datetime-local" required value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
        </label>
        <label>
          {t.end}
          <input type="datetime-local" required value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
        </label>
        <button type="submit">{t.addShift}</button>
        {error && <p role="alert">{error}</p>}
      </form>

      <section aria-labelledby="payroll-h">
        <h2 id="payroll-h">{t.payroll}</h2>
        <table aria-labelledby="payroll-h">
          <thead>
            <tr><th>{t.employee}</th><th>{t.total}</th><th>{t.regular}</th><th>{t.overtime}</th></tr>
          </thead>
          <tbody>
            {payroll.map((l) => (
              <tr key={l.employeeId}>
                <td>{l.name}</td><td>{l.totalHours}</td><td>{l.regularHours}</td><td>{l.overtimeHours}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
