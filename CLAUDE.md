## Project

Restaurant scheduling and payroll app. Managers create and delete shifts for employees
and the app calculated the hours worked and overtime.
API spec is in api/openapi.yaml

## instructions
write the api tests from two sources only
    business rule that i provide
    openapi.yaml
you will not read the src code to decide the tests
you will not imagine the business rules on your own
all tests should be reviewed before merging.

## Business Rules
All dates and times use the restaurant's time zone: America/Montreal.

1. A week runs from Monday 00:00 to the next Monday 00:00, Montreal time.
2. A shift belongs to the week it starts in, even if it ends in the next week.
3. Hours worked = real elapsed time between start and end. Across a daylight-saving
   change, count the real hours (e.g. 22:00 Oct 31 to 06:00 Nov 1, 2026 = 9 hours, not 8).
4. Overtime = hours above 40 in one week. Exactly 40 hours = no overtime.
5. The same employee cannot have overlapping shifts: the API rejects it with 409 and saves nothing.
   Back-to-back shifts (one ends exactly when the next starts) are allowed.
   Different employees may work at the same time.
6. A shift can be at most 16 hours. Exactly 16 is allowed; longer is rejected with 422.

## how to write tests
all api tests should go under tests/api

1. all tests must run in parallel hence the data for each test should be created along with test, the data creation should be handled in tests/fixtures.ts
2. depending on the nature of the test, the api tests should be tagged smoke, sanity and feature specific
3. cover the http error codes and schema validation in the tests
4. the api tests should cover both the positive and negative scenarios

## Never
- Never change an expected value to make a failing test pass. If the app's result
  disagrees with a business rule, the app may have a bug: stop and report it.
- Never use fixed waits (`waitForTimeout`, `sleep`) or retries to hide flakiness.
  Find the cause instead.
- Never write weak assertions like `status < 500`, `toBeTruthy()` or "field exists".
  Assert the exact status code and the exact expected values.
  - Visible UI text is a requirement. The add button reads exactly "Add shift", the delete button
  "Delete", the tables "Schedule" and "Payroll". If the page shows different text, report it
  as a possible bug. Never update a locator to match new visible text.
- When healing, you may change how an element is found (role, label, scope, structure)
  as long as the visible text and expected values stay the same.


  ## Decisions (answers to open questions)
1. weekStart must be a Monday. Any other date -> 400.
2. start/end are returned exactly as sent (same offset, same precision).
3. (API only) Assert status codes. Only check message text for 409: it must contain the conflicting shift id.
   Don't assert other error messages word for word.
4. "Z" (UTC) counts as a valid offset.
5. Yes: all hours of a shift count in the week it starts. No splitting at midnight.
6. Yes: spring-forward uses real elapsed time (22:00 -> 06:00 = 7 h).
7. Any employee may work any known role.
8. No minimum length beyond end > start. Seconds are allowed.
9. Unknown extra fields in the body are ignored.
10. Use shift lengths in whole quarter hours to avoid rounding cases.
    total = regular + overtime must hold within 0.01.
11. Get seed shift ids from GET /shifts. Don't hardcode ids other than sh-p1.
12. Restaurants are fully isolated: overlaps and payroll only consider the same restaurant.
13. x-app-version must be on every response that has a body. Not required on 204.
14. Any shift can be deleted. Deleting an unknown id -> 404.


## UI tests
- UI tests go in `tests/e2e/`. Start every test the same way as `tests/e2e/seed.spec.ts`
  (fresh restaurant from the fixture, page opened with `?r=<id>&lang=en&weekStart=2026-11-30`).
- Locators: use getByRole, getByLabel or getByText with the visible English text.
  Never CSS selectors, XPath or nth-child.
- Put locators and actions for the schedule page in one page object: `tests/pages/SchedulePage.ts`.
- Assert exact values (e.g. a payroll cell shows exactly `12`), not "contains".
- Tag each test `@smoke` or `@regression`, plus `@ui`.
- Write UI tests for what a manager sees and does. Business-rule edge cases are already
  covered by the API tests, so don't repeat every one in the UI.