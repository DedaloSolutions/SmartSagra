import { expect, test } from '@playwright/test';
import { session } from '../support/env';

test.use({ storageState: session('Receptionist'), viewport: { width: 390, height: 844 } });

test('l\'accoglienza inserisce la prenotazione di chi telefona', async ({ page }) => {
    await page.goto('/home/manage-bookings');
    await page.getByRole('button', { name: 'Nuova prenotazione' }).click();

    const form = page.locator('app-add-booking');
    const submit = form.locator('.submit');
    await form.getByLabel('Nome').fill('Signora Telefonata');
    await form.getByLabel('Telefono').fill('12');

    // Scelgo il primo turno libero
    await form.locator('.choices').last().locator('ion-button:not([disabled])').filter({ hasNotText: 'Completo' }).first().click();
    await submit.click();
    await expect(form.getByRole('alert')).toHaveText('Numero di telefono non valido');

    await form.getByLabel('Telefono').fill('055 123456');
    await submit.click();
    await expect(form).toBeHidden();

    // La pagina passa al giorno della prenotazione
    const row = page.locator('app-manage-bookings .row').filter({ hasText: 'Signora Telefonata' });
    await expect(row.getByRole('link', { name: '055 123456' })).toHaveAttribute('href', 'tel:055123456');

    // La annullo, così le altre prove ritrovano gli stessi posti
    await row.getByRole('button', { name: 'Annulla' }).click();
    await page.locator('ion-alert').getByRole('button', { name: 'Sì' }).click();
    await expect(row).toContainText('Annullata');
});
