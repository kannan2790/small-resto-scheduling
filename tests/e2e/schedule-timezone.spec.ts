// spec: specs/schedule.md
// seed: tests/e2e/seed.spec.ts

import { test, expect, asInstants } from '../fixtures';
import { SchedulePage } from '../pages/SchedulePage';

// A manager whose browser is not in the restaurant's time zone (America/Montreal).
test.use({ timezoneId: 'Europe/Paris' });

test.describe('Restaurant time zone', () => {
  test('Shift added from another time zone is saved in Montreal time (BUG-2) @ui @regression', async ({
    page,
    restaurant,
  }) => {
    // BUG-2: times are saved in the browser's time zone, not Montreal.
    // When BUG-2 is fixed this test is reported as unexpectedly passing; then remove test.fail().
    test.fail(true, "BUG-2: times are saved in the browser's time zone, not Montreal");

    const schedulePage = new SchedulePage(page);
    const jfPayrollCells = schedulePage.payrollCells('Jean-François Côté');

    // 1. Preconditions: fresh seeded restaurant. Override the browser zone for this file only with `test.use({ timezoneId: 'Europe/Paris' })`. Mark the test with `test.fail()` and a comment/annotation naming BUG-2: times are saved in the browser's time zone, not Montreal. Open the page.
    await schedulePage.goto(restaurant.id);
    await expect(schedulePage.heading).toHaveText('Café Saint-Henri');
    await expect(schedulePage.scheduleRows()).toHaveCount(7);
    await expect(jfPayrollCells).toHaveText(['Jean-François Côté', '0', '0', '0']);

    // 2. Select `Jean-François Côté`, Start `2026-12-03T09:00`, End `2026-12-03T17:00`, and click `Add shift`.
    await schedulePage.addShift('Jean-François Côté', '2026-12-03T09:00', '2026-12-03T17:00');
    await expect(schedulePage.scheduleRows()).toHaveCount(8);
    await expect(schedulePage.scheduleRows('Jean-François Côté', '8.00')).toHaveCount(1);
    await expect(jfPayrollCells).toHaveText(['Jean-François Côté', '8', '8', '0']);

    // 3. As the last assertion, read the saved shift with `restaurant.shifts()`.
    const weekFrom = Date.parse('2026-11-30T00:00:00-05:00');
    const addedShifts = (await restaurant.shifts()).filter(
      (shift) => shift.employeeId === 'emp-jf' && Date.parse(shift.start) >= weekFrom,
    );
    expect(asInstants(addedShifts)).toEqual([
      {
        employeeId: 'emp-jf',
        start: Date.parse('2026-12-03T09:00:00-05:00'),
        end: Date.parse('2026-12-03T17:00:00-05:00'),
      },
    ]);
  });
});
