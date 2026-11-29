/**
 * Page object for the schedule page, as a manager sees it.
 * Locators and actions come from specs/schedule.md.
 */
import type { Locator, Page } from '@playwright/test';

export class SchedulePage {
  readonly heading: Locator;
  readonly scheduleTable: Locator;
  readonly payrollTable: Locator;
  readonly employeeSelect: Locator;
  readonly startInput: Locator;
  readonly endInput: Locator;
  readonly addShiftButton: Locator;
  readonly alert: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { level: 1 });
    this.scheduleTable = page.getByRole('table', { name: 'Schedule', exact: true });
    this.payrollTable = page.getByRole('table', { name: 'Payroll', exact: true });
    // The form has no accessible name, so it has no `form` role: find the controls on the page.
    // By role: the wrapping label's text also contains the option names, so an exact getByLabel misses it.
    this.employeeSelect = page.getByRole('combobox', { name: 'Employee', exact: true });
    this.startInput = page.getByLabel('Start', { exact: true });
    this.endInput = page.getByLabel('End', { exact: true });
    this.addShiftButton = page.getByRole('button', { name: 'Add shift', exact: true });
    this.alert = page.getByRole('alert');
  }

  /** Opens the week of Nov 30, 2026 in English, as tests/e2e/seed.spec.ts does. */
  async goto(restaurantId: string) {
    await this.page.goto(`/?r=${restaurantId}&lang=en&weekStart=2026-11-30`);
  }

  /** Data rows of the schedule (header row excluded), optionally narrowed by exact cell text. */
  scheduleRows(employee?: string, hours?: string): Locator {
    let rows = this.dataRows(this.scheduleTable);
    for (const value of [employee, hours]) {
      if (value !== undefined) rows = rows.filter({ has: this.cell(value) });
    }
    return rows;
  }

  /** Data rows of the payroll table (header row excluded). */
  payrollRows(): Locator {
    return this.dataRows(this.payrollTable);
  }

  payrollRow(name: string): Locator {
    return this.payrollRows().filter({ has: this.cell(name) });
  }

  /** The cells of one employee's payroll row: name, total, regular, overtime. */
  payrollCells(name: string): Locator {
    return this.payrollRow(name).getByRole('cell');
  }

  /** The cells with exactly this role text in the matching schedule rows. */
  roleCells(employee: string, hours: string, role: string): Locator {
    return this.scheduleRows(employee, hours).getByRole('cell', { name: role, exact: true });
  }

  /** `start` and `end` are datetime-local values: YYYY-MM-DDTHH:mm. */
  async addShift(employeeName: string, start: string, end: string) {
    await this.employeeSelect.selectOption({ label: employeeName });
    await this.startInput.fill(start);
    await this.endInput.fill(end);
    await this.addShiftButton.click();
  }

  /** Use only where exactly one row matches. */
  async deleteShift(employee: string, hours: string) {
    await this.scheduleRows(employee, hours).getByRole('button', { name: 'Delete', exact: true }).click();
  }

  private cell(name: string): Locator {
    return this.page.getByRole('cell', { name, exact: true });
  }

  private dataRows(table: Locator): Locator {
    return table.getByRole('row').filter({ has: this.page.getByRole('cell') });
  }
}
