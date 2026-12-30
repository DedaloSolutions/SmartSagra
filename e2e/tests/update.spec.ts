import { expect, test } from '@playwright/test';

test('chi ha l\'app aperta viene avvisato di una nuova versione', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('app-login .submit')).toBeVisible();

    const check = async () => {
        const response = page.waitForResponse('**/index.html');
        await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
        await response;
    };

    // Con la stessa versione non compare nulla
    await check();
    await page.waitForTimeout(500);
    await expect(page.locator('ion-toast')).toHaveCount(0);

    await page.route('**/index.html', (route) => route.fulfill({ contentType: 'text/html', body: '<app-root></app-root><script src="main-NUOVA.js"></script>' }));
    await check();
    await expect(page.locator('ion-toast')).toContainText('nuova versione');

    await Promise.all([ page.waitForEvent('load'), page.locator('ion-toast').getByRole('button', { name: 'Aggiorna' }).click() ]);
    await expect(page.locator('app-login .submit')).toBeVisible();
    await expect(page.locator('ion-toast')).toHaveCount(0);
});
