import { expect, Page } from '@playwright/test';
import { Role } from './env';

/**
 * Tutte le schermate, con il ruolo che le usa e un elemento presente solo quando i dati sono arrivati
 */
export const PAGES: Array<{ name: string, url: string, role?: Role, ready: string, open?: (page: Page) => Promise<void> }> = [
    { name: 'accesso', url: '/login', ready: 'app-login .submit' },
    { name: 'registrazione', url: '/registration', ready: 'app-registration .submit' },
    { name: 'recupero password', url: '/forgot-password', ready: 'app-forgot-password .submit' },
    { name: 'nuova password', url: '/reset-password?token=prova', ready: 'app-reset-password .submit' },

    { name: 'menu del cliente', url: '/home', role: 'User', ready: 'app-home app-main .page-body, app-home app-main h1' },
    { name: 'carrello vuoto', url: '/home/shopping-cart', role: 'User', ready: 'app-shopping-cart dedalo-empty' },
    { name: 'ordine del cliente', url: '/home/shopping-cart?orderId=1', role: 'User', ready: 'app-shopping-cart .layout' },
    { name: 'ordine con un piatto finito', url: '/home/shopping-cart?orderId=2', role: 'User', ready: 'app-shopping-cart .changes' },
    { name: 'ordini precedenti', url: '/home/previous-orders', role: 'User', ready: 'app-previous-orders .date' },
    { name: 'prenotazioni del cliente', url: '/home/bookings', role: 'User', ready: 'app-bookings h3' },
    { name: 'profilo', url: '/home/profile', role: 'User', ready: 'app-profile .form' },
    { name: 'cambio password', url: '/home/change-password', role: 'User', ready: 'app-change-password input' },

    { name: 'cassa', url: '/home/cash-register', role: 'Cashier', ready: 'app-cash-register .plate', open: (page) => page.locator('app-cash-register .plate .add').first().click() },
    { name: 'pagamenti', url: '/home/payments', role: 'Cashier', ready: 'app-payments .refunds .row' },
    { name: 'tavolo', url: '/home/table/1', role: 'Waiter', ready: 'app-table h2, app-table .group' },
    { name: 'piatto da sostituire', url: '/home/table/2', role: 'Waiter', ready: 'app-table .row', open: async (page) => {
        await page.locator('app-table .row').filter({ hasText: 'Tagliatelle' }).getByText('Sostituisci').click();
        await page.locator('app-replace-plate .plates button').first().click();
    } },
    { name: 'cucina', url: '/home/kitchen', role: 'Cook', ready: 'app-kitchen .page-body, app-kitchen h2' },

    { name: 'tavoli', url: '/home/tables', role: 'Receptionist', ready: 'app-tables dedalo-page-header' },
    { name: 'prenotazioni', url: '/home/manage-bookings', role: 'Receptionist', ready: 'app-manage-bookings input' },
    { name: 'nuova prenotazione', url: '/home/manage-bookings', role: 'Receptionist', ready: 'app-manage-bookings input', open: async (page) => {
        await page.locator('app-manage-bookings dedalo-page-header ion-button').filter({ hasText: 'Nuova prenotazione' }).click();
        await expect(page.locator('app-add-booking .submit')).toBeVisible();
    } },

    { name: 'gestione del menu', url: '/home/menu', role: 'Administrator', ready: 'app-menu .plate' },
    { name: 'scheda di un piatto', url: '/home/menu', role: 'Administrator', ready: 'app-menu .plate', open: async (page) => {
        await page.locator('app-menu .plate .open').nth(1).click();
        await expect(page.locator('app-plate-form .save')).toBeVisible();
    } },
    { name: 'riepilogo', url: '/home/report', role: 'Administrator', ready: 'app-report .chart' },
    { name: 'utenti', url: '/home/users', role: 'Administrator', ready: 'app-users .row' },
    { name: 'scheda utente', url: '/home/users', role: 'Administrator', ready: 'app-users .row', open: (page) => page.locator('app-users .row').first().click() },
    { name: 'impostazioni', url: '/home/settings', role: 'Administrator', ready: 'app-settings ion-toggle' }
];

export async function openPage(page: Page, { url, ready, open }: typeof PAGES[number]): Promise<void> {
    await page.goto(url);
    await expect(page.locator(ready).first()).toBeVisible();
    await open?.(page);

    // Aspetto la fine delle animazioni
    await page.waitForTimeout(700);
}
