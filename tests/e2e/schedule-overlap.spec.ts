// spec: specs/schedule.md
// seed: tests/e2e/seed.spec.ts

import { test, expect } from '../fixtures';
import { SchedulePage } from '../pages/SchedulePage';

test.describe('Overlap error', () => {
  test('Overlapping shift shows an error, saves nothing, and can be corrected @ui @regression', async ({
    page,
    restaurant,
  }) => {
    const schedulePage = new SchedulePage(page);
    const priyaPayrollCells = schedulePage.payrollCells('Priya Nair');

    // 1. Preconditions: fresh seeded restaurant (Priya has a shift Tue Dec 1 08:00 to 16:00). Record `restaurant.shifts()`. Open the page.
    const shiftsBefore = await restaurant.shifts();
    await schedulePage.goto(restaurant.id);
    await expect(schedulePage.heading).toHaveText('Café Saint-Henri');
    await expect(schedulePage.scheduleRows()).toHaveCount(7);
    await expect(priyaPayrollCells).toHaveText(['Priya Nair', '8', '8', '0']);

    const expectNothingSaved = async () => {
      await expect(schedulePage.scheduleRows()).toHaveCount(7);
      await expect(schedulePage.scheduleRows('Priya Nair', '8.00')).toHaveCount(1);
      await expect(schedulePage.scheduleRows('Priya Nair', '6.00')).toHaveCount(0);
      for (const [name, total, regular, overtime] of [
        ['Émilie Tremblay', '42.5', '40', '2.5'],
        ['Jean-François Côté', '0', '0', '0'],
        ['Priya Nair', '8', '8', '0'],
        ['Lucas Martin', '5', '5', '0'],
      ]) {
        await expect(schedulePage.payrollCells(name)).toHaveText([name, total, regular, overtime]);
      }
      expect(await restaurant.shifts()).toEqual(shiftsBefore);
    };

    // 2. Select `Priya Nair`, Start `2026-12-01T12:00`, End `2026-12-01T18:00`, and click `Add shift`.
    await schedulePage.addShift('Priya Nair', '2026-12-01T12:00', '2026-12-01T18:00');
    await expect(schedulePage.alert).toHaveCount(1);
    await expect(schedulePage.alert).toHaveText('This shift overlaps an existing shift.');

    // 3. After the alert has appeared, check that nothing was saved, then reload the page and check again.
    await expectNothingSaved();
    await page.reload();
    await expectNothingSaved();

    // 4. On the reloaded page submit the same overlapping shift again and wait for the alert. Then change Start to `2026-12-02T12:00` and End to `2026-12-02T18:00` (employee still Priya Nair) and click `Add shift`.
    await schedulePage.addShift('Priya Nair', '2026-12-01T12:00', '2026-12-01T18:00');
    await expect(schedulePage.alert).toHaveText('This shift overlaps an existing shift.');
    await schedulePage.startInput.fill('2026-12-02T12:00');
    await schedulePage.endInput.fill('2026-12-02T18:00');
    await schedulePage.addShiftButton.click();
    await expect(schedulePage.scheduleRows()).toHaveCount(8);
    await expect(schedulePage.scheduleRows('Priya Nair', '6.00')).toHaveCount(1);
    await expect(schedulePage.scheduleRows('Priya Nair', '8.00')).toHaveCount(1);
    await expect(priyaPayrollCells).toHaveText(['Priya Nair', '14', '14', '0']);
    await expect(schedulePage.alert).toHaveCount(0);
  });
});
