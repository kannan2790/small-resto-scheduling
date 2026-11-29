# small-resto-scheduling

I built this to show how I'd set up QA for a product like a restaurant scheduling app, starting from nothing.

The app itself is simple. A manager can add and delete shifts, and the app adds up each person's weekly hours and overtime. It works in French and English. I kept it small on purpose, but I made sure it has the kind of logic that breaks in real life: time zones, daylight saving, shifts that run past midnight, overtime at 40 hours. The app is really just something to test. The testing setup is what I care about here.

You can try it here (the data lives in memory, so it resets now and then):
https://small-resto-scheduling-149716963742.northamerica-northeast1.run.app/?lang=en

## How I built it

I used AI a lot for app generation + GCP learning + playwright test generation (ui + api) + partly for this readme

My part was writing the rules. `CLAUDE.md` has the business rules, how I want tests written, and a list of things the AI is never allowed to do. `api/openapi.yaml` describes the API. From there, Claude Code wrote the API tests and Playwright's agents wrote the UI tests.

The interesting bit was what happened before any code got written. I asked the AI for a test plan first, and it came back with 14 questions about things my rules didn't cover. What happens if someone asks for a week starting on a Tuesday? Does "Z" count as a time zone? Do overnight shifts get split at midnight? I answered them all and added the answers to `CLAUDE.md`. That's normal refinement work, it just happened faster.

After that I reviewed what it wrote, and when tests failed I decided what each failure was: a bug in the app, a mistake in the test, or a gap in my rules.

## What's in here

- Around 100 API tests and 5 UI flows, written with Playwright and TypeScript.
- Every test gets its own fresh restaurant, so tests never share data and the whole suite can run in parallel.
- Every API response is checked the same way: exact status code, a version header, and the body against the OpenAPI schema.
- CI runs on every push. It builds once and splits the tests across 4 machines.
- Every pull request that changes the app gets its own copy deployed to Google Cloud Run. Real users don't see it. The tests run against that copy's own URL, and the result gets posted on the PR. When the PR is closed, the copy goes away.
- GitHub logs in to Google Cloud without any stored keys (Workload Identity Federation), and only this repo is allowed to.

## Bugs it found

I didn't plant these. They came out of the tests.

1. **The week isn't checked.** You can ask for a week starting on a Tuesday, or even in month 13, and the app happily answers. With a Tuesday start, one employee's 42.5 hour week came back as 34 hours and her overtime vanished. No error, just wrong payroll.
2. **Shifts are saved in the wrong time zone.** If the manager's computer is set to another time zone, a 9:00 shift gets saved as 3:00 Montreal time.
3. **A bug that only exists once deployed.** Send the API broken JSON and, locally, you get a proper JSON error. On Google Cloud you get an HTML page instead, because the cloud runtime answers before our code even runs. No local test could have caught that. The per-PR deployment found it on its first run.

Known bugs stay in the suite, marked with `test.fail()` and a bug number. That keeps the build green and trustworthy. When someone fixes a bug, its test starts passing and Playwright flags it, so we know to remove the marker.

## Self-healing tests, with a leash

Playwright has a "healer" agent that fixes tests when the page changes. That's useful, but a test that fixes itself can also hide a real bug. So I gave it one firm rule: it can change how it finds things on the page, but never what the user sees or what the test expects.

I tried it both ways:

- I removed a hidden label from the form. The page looked exactly the same. The healer updated the locators, and the tests passed again.
- I changed the button text from "Add shift" to "Create shift". The healer refused to touch it and told me it looked like a bug, which is exactly what I wanted. Nobody had approved that change.

## Running it yourself locally

You'll need Node 20 or newer.

```bash
npm install
npx playwright install chromium webkit
npm test            # builds the app, starts it, and runs everything
npm run report      # opens the test report
```

A few other useful commands:

- `npm run build` then `npm start` runs the app at http://localhost:8080
- `npm run test:api` runs just the API tests
- `npm run test:e2e` runs just the UI tests
- `npm run test:smoke` runs the quick checks you'd run after a deploy
- `npx playwright test --ui` opens Playwright's interactive mode

The same tests can run against any deployed copy. Just set `BASE_URL` to its address.

## Run the tests against the live app
No build needed. The tests point at the deployed app on Google Cloud:

    npm install
    npx playwright install chromium
    BASE_URL=https://small-resto-scheduling-149716963742.northamerica-northeast1.run.app npx playwright test --project=api --project=e2e-chromium

## Where things are

```
api/openapi.yaml      the API description
CLAUDE.md             my rules for the AI, plus the decisions we made
specs/                UI test plans the planner wrote and I reviewed
src/                  the API
web/                  the React UI
tests/api/            API tests
tests/e2e/            UI tests
tests/fixtures.ts     gives each test its own restaurant and checks every response
tests/pages/          the page object for the schedule page
.github/workflows/    CI and the per-PR deployments
```

## What it doesn't do (yet)

I want to be upfront about where this stops being realistic.

- Data is kept in memory. That's fine for a demo, but it's why the app is limited to one running copy. A real setup needs a proper database for each environment.
- With a real database there's a trap. A per-PR copy runs the new code, but it talks to whatever database its settings point at. It has to be pointed at a test database, or PR tests end up writing to production data.
- The endpoint that creates test restaurants is turned off in production by a setting. If that setting were wrong, it would be exposed. In a real project I'd probably seed a test database directly instead.

If I kept going, I'd add a real database per environment, contract tests for things like POS and payroll integrations, a full regression run every night, and a step that promotes a tested version to production and can roll it back in seconds.
