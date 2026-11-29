// spec: specs/schedule.md
// seed: tests/e2e/seed.spec.ts

import { test, expect } from '../fixtures';
import { SchedulePage } from '../pages/SchedulePage';

test.describe('Add a shift', () => {
  test('Manager adds a shift and the schedule and payroll update @ui @smoke', async ({ page, restaurant }) => {
    const schedulePage = new SchedulePage(page);
    const jfRows = schedulePage.scheduleRows('Jean-François Côté', '8.00');
    const jfPayrollCells = schedulePage.payrollCells('Jean-François Côté');

    // 1. Preconditions: fresh seeded restaurant. Open the page.
    await schedulePage.goto(restaurant.id);
    await expect(schedulePage.heading).toHaveText('Café Saint-Henri');
    await expect(schedulePage.scheduleRows()).toHaveCount(7);
    await expect(jfPayrollCells).toHaveText(['Jean-François Côté', '0', '0', '0']);

    // 2. In the Add shift form select Employee `Jean-François Côté`, set Start `2026-12-03T09:00`, End `2026-12-03T17:00`, and click `Add shift`.
    await schedulePage.addShift('Jean-François Côté', '2026-12-03T09:00', '2026-12-03T17:00');
    await expect(schedulePage.scheduleRows()).toHaveCount(8);
    await expect(jfRows).toHaveCount(1);
    await expect(schedulePage.roleCells('Jean-François Côté', '8.00', 'Cook')).toHaveCount(1);
    await expect(schedulePage.alert).toHaveCount(0);

    // 3. Read the Payroll table without reloading.
    for (const [name, total, regular, overtime] of [
      ['Jean-François Côté', '8', '8', '0'],
      ['Émilie Tremblay', '42.5', '40', '2.5'],
      ['Priya Nair', '8', '8', '0'],
      ['Lucas Martin', '5', '5', '0'],
    ]) {
      await expect(schedulePage.payrollCells(name)).toHaveText([name, total, regular, overtime]);
    }

    // 4. Reload the page.
    await page.reload();
    await expect(schedulePage.scheduleRows()).toHaveCount(8);
    await expect(jfRows).toHaveCount(1);
    await expect(jfPayrollCells).toHaveText(['Jean-François Côté', '8', '8', '0']);
  });
});
