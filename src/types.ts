export type Role = 'server' | 'cook' | 'manager' | 'dishwasher';

export interface Employee {
  id: string;
  name: string;
  role: Role;
}

export interface Shift {
  id: string;
  employeeId: string;
  role: Role;
  /** ISO 8601 with offset, e.g. 2026-11-30T09:00:00-05:00 */
  start: string;
  end: string;
}

export interface Restaurant {
  id: string;
  name: string;
  timezone: string;
  employees: Employee[];
  shifts: Shift[];
}

export interface PayrollLine {
  employeeId: string;
  name: string;
  totalHours: number;
  regularHours: number;
  overtimeHours: number;
}
