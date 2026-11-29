// spec: specs/schedule.md
// seed: tests/e2e/seed.spec.ts

import { test, expect } from '../fixtures';
import { SchedulePage } from '../pages/SchedulePage';

test.describe('View the week', () => {
  test("Manager views the week's shifts and payroll @ui @smoke", async ({ page, restaurant }) => {
    const schedulePage = new SchedulePage(page);

    // 1. Preconditions: fresh seeded restaurant, no extra data. Open the page as described in the common setup.
    await schedulePage.goto(restaurant.id);
    await expect(schedulePage.heading).toHaveText('Café Saint-Henri');

    // 2. Read the Schedule table.
    await expect(schedulePage.scheduleRows()).toHaveCount(7);
    await expect(schedulePage.scheduleRows('Émilie Tremblay', '8.50')).toHaveCount(5);
    await expect(schedulePage.scheduleRows('Priya Nair', '8.00')).toHaveCount(1);
    await expect(schedulePage.scheduleRows('Lucas Martin', '5.00')).toHaveCount(1);
    await expect(schedulePage.scheduleRows('Jean-François Côté')).toHaveCount(0);

    // 3. Read the Payroll table.
    await expect(schedulePage.payrollRows()).toHaveCount(4);
    for (const [name, total, regular, overtime] of [
      ['Émilie Tremblay', '42.5', '40', '2.5'],
      ['Jean-François Côté', '0', '0', '0'],
      ['Priya Nair', '8', '8', '0'],
      ['Lucas Martin', '5', '5', '0'],
    ]) {
      await expect(schedulePage.payrollCells(name)).toHaveText([name, total, regular, overtime]);
    }
  });
});
