import { Browser, expect, Page, test } from '@playwright/test';
import { api, login, loginAs, Session } from '../support/api';
import { getStorageState, PASSWORD, Role, session } from '../support/env';

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 800 };

// Piatti, cliente e tavolo sono creati apposta, perché le altre prove si svolgono nello stesso momento
let admin: Session, customer: Session, waiter: Session;
let categoryId: number, tableId: number;

const createPlate = async (name: string, price: number): Promise<number> => (await api(admin, 'POST', 'plate', { name, price, categoryId })).id;
const item = (id: number) => ({ id, amount: 1, info: [ { status: 'new', notes: '' } ] });

test.beforeAll(async () => {
    // Ogni worker prepara i propri dati
    const id = Date.now() + '-' + test.info().workerIndex;
    const user = { surname: 'Sostituzioni', password: PASSWORD };
    admin = await login('Administrator');

    await api(undefined, 'POST', 'user', { ...user, name: 'Cliente', email: `cliente.${id}@example.com` });
    await api(admin, 'POST', 'user', { ...user, name: 'Cameriere', email: `cameriere.${id}@example.com`, role: 'Waiter' });
    customer = await loginAs(`cliente.${id}@example.com`);
    waiter = await loginAs(`cameriere.${id}@example.com`);
    ({ id: categoryId } = await api(admin, 'POST', 'category', { name: 'Brace ' + id }));
    ({ id: tableId } = await api(admin, 'POST', 'table', { name: 'Tavolo della brace', rotated: false, seats: Array(4).fill(null), position: { x: 20, y: 800 }, size: { width: 200, height: 300 }, userIds: [ waiter.id ] }));
});

async function open(browser: Browser, user: Role | Session, url: string, viewport = PHONE): Promise<Page> {
    const page = await (await browser.newContext({ storageState: (typeof user === 'string') ? session(user) : getStorageState(user), viewport })).newPage();
    await page.goto(url);

    return page;
}


test('un piatto esaurito va tolto prima di confermare, in cassa e nel carrello', async ({ browser }) => {
    const plateId = await createPlate('Stinco', 12);
    const otherId = await createPlate('Costine', 9);
    const deletedId = await createPlate('Trippa', 7);
    const cashPage = await open(browser, 'Cashier', '/home/cash-register', DESKTOP);
    const customerPage = await open(browser, customer, '/home');
    const tile = cashPage.locator('.plate').filter({ hasText: 'Stinco' });

    // La cassa vede la disponibilità, ma non la può cambiare
    await tile.locator('.add').click();
    await cashPage.locator('.plate').filter({ hasText: 'Costine' }).locator('.add').click();
    await cashPage.locator('.plate').filter({ hasText: 'Trippa' }).locator('.add').click();
    await expect(cashPage.locator('button.availability')).toHaveCount(0);

    await customerPage.getByRole('button', { name: 'Aggiungi Stinco' }).click();
    await customerPage.getByRole('button', { name: 'Aggiungi Costine' }).click();
    await customerPage.getByText('Vai al carrello').click();
    await expect(customerPage.locator('#footer .total')).toContainText('21,00 €');

    await api(admin, 'PATCH', `plate/${plateId}/sold-out`, { soldOut: true });

    for(const [ page, confirm ] of [ [ cashPage, 'Incassa' ], [ customerPage, 'Procedi all\'ordine' ] ] as const) {
        // L'avviso arriva subito, anche senza toccare nulla
        await expect(page.locator('ion-toast')).toContainText('Stinco');

        const submit = page.locator('app-cash-register #sidebar .footer ion-button, app-shopping-cart #footer ion-button').filter({ hasText: confirm });
        const alert = page.locator('ion-alert');

        // Senza toglierlo non si va avanti
        for(const button of [ 'Indietro', 'Togli dall\'ordine' ]) {
            await submit.click();
            await expect(alert).toContainText('1 × Stinco');

            // Un piatto eliminato con l'avviso aperto non deve impedire di togliere quello esaurito
            if(page === cashPage && button !== 'Indietro')
                await api(admin, 'DELETE', `plate/${deletedId}`);

            await alert.getByRole('button', { name: button }).click();
            await expect(alert).toHaveCount(0);
        }
    }

    await expect(tile).toContainText('Esaurito');
    await expect(cashPage.locator('#sidebar .total')).toContainText('9,00 €');
    await expect(customerPage.locator('#footer .total')).toContainText('9,00 €');

    // Un piatto può finire mentre la cassa sta contando i contanti
    await cashPage.locator('#sidebar .footer ion-button').click();
    const payment = cashPage.locator('dedalo-collect-payment');
    await payment.getByText('Esatto').click();
    await api(admin, 'PATCH', `plate/${otherId}/sold-out`, { soldOut: true });
    await payment.getByText('Incassa', { exact: true }).click();
    await expect(cashPage.locator('ion-alert')).toContainText('1 × Costine');
    await cashPage.locator('ion-alert').getByRole('button', { name: 'Togli dall\'ordine' }).click();
    await expect(cashPage.locator('#sidebar .item')).toHaveCount(0);
});

test('un piatto finito in cucina viene sostituito, e il cliente ritira la differenza in cassa', async ({ browser }) => {
    const plateId = await createPlate('Galletto', 11);
    await createPlate('Salamella', 7);

    const { id } = await api(customer, 'POST', 'order', { plates: [ item(plateId) ] });
    await api(admin, 'POST', `order/${id}/payments`, { amount: 11, received: 20 });
    await api(admin, 'POST', 'group', { name: 'Gli amici', color: '#c0392b', ordersId: [ id ], tableId });
    await api(waiter, 'PATCH', `order/${id}/status`, { status: 'sent', items: [ { plateId, index: 0 } ] });

    const kitchenPage = await open(browser, 'Cook', '/home/kitchen', DESKTOP);
    const waiterPage = await open(browser, waiter, '/home/profile');
    const customerPage = await open(browser, customer, '/home/shopping-cart?orderId=' + id);
    const cashPage = await open(browser, 'Cashier', '/home/payments', DESKTOP);
    const ticket = kitchenPage.locator('.ticket').filter({ hasText: '#' + id });
    await expect(customerPage.locator('.statuses')).toHaveText('1 × In preparazione');

    await test.step('il cuoco lo segna finito, per tutti', async () => {
        await ticket.getByRole('button', { name: 'Finito Galletto' }).click();
        await kitchenPage.locator('ion-alert').getByRole('button', { name: 'Conferma' }).click();
        await expect(ticket).toHaveCount(0);
        await expect.poll(async () => (await api(admin, 'GET', 'plate/' + plateId)).soldOut).toBe(true);
        await expect(customerPage.locator('.changes')).toContainText('Un piatto che hai ordinato è finito');
    });

    await test.step('il cameriere lo sostituisce', async () => {
        await expect(waiterPage.locator('ion-toast')).toContainText('Tavolo della brace, Gli amici');
        await waiterPage.locator('ion-toast').getByRole('button', { name: 'Vai al tavolo' }).click();
        await waiterPage.locator('app-table .row').filter({ hasText: 'Galletto' }).getByText('Sostituisci').click();

        const modal = waiterPage.locator('app-replace-plate');
        await expect(modal.getByRole('button', { name: 'Galletto' })).toHaveCount(0);
        await modal.getByRole('button', { name: 'Salamella' }).click();
        await modal.getByText('Sostituisci con Salamella').click();
        await expect(waiterPage.locator('ion-alert')).toContainText('4,00 €');
        await waiterPage.locator('ion-alert').getByRole('button').click();
        await expect(ticket).toContainText('Salamella');
    });

    await test.step('la cassa restituisce la differenza', async () => {
        await expect(customerPage.locator('.changes')).toContainText('Da ritirare alla cassa: 4,00 €');

        const refund = cashPage.locator('.refunds .row').filter({ hasText: 'Numero ordine ' + id });
        await expect(refund).toContainText('Galletto finito, sostituito con Salamella');
        await refund.getByText('Restituisci').click();
        await cashPage.locator('ion-alert').getByRole('button', { name: 'Consegnati' }).click();
        await expect(refund).toHaveCount(0);
        await expect(customerPage.locator('.changes')).not.toContainText('Da ritirare');
    });
});
