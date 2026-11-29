# Schedule Page UI Test Plan (Manager)

## Application Overview

Scope: the schedule page only, used as a manager: view the week's shifts, add a shift, see the overlap error, delete a shift, and check that the payroll table updates. Five independent scenarios. French UI and business-rule edge cases already covered by the API tests (including overtime) are out of scope.

SOURCES OF EXPECTED VALUES. Behaviour and values come from the business rules and decisions in CLAUDE.md, from api/openapi.yaml (including its documented seed data), and from review feedback on this plan (the exact overlap message). Visible labels, hour formats (schedule hours `8.50`, payroll hours `8`), the role text `Cook` and locators were learned from the running UI on desktop Chromium. They are presentation assumptions. No application source was read.

KNOWN BUG. BUG-2: times entered in the Add shift form are saved in the browser's time zone, not America/Montreal. Scenario 5 covers it and is marked with `test.fail()`.

COMMON SETUP FOR EVERY SCENARIO. Import `test` and `expect` from `../fixtures` (tests/fixtures.ts). The `restaurant` fixture creates a fresh seeded restaurant per test, so all tests run in parallel. Start as tests/e2e/seed.spec.ts does: open `/?r=${restaurant.id}&lang=en&weekStart=2026-11-30` and expect the level 1 heading to have text `Café Saint-Henri`. Seed shift ids are looked up with `restaurant.shiftId(employeeId, start)` or `restaurant.shifts()`; only `sh-p1` may be hardcoded. No fixed waits, no retries to hide flakiness: rely on web-first assertions. The config sets `retries: 2` on CI; the plan does not depend on it.

HOW TO ASSERT.
- Do not assert formatted date or time strings, and do not assert full table snapshots.
- Find schedule rows by employee name + hours: `expect(scheduleRows(employee, hours)).toHaveCount(n)`.
- Check the number of shifts with `expect(scheduleRows()).toHaveCount(n)`.
- Assert each payroll row's cells exactly: `expect(payrollRow(name).getByRole('cell')).toHaveText([name, total, regular, overtime])`. Payroll row order is not asserted.

BASELINE B1, SCHEDULE (seed week of 2026-11-30): 7 data rows.

| Employee | Hours | Matching rows |
|---|---|---|
| Émilie Tremblay | 8.50 | 5 |
| Priya Nair | 8.00 | 1 |
| Lucas Martin | 5.00 | 1 |

Jean-François Côté has no shift in this week (the seeded one, Oct 31 to Nov 1, belongs to another week).

BASELINE B2, PAYROLL.

| Employee | Total | Regular | Overtime |
|---|---|---|---|
| Émilie Tremblay | 42.5 | 40 | 2.5 |
| Jean-François Côté | 0 | 0 | 0 |
| Priya Nair | 8 | 8 | 0 |
| Lucas Martin | 5 | 5 | 0 |

PAGE OBJECT: tests/pages/SchedulePage.ts holds all locators and actions (to be written with the tests). Use only getByRole, getByLabel and getByText.
- goto(restaurantId): opens the URL above.
- heading: getByRole('heading', { level: 1 }).
- scheduleTable: getByRole('table', { name: 'Schedule', exact: true }).
- scheduleRows(employee?, hours?): scheduleTable.getByRole('row').filter({ has: page.getByRole('cell') }), narrowed when given by one `has` filter per value, each getByRole('cell', { name, exact: true }).
- deleteShift(employee, hours): scheduleRows(employee, hours).getByRole('button', { name: 'Delete', exact: true }).click(). Use only where exactly one row matches.
- form: getByRole('form', { name: 'Add shift' }); inside it getByLabel('Employee'), getByLabel('Start'), getByLabel('End'), getByRole('button', { name: 'Add shift' }). Start and End are datetime-local inputs, filled as `YYYY-MM-DDTHH:mm`.
- addShift(employeeName, start, end): select the employee by label, fill both inputs, click the button.
- alert: getByRole('alert').
- payrollTable: getByRole('table', { name: 'Payroll', exact: true }). payrollRow(name): its rows filtered by has getByRole('cell', { name, exact: true }).

## Test Scenarios

### 1. View the week

**Seed:** `tests/e2e/seed.spec.ts`

#### 1.1. Manager views the week's shifts and payroll @ui @smoke

**File:** `tests/e2e/schedule-view.spec.ts`

**Steps:**
  1. Preconditions: fresh seeded restaurant, no extra data. Open the page as described in the common setup.
    - expect: Level 1 heading has text exactly `Café Saint-Henri`
  2. Read the Schedule table.
    - expect: 7 data rows
    - expect: 5 rows for `Émilie Tremblay` with hours `8.50`
    - expect: 1 row for `Priya Nair` with hours `8.00`
    - expect: 1 row for `Lucas Martin` with hours `5.00`
    - expect: 0 rows for `Jean-François Côté`
  3. Read the Payroll table.
    - expect: 4 data rows
    - expect: Each employee row equals baseline B2

### 2. Add a shift

**Seed:** `tests/e2e/seed.spec.ts`

#### 2.1. Manager adds a shift and the schedule and payroll update @ui @smoke

**File:** `tests/e2e/schedule-add-shift.spec.ts`

**Steps:**
  1. Preconditions: fresh seeded restaurant. Open the page.
    - expect: 7 data rows
    - expect: Jean-François Côté's payroll row is `0`, `0`, `0`
  2. In the Add shift form select Employee `Jean-François Côté`, set Start `2026-12-03T09:00`, End `2026-12-03T17:00`, and click `Add shift`.
    - expect: 8 data rows
    - expect: Exactly 1 row for `Jean-François Côté` with hours `8.00`, and it has exactly 1 cell `Cook` (the role defaults to the employee's role)
    - expect: No alert (count 0)
  3. Read the Payroll table without reloading.
    - expect: Jean-François Côté: `8`, `8`, `0`
    - expect: Émilie `42.5`, `40`, `2.5`; Priya `8`, `8`, `0`; Lucas `5`, `5`, `0` (unchanged)
  4. Reload the page.
    - expect: 8 data rows, including exactly 1 for `Jean-François Côté` with hours `8.00`
    - expect: Jean-François Côté's payroll row is still `8`, `8`, `0`

### 3. Delete a shift

**Seed:** `tests/e2e/seed.spec.ts`

#### 3.1. Manager deletes a shift and the schedule and payroll update @ui @smoke

**File:** `tests/e2e/schedule-delete-shift.spec.ts`

**Steps:**
  1. Preconditions: fresh seeded restaurant. Look up the id of Lucas Martin's shift with `restaurant.shiftId('emp-lucas', '2026-12-05T22:00:00-05:00')`. Open the page.
    - expect: 7 data rows
    - expect: Exactly 1 row for `Lucas Martin` with hours `5.00`
    - expect: Lucas Martin's payroll row is `5`, `5`, `0`
  2. Click `Delete` in the row for `Lucas Martin` with hours `5.00`. The current UI shows no confirmation dialog (observed behaviour, not a documented rule).
    - expect: 6 data rows
    - expect: 0 rows for `Lucas Martin`
    - expect: 5 rows for `Émilie Tremblay` with `8.50` and 1 row for `Priya Nair` with `8.00`
  3. Read the Payroll table without reloading.
    - expect: Lucas Martin: `0`, `0`, `0`
    - expect: Émilie `42.5`, `40`, `2.5`; Jean-François `0`, `0`, `0`; Priya `8`, `8`, `0` (unchanged)
  4. Reload the page, then read the shifts with `restaurant.shifts()`.
    - expect: 6 data rows and 0 rows for `Lucas Martin`
    - expect: Lucas Martin's payroll row is still `0`, `0`, `0`
    - expect: The API list does not contain the id looked up in step 1

### 4. Overlap error

**Seed:** `tests/e2e/seed.spec.ts`

#### 4.1. Overlapping shift shows an error, saves nothing, and can be corrected @ui @regression

**File:** `tests/e2e/schedule-overlap.spec.ts`

**Steps:**
  1. Preconditions: fresh seeded restaurant (Priya has a shift Tue Dec 1 08:00 to 16:00). Record `restaurant.shifts()`. Open the page.
    - expect: 7 data rows
    - expect: Priya Nair's payroll row is `8`, `8`, `0`
  2. Select `Priya Nair`, Start `2026-12-01T12:00`, End `2026-12-01T18:00`, and click `Add shift`.
    - expect: Exactly 1 element with role `alert`
    - expect: The alert has text exactly `This shift overlaps an existing shift.` (the conflicting shift id is an API-only requirement, Decision 3)
  3. After the alert has appeared, check that nothing was saved, then reload the page and check again.
    - expect: Before and after reload: 7 data rows, exactly 1 row for `Priya Nair` with `8.00`, and 0 rows for `Priya Nair` with `6.00`
    - expect: Every payroll row equals baseline B2
    - expect: `restaurant.shifts()` equals the list recorded in step 1
  4. On the reloaded page submit the same overlapping shift again and wait for the alert. Then change Start to `2026-12-02T12:00` and End to `2026-12-02T18:00` (employee still Priya Nair) and click `Add shift`.
    - expect: 8 data rows
    - expect: Exactly 1 row for `Priya Nair` with `6.00` and exactly 1 with `8.00`
    - expect: Priya Nair's payroll row is `14`, `14`, `0`
    - expect: The alert is gone (count 0). This is observed UI behaviour, not a documented rule

### 5. Restaurant time zone

**Seed:** `tests/e2e/seed.spec.ts`

#### 5.1. Shift added from another time zone is saved in Montreal time (BUG-2) @ui @regression

**File:** `tests/e2e/schedule-timezone.spec.ts`

**Steps:**
  1. Preconditions: fresh seeded restaurant. Override the browser zone for this file only with `test.use({ timezoneId: 'Europe/Paris' })`. Mark the test with `test.fail()` and a comment/annotation naming BUG-2: times are saved in the browser's time zone, not Montreal. Open the page.
    - expect: 7 data rows
    - expect: Jean-François Côté's payroll row is `0`, `0`, `0`
  2. Select `Jean-François Côté`, Start `2026-12-03T09:00`, End `2026-12-03T17:00`, and click `Add shift`.
    - expect: 8 data rows, including exactly 1 for `Jean-François Côté` with hours `8.00`
    - expect: Jean-François Côté's payroll row is `8`, `8`, `0`
  3. As the last assertion, read the saved shift with `restaurant.shifts()`.
    - expect: Exactly one `emp-jf` shift starts on or after 2026-11-30, and its start and end are the instants of `2026-12-03T09:00:00-05:00` and `2026-12-03T17:00:00-05:00` (compare with `Date.parse`, because the UI chooses the offset it sends)
    - expect: FAILS today because of BUG-2. Steps 1 and 2 pass today, so this is the only assertion expected to fail. `test.fail()` also accepts a failure anywhere else in the test, so check the failure reason in the report on the first run. When BUG-2 is fixed the test is reported as unexpectedly passing; then remove `test.fail()`
