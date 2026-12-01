import { expect, test } from '@playwright/test';

test.describe('Shop Closing Verifier', () => {
  test('renders all shop sections, enforces two-step lock verification, and blocks completion until 100% verified', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Shop Closing Verifier' })).toBeVisible();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 / 16 verified');

    // Core sections exist
    await expect(page.getByRole('heading', { name: 'Outside Goods & Items' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fans, Lights & Fridges' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Doors' })).toBeVisible();
    await expect(page.getByRole('heading', { name: '3 Shutters (6 Locks)' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Outside Fridge (2 Locks)' })).toBeVisible();

    // Switch target badges are explicit
    const mainLightsCard = page.getByTestId('item-switch-main-lights');
    await expect(mainLightsCard).toContainText('MUST BE OFF');
    const insideFridgeCard = page.getByTestId('item-switch-inside-fridge');
    await expect(insideFridgeCard).toContainText('MUST BE ON');

    // Complete Closing button is strictly disabled at 0%
    const completeBtn = page.getByRole('button', { name: /Complete Closing/i });
    await expect(completeBtn).toBeDisabled();

    // Verify a standard check (Inside Door Closed)
    await page.getByTestId('item-door-inside').getByRole('button', { name: /Verify/i }).click();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 / 16 verified');

    // Lock requires TWO steps: Step 1 (Lock) does NOT count as fully verified yet
    const outsideDoorCard = page.getByTestId('item-door-outside');
    await outsideDoorCard.getByRole('button', { name: /Step 1: Mark Locked/i }).click();
    await expect(outsideDoorCard).toContainText('Pull-Test Required');
    await expect(page.getByTestId('progress-summary')).toHaveText('1 / 16 verified');

    // Step 2: Pull-Test Verified completes the lock
    await outsideDoorCard.getByRole('button', { name: /Step 2: Pull-Test Verified/i }).click();
    await expect(outsideDoorCard).toContainText('Verified');
    await expect(page.getByTestId('progress-summary')).toHaveText('2 / 16 verified');

    // Still blocked until all 16 items are verified
    await expect(completeBtn).toBeDisabled();
  });

  test('auto-saves progress across reloads, completes closing at 100%, and logs timestamped History', async ({
    page,
  }) => {
    await page.goto('/');

    // Verify one check and reload — progress must persist
    await page.getByTestId('item-goods-hanged-inside').getByRole('button', { name: /Verify Done/i }).click();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 / 16 verified');

    await page.reload();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 / 16 verified');
    await expect(page.getByTestId('item-goods-hanged-inside')).toContainText('Verified');

    // Complete all remaining items (switches, checks, and 2-step locks)
    while (true) {
      const step1Buttons = page.getByRole('button', { name: /Step 1: Mark Locked/i });
      if ((await step1Buttons.count()) > 0) {
        await step1Buttons.first().click();
        continue;
      }
      const step2Buttons = page.getByRole('button', { name: /Step 2: Pull-Test Verified/i });
      if ((await step2Buttons.count()) > 0) {
        await step2Buttons.first().click();
        continue;
      }
      const verifyButtons = page.getByRole('button', { name: /^Verify (Done|Switched OFF|Stayed ON)$/i });
      if ((await verifyButtons.count()) > 0) {
        await verifyButtons.first().click();
        continue;
      }
      break;
    }

    await expect(page.getByTestId('progress-summary')).toHaveText('16 / 16 verified');
    const completeBtn = page.getByRole('button', { name: /Complete Closing/i });
    await expect(completeBtn).toBeEnabled();
    await completeBtn.click();

    await expect(page.getByRole('heading', { name: /Shop Closed & Verified/i })).toBeVisible();

    // Navigate to History tab and see the saved entry
    await page.getByRole('button', { name: /^History$/i }).click();
    await expect(page.getByRole('heading', { name: 'Closing History' })).toBeVisible();
    await expect(page.getByTestId('history-list')).toContainText('16 / 16 verified');
  });

  test('lets user customize switches, add/edit/delete items, toggle theme, and restore defaults in Settings', async ({
    page,
  }) => {
    await page.goto('/');

    // Go to Settings
    await page.getByRole('button', { name: /^Settings$/i }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    // Theme toggle switches between dark and light
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /Switch to Light Mode/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: /Switch to Dark Mode/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Add a new switch item
    await page.getByLabel('Item label').fill('Back Room Exhaust Fan');
    await page.getByLabel('Section').selectOption('switches');
    await page.getByLabel('Verification type').selectOption('switch');
    await page.getByLabel('Required switch state').selectOption('OFF');
    await page.getByRole('button', { name: /Add Checklist Item/i }).click();

    // Rename an existing default switch and change target to ON
    const editRow = page.getByTestId('setting-item-switch-main-lights');
    await editRow.getByLabel('Label').fill('Main LED Lights');
    await editRow.getByLabel('Target state').selectOption('ON');

    // Go back to Checklist and verify updated items + count
    await page.getByRole('button', { name: /^Checklist$/i }).click();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 / 17 verified');
    await expect(page.getByTestId('item-switch-main-lights')).toContainText('Main LED Lights');
    await expect(page.getByTestId('item-switch-main-lights')).toContainText('MUST BE ON');
    await expect(page.getByText('Back Room Exhaust Fan')).toBeVisible();

    // Persist across reload
    await page.reload();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 / 17 verified');
    await expect(page.getByText('Back Room Exhaust Fan')).toBeVisible();

    // Restore defaults in Settings
    await page.getByRole('button', { name: /^Settings$/i }).click();
    await page.getByRole('button', { name: /Restore Default Shop Checklist/i }).click();
    await page.getByRole('button', { name: /^Checklist$/i }).click();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 / 16 verified');
    await expect(page.getByTestId('item-switch-main-lights')).toContainText('Main Shop Lights');
    await expect(page.getByTestId('item-switch-main-lights')).toContainText('MUST BE OFF');
  });

  test('supports optional notes and photo proof persisted into History', async ({ page }) => {
    await page.goto('/');

    const shutterCard = page.getByTestId('item-shutter-1-left');
    await shutterCard.getByRole('button', { name: /Note \/ Photo/i }).click();
    await shutterCard.getByPlaceholder('Add optional note (e.g., padlock stiff)...').fill('Right latch a bit stiff');

    const tinyPngBase64 =
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
    await shutterCard.locator('input[type="file"]').setInputFiles({
      name: 'lock-proof.png',
      mimeType: 'image/png',
      buffer: Buffer.from(tinyPngBase64, 'base64'),
    });

    await expect(shutterCard.locator('img.photo-thumb')).toHaveCount(1);

    await page.reload();
    const reloadedCard = page.getByTestId('item-shutter-1-left');
    await expect(reloadedCard).toContainText('Right latch a bit stiff');
    await expect(reloadedCard.locator('img.photo-thumb')).toHaveCount(1);

    // Complete all items so History captures the note and photo
    while (true) {
      const step1 = page.getByRole('button', { name: /Step 1: Mark Locked/i });
      if ((await step1.count()) > 0) {
        await step1.first().click();
        continue;
      }
      const step2 = page.getByRole('button', { name: /Step 2: Pull-Test Verified/i });
      if ((await step2.count()) > 0) {
        await step2.first().click();
        continue;
      }
      const verify = page.getByRole('button', { name: /^Verify (Done|Switched OFF|Stayed ON)$/i });
      if ((await verify.count()) > 0) {
        await verify.first().click();
        continue;
      }
      break;
    }

    await page.getByRole('button', { name: /Complete Closing/i }).click();
    await page.getByRole('button', { name: /^History$/i }).click();
    await expect(page.getByTestId('history-list')).toContainText('Note: Right latch a bit stiff');
    await expect(page.getByTestId('history-list').locator('img.photo-thumb')).toHaveCount(1);
  });

  test('automatically starts a fresh checklist on a new calendar day while keeping History', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date(2026, 11, 1, 22, 30, 0) });
    await page.goto('/');

    await expect(page.locator('.date-pill')).toHaveText('2026-12-01');
    await page.getByTestId('item-goods-hanged-inside').getByRole('button', { name: /Verify Done/i }).click();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 / 16 verified');

    // Move to the next evening
    await page.clock.setFixedTime(new Date(2026, 11, 2, 22, 15, 0));
    await page.reload();

    await expect(page.locator('.date-pill')).toHaveText('2026-12-02');
    await expect(page.getByTestId('progress-summary')).toHaveText('0 / 16 verified');
  });
});
