import { expect, test } from '@playwright/test';
import { session } from '../support/env';

test('disattivando le prenotazioni spariscono menu e pagine, e riattivandole tornano', async ({ browser }) => {
    const open = async (role: 'User' | 'Receptionist' | 'Administrator', url: string) => {
        const page = await (await browser.newContext({ storageState: session(role), viewport: { width: 1280, height: 800 } })).newPage();
        await page.goto(url);

        return page;
    };

    const customerPage = await open('User', '/home/bookings');
    const receptionPage = await open('Receptionist', '/home/manage-bookings');
    const adminPage = await open('Administrator', '/home/settings');
    const toggle = adminPage.locator('ion-toggle').filter({ hasText: 'Accetta prenotazioni' });
    const save = adminPage.locator('app-settings .footer ion-button');
    const shifts = adminPage.getByLabel('Durata dei turni');

    await expect(customerPage.locator('app-bookings h3').first()).toBeVisible();
    await expect(shifts).toBeVisible();

    await toggle.click();
    await expect(shifts).toHaveCount(0);
    await save.click();

    // C'è una prenotazione per domani
    await expect(adminPage.locator('ion-alert')).toContainText('Prenotazioni future: 1');
    await adminPage.locator('ion-alert').getByRole('button', { name: 'Disattiva' }).click();

    for(const page of [ customerPage, receptionPage ]) {
        await expect(page.getByText('La sagra non accetta prenotazioni')).toBeVisible();
        await expect(page.locator('ion-menu a[href*="bookings"]')).toHaveCount(0);
    }

    await expect(adminPage.locator('ion-menu a[href*="bookings"]')).toHaveCount(0);

    await toggle.click();
    await save.click();
    await expect(customerPage.locator('app-bookings h3').first()).toBeVisible();
    await expect(receptionPage.locator('app-manage-bookings input')).toBeVisible();
});
