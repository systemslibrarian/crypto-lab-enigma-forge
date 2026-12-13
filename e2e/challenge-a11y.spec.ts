import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const NEGATIVE = `def recover(oracle) -> bytes:
    oracle.info()
    oracle.decrypt_window(bytes([0, 0, 0]))
    return bytes([1, 0, 0])
`;

test('Challenge and Further reading have zero axe A/AA violations in the reachable theme', async ({ page }) => {
  test.setTimeout(300_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#challenge');
  await expect(page.locator('#student-code')).toBeVisible({ timeout: 180_000 });
  await expect(page.locator('#lecture-reading')).toBeVisible();
  let results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations).toEqual([]);

  await page.locator('#student-code').fill(NEGATIVE);
  await page.locator('#student-step').click();
  await expect(page.locator('#student-state')).toHaveAttribute('data-state', 'step', { timeout: 180_000 });
  results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations).toEqual([]);
});

