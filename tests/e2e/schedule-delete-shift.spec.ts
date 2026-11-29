// spec: specs/schedule.md
// seed: tests/e2e/seed.spec.ts

import { test, expect } from '../fixtures';
import { SchedulePage } from '../pages/SchedulePage';

test.describe('Delete a shift', () => {
  test('Manager deletes a shift and the schedule and payroll update @ui @smoke', async ({ page, restaurant }) => {
    const schedulePage = new SchedulePage(page);
    const lucasRows = schedulePage.scheduleRows('Lucas Martin');
    const lucasPayrollCells = schedulePage.payrollCells('Lucas Martin');

    // 1. Preconditions: fresh seeded restaurant. Look up the id of Lucas Martin's shift with `restaurant.shiftId('emp-lucas', '2026-12-05T22:00:00-05:00')`. Open the page.
    const lucasShiftId = await restaurant.shiftId('emp-lucas', '2026-12-05T22:00:00-05:00');
    await schedulePage.goto(restaurant.id);
    await expect(schedulePage.heading).toHaveText('Café Saint-Henri');
    await expect(schedulePage.scheduleRows()).toHaveCount(7);
    await expect(schedulePage.scheduleRows('Lucas Martin', '5.00')).toHaveCount(1);
    await expect(lucasPayrollCells).toHaveText(['Lucas Martin', '5', '5', '0']);

    // 2. Click `Delete` in the row for `Lucas Martin` with hours `5.00`. The current UI shows no confirmation dialog (observed behaviour, not a documented rule).
    await schedulePage.deleteShift('Lucas Martin', '5.00');
    await expect(schedulePage.scheduleRows()).toHaveCount(6);
    await expect(lucasRows).toHaveCount(0);
    await expect(schedulePage.scheduleRows('Émilie Tremblay', '8.50')).toHaveCount(5);
    await expect(schedulePage.scheduleRows('Priya Nair', '8.00')).toHaveCount(1);

    // 3. Read the Payroll table without reloading.
    for (const [name, total, regular, overtime] of [
      ['Lucas Martin', '0', '0', '0'],
      ['Émilie Tremblay', '42.5', '40', '2.5'],
      ['Jean-François Côté', '0', '0', '0'],
      ['Priya Nair', '8', '8', '0'],
    ]) {
      await expect(schedulePage.payrollCells(name)).toHaveText([name, total, regular, overtime]);
    }

    // 4. Reload the page, then read the shifts with `restaurant.shifts()`.
    await page.reload();
    await expect(schedulePage.scheduleRows()).toHaveCount(6);
    await expect(lucasRows).toHaveCount(0);
    await expect(lucasPayrollCells).toHaveText(['Lucas Martin', '0', '0', '0']);
    const shiftIds = (await restaurant.shifts()).map((shift) => shift.id);
    expect(shiftIds).not.toContain(lucasShiftId);
  });
});
