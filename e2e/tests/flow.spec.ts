import { Browser, expect, Locator, Page, test } from '@playwright/test';
import { api, login, loginAs, Session } from '../support/api';
import { getStorageState, PASSWORD, session } from '../support/env';

const PHONE = { width: 390, height: 844 };

// Cliente, cameriere e tavolo sono creati apposta, per non dipendere dalle altre prove
test.describe.configure({ mode: 'serial' });

let admin: Session, customer: Session, waiter: Session;
let tableId: number;

test.beforeAll(async () => {
    admin = await login('Administrator');
    const user = { surname: 'Percorso', password: PASSWORD };

    await api(undefined, 'POST', 'user', { ...user, name: 'Cliente', email: 'cliente.percorso@example.com' });
    await api(admin, 'POST', 'user', { ...user, name: 'Cameriere', email: 'cameriere.percorso@example.com', role: 'Waiter' });
    customer = await loginAs('cliente.percorso@example.com');
    waiter = await loginAs('cameriere.percorso@example.com');

    ({ id: tableId } = await api(admin, 'POST', 'table', {
        name: 'Tavolo del percorso', rotated: false, seats: Array(6).fill(null), position: { x: 20, y: 400 }, size: { width: 200, height: 300 }, userIds: [ waiter.id ]
    }));
});

/**
 * Apre l'app su un dispositivo separato, come farebbe ogni persona
 */
async function open(browser: Browser, storageState: string | ReturnType<typeof getStorageState>, url: string, viewport = PHONE): Promise<Page> {
    const page = await (await browser.newContext({ storageState, viewport })).newPage();
    await page.goto(url);

    return page;
}

const getOption = (page: Page, name: string): Locator => page.locator('.option').filter({ has: page.getByRole('heading', { name }) });


test('dall\'ordine alla consegna, su cinque dispositivi', async ({ browser }) => {
    const customerPage = await open(browser, getStorageState(customer), '/home');
    const receptionPage = await open(browser, session('Receptionist'), '/home/tables');
    const waiterPage = await open(browser, getStorageState(waiter), '/home/table/' + tableId);
    const kitchenPage = await open(browser, session('Cook'), '/home/kitchen', { width: 1280, height: 800 });
    let orderId = '';

    await expect(waiterPage.getByText('Nessun gruppo è seduto a questo tavolo')).toBeVisible();

    await test.step('il cliente ordina e paga', async () => {
        const add = customerPage.getByRole('button', { name: 'Aggiungi Salsiccia' });
        await add.click();
        await add.click();
        await customerPage.getByRole('button', { name: 'Aggiungi Birra' }).click();
        await customerPage.getByText('Vai al carrello').click();

        await customerPage.getByLabel('Note Salsiccia 1').fill('ben cotta');
        await expect(customerPage.locator('#footer .total')).toContainText('17,00 €');
        await customerPage.getByText('Procedi all\'ordine').click();

        orderId = (await customerPage.locator('app-order-successful .amount').innerText()).trim();
        expect(orderId).toMatch(/^\d+$/);

        await customerPage.getByText('Paga ora (simulato)').click();
        await customerPage.getByText('Simula pagamento riuscito').click();
        await expect.poll(async () => (await api(customer, 'GET', 'order/' + orderId)).paid).toBe(17);
    });

    await test.step('l\'accoglienza assegna il tavolo', async () => {
        await receptionPage.getByText('Aggiungi ordine').click();
        await receptionPage.getByLabel('Numero ordine').first().fill(orderId);
        await receptionPage.getByText('Scegli il tavolo').click();
        await receptionPage.getByRole('button', { name: 'Elenco' }).click();
        await receptionPage.locator('button.card').filter({ hasText: 'Tavolo del percorso' }).click();
        await expect(receptionPage.locator('button.card').filter({ hasText: 'Tavolo del percorso' })).toContainText('Nuovo gruppo');
    });

    // Da qui il cliente segue il proprio ordine
    await customerPage.goto('/home/shopping-cart?orderId=' + orderId);
    const status = getOption(customerPage, 'Salsiccia').locator('.statuses');
    await expect(status).toHaveText('2 × Ricevuto');

    const ticket = kitchenPage.locator('.ticket').filter({ hasText: '#' + orderId });
    const row = waiterPage.locator('.row').filter({ hasText: 'Salsiccia' });

    await test.step('il cameriere invia i piatti in cucina', async () => {
        // La porzione con la nota è separata dall'altra
        await expect(row).toHaveCount(2);
        await expect(ticket).toHaveCount(0);

        for(let i = 1; i <= 2; i++) {
            await row.getByText('Invia alla cucina').first().click();
            await expect(ticket.locator('.plate')).toHaveCount(i);
        }

        await expect(ticket).toContainText('Tavolo del percorso');
        await expect(ticket).toContainText('ben cotta');
        await expect(status).toHaveText('2 × In preparazione');
    });

    await test.step('la cucina prepara i piatti', async () => {
        await ticket.getByText('Tutto pronto').click();
        await expect(status).toHaveText('2 × Pronto');
    });

    await test.step('il cameriere consegna', async () => {
        for(let i = 1; i <= 2; i++) {
            await row.getByText('Consegnato').first().click();
            await expect.poll(async () => (await api(admin, 'GET', 'order/' + orderId)).plates
                .find(({ name }: { name: string }) => name === 'Salsiccia').info
                .filter(({ status }: { status: string }) => status === 'delivered').length).toBe(i);
        }

        await expect(status).toHaveText('2 × Consegnato');
        await expect(ticket).toHaveCount(0);
    });

    // La birra non è ancora stata servita
    await expect(getOption(customerPage, 'Birra').locator('.statuses')).toHaveText('1 × Ricevuto');
    await expect(customerPage.locator('#footer .summary .badge')).toHaveText('Pagato');
});
