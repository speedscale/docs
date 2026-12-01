import { expect, test } from '@playwright/test';

test('shopper checks stock', async ({ page }) => {
  await page.goto('/');

  await test.step('check stock', async () => {
    await page.getByRole('button', { name: 'Check stock' }).click();
    await expect(page.getByRole('status')).toHaveText('In stock');
  });
});
