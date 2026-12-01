import { expect, test, type Page } from '@playwright/test';

async function completeAllItems(page: Page) {
  while (true) {
    const step1Buttons = page.getByRole('button', { name: /^Mark locked$/i });
    if ((await step1Buttons.count()) > 0) {
      await step1Buttons.first().click();
      continue;
    }
    const step2Buttons = page.getByRole('button', { name: /^Confirm tug-test$/i });
    if ((await step2Buttons.count()) > 0) {
      await step2Buttons.first().click();
      continue;
    }
    const verifyButtons = page.getByRole('button', {
      name: /^(Verify done|Confirm off|Confirm on)$/i,
    });
    if ((await verifyButtons.count()) > 0) {
      await verifyButtons.first().click();
      continue;
    }
    break;
  }
}

test.describe('Shop closing check', () => {
  test('renders all shop sections, enforces two-step lock checks, and blocks completion until 100% verified', async ({
    page,
  }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { name: 'Shop closing check' })).toBeVisible();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 of 16 verified');

    // Core sections exist
    await expect(page.getByRole('heading', { name: 'Outside goods' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Fans, lights, and fridges' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Doors' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Three shutters (6 locks)' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Outside fridge (2 locks)' })).toBeVisible();

    // Outside fridge power check lives inside Outside fridge section
    const outsideFridgeHeading = page.getByRole('heading', { name: 'Outside fridge (2 locks)' });
    await expect(outsideFridgeHeading.locator('..').locator('..')).toContainText(
      'Outside fridge power'
    );

    // Switch target labels use sentence case and Keep on has distinct highlight
    const mainLightsCard = page.getByTestId('item-switch-main-lights');
    await expect(mainLightsCard).toContainText('Turn off');
    const insideFridgeCard = page.getByTestId('item-switch-inside-fridge');
    await expect(insideFridgeCard).toContainText('Keep on');
    await expect(insideFridgeCard).toHaveClass(/is-must-on/);

    // Complete closing button is strictly disabled at 0%
    const completeBtn = page.getByRole('button', { name: /^Complete closing$/i });
    await expect(completeBtn).toBeDisabled();

    // Verify a standard check (Inside door)
    await page.getByTestId('item-door-inside').getByRole('button', { name: /^Verify done$/i }).click();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 of 16 verified');

    // Lock requires TWO steps: Step 1 does NOT count as fully verified yet
    const outsideDoorCard = page.getByTestId('item-door-outside');
    await outsideDoorCard.getByRole('button', { name: /^Mark locked$/i }).click();
    await expect(outsideDoorCard).toContainText('Tug-test next');
    await expect(page.getByTestId('progress-summary')).toHaveText('1 of 16 verified');

    // Step 2: Confirm tug-test completes the lock
    await outsideDoorCard.getByRole('button', { name: /^Confirm tug-test$/i }).click();
    await expect(outsideDoorCard).toContainText('Verified');
    await expect(page.getByTestId('progress-summary')).toHaveText('2 of 16 verified');

    // Still blocked until all 16 items are verified
    await expect(completeBtn).toBeDisabled();
  });

  test('auto-saves progress across reloads, allows confirmed mid-closing reset, completes at 100%, and logs history', async ({
    page,
  }) => {
    await page.goto('/');

    await page
      .getByTestId('item-goods-hanged-inside')
      .getByRole('button', { name: /^Verify done$/i })
      .click();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 of 16 verified');

    await page.reload();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 of 16 verified');
    await expect(page.getByTestId('item-goods-hanged-inside')).toContainText('Verified');

    // Mid-closing manual reset requires confirmation
    await page.getByRole('button', { name: /^Start new closing$/i }).click();
    await expect(page.getByRole('alert')).toContainText('Reset tonight');
    await page.getByRole('button', { name: /^Confirm reset$/i }).click();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 of 16 verified');

    // Complete all 16 items
    await completeAllItems(page);
    await expect(page.getByTestId('progress-summary')).toHaveText('16 of 16 verified');
    const completeBtn = page.getByRole('button', { name: /^Complete closing$/i });
    await expect(completeBtn).toBeEnabled();
    await completeBtn.click();

    await expect(page.getByRole('heading', { name: /^Shop closed and verified$/i })).toBeVisible();

    // Navigate to History tab and see the saved entry
    await page.getByRole('button', { name: /^History$/i }).click();
    await expect(page.getByRole('heading', { name: 'Closing history' })).toBeVisible();
    await expect(page.getByTestId('history-list')).toContainText('16 of 16 verified');
  });

  test('lets user customize switches, hide items, reset stale verification on rule change, toggle theme, and restore defaults', async ({
    page,
  }) => {
    await page.goto('/');

    // Verify Main shop lights first, then change its rule in Settings — verification must reset
    await page
      .getByTestId('item-switch-main-lights')
      .getByRole('button', { name: /^Confirm off$/i })
      .click();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 of 16 verified');

    // Go to Settings
    await page.getByRole('button', { name: /^Settings$/i }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();

    // Theme toggle switches between dark and light
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /^Switch to light mode$/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await page.getByRole('button', { name: /^Switch to dark mode$/i }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Add a new switch item
    await page.getByLabel('Item label').fill('Back room exhaust fan');
    await page.getByLabel('Section').selectOption('switches');
    await page.getByLabel('Verification type').selectOption('switch');
    await page.getByLabel('Required switch state').selectOption('OFF');
    await page.getByRole('button', { name: /^Add checklist item$/i }).click();

    // Rename Main shop lights and flip target to ON (must reset stale verification)
    const editRow = page.getByTestId('setting-item-switch-main-lights');
    await editRow.getByLabel('Label').fill('Main LED lights');
    await editRow.getByLabel('Target state').selectOption('ON');

    // Hide Display and board lights
    await page
      .getByTestId('setting-item-switch-display-lights')
      .getByRole('button', { name: /^Hide$/i })
      .click();

    // Go back to Checklist: +1 added, -1 hidden => 16 total; 0 verified because rule changed
    await page.getByRole('button', { name: /^Checklist$/i }).click();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 of 16 verified');
    await expect(page.getByTestId('item-switch-main-lights')).toContainText('Main LED lights');
    await expect(page.getByTestId('item-switch-main-lights')).toContainText('Keep on');
    await expect(page.getByTestId('item-switch-display-lights')).toHaveCount(0);
    await expect(page.getByText('Back room exhaust fan')).toBeVisible();

    // Persist across reload
    await page.reload();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 of 16 verified');
    await expect(page.getByText('Back room exhaust fan')).toBeVisible();

    // Restore defaults in Settings
    await page.getByRole('button', { name: /^Settings$/i }).click();
    await page.getByRole('button', { name: /^Restore default checklist$/i }).click();
    await page.getByRole('button', { name: /^Checklist$/i }).click();
    await expect(page.getByTestId('item-switch-main-lights')).toContainText('Main shop lights');
    await expect(page.getByTestId('item-switch-main-lights')).toContainText('Turn off');
    await expect(page.getByTestId('item-switch-display-lights')).toBeVisible();
  });

  test('supports optional notes and photo proof persisted into history', async ({ page }) => {
    await page.goto('/');

    const shutterCard = page.getByTestId('item-shutter-1-left');
    await shutterCard.getByRole('button', { name: /^Note or photo$/i }).click();
    await shutterCard
      .getByPlaceholder('Add a note (for example, padlock is stiff)')
      .fill('Right latch is stiff');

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
    await expect(reloadedCard).toContainText('Right latch is stiff');
    await expect(reloadedCard.locator('img.photo-thumb')).toHaveCount(1);

    await completeAllItems(page);
    await page.getByRole('button', { name: /^Complete closing$/i }).click();
    await page.getByRole('button', { name: /^History$/i }).click();
    await expect(page.getByTestId('history-list')).toContainText('Note: Right latch is stiff');
    await expect(page.getByTestId('history-list').locator('img.photo-thumb')).toHaveCount(1);
  });

  test('automatically starts a fresh checklist on a new calendar day while keeping history', async ({
    page,
  }) => {
    await page.clock.install({ time: new Date(2026, 11, 1, 22, 30, 0) });
    await page.goto('/');

    await expect(page.locator('.date-pill')).toHaveText('2026-12-01');
    await page
      .getByTestId('item-goods-hanged-inside')
      .getByRole('button', { name: /^Verify done$/i })
      .click();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 of 16 verified');

    // Move to the next evening
    await page.clock.setFixedTime(new Date(2026, 11, 2, 22, 15, 0));
    await page.reload();

    await expect(page.locator('.date-pill')).toHaveText('2026-12-02');
    await expect(page.getByTestId('progress-summary')).toHaveText('0 of 16 verified');
  });

  test('works offline from Service Worker cache after initial visit', async ({ page, context }) => {
    await page.goto('/');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Shop closing check' })).toBeVisible();

    await context.setOffline(true);
    await page.reload();

    await expect(page.getByRole('heading', { name: 'Shop closing check' })).toBeVisible();
    await expect(page.getByTestId('progress-summary')).toHaveText('0 of 16 verified');
    await page
      .getByTestId('item-goods-hanged-inside')
      .getByRole('button', { name: /^Verify done$/i })
      .click();
    await expect(page.getByTestId('progress-summary')).toHaveText('1 of 16 verified');
  });
});
