import { test, expect } from '../fixtures';

test('seed', async ({ page, restaurant }) => {
  // Fresh restaurant for this test only, page in English, week of Nov 30, 2026
  await page.goto(`/?r=${restaurant.id}&lang=en&weekStart=2026-11-30`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Café Saint-Henri');
});