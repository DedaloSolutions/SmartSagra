import { BrowserContext, expect, Page, test } from '@playwright/test';

/**
 * Apre una nuova scheda dello stesso browser ed entra con un ruolo. Ogni errore fa fallire la prova
 */
async function open(context: BrowserContext, role: string, errors: string[] = []): Promise<Page> {
    const page = await context.newPage();

    page.on('pageerror', ({ message }) => errors.push(`${role}: ${message}`));
    page.on('console', (message) => {
        // Come GitHub Pages, gli indirizzi interni rispondono 404 ma con la pagina dell'app
        if(message.type() === 'error' && !message.location().url.includes('/home'))
            errors.push(`${role}: ${message.text()}`);
    });

    await page.goto('');
    await page.getByRole('button', { name: role, exact: true }).click();
    await expect(page).toHaveURL(/\/SmartSagra\/home/);

    return page;
}

test('un ordine passa da una scheda all\'altra, fino alla consegna', async ({ context }) => {
    const errors: string[] = [];
    const [ customer, reception, waiter, cook, cashier ] = await Promise.all([ 'Cliente', 'Accoglienza', 'Cameriere', 'Cuoco', 'Cassiere' ].map((role) => open(context, role, errors)));

    await customer.getByRole('button', { name: 'Aggiungi Braciola' }).click();
    await customer.getByText('Vai al carrello').click();
    await customer.getByText('Procedi all\'ordine').click();
    const orderId = (await customer.locator('app-order-successful .amount').innerText()).trim();
    await customer.getByText('Paga ora (simulato)').click();
    await customer.getByText('Simula pagamento riuscito').click();

    await reception.getByText('Aggiungi ordine').click();
    await reception.getByLabel('Numero ordine').first().fill(orderId);
    await reception.getByText('Scegli il tavolo').click();
    await reception.getByRole('button', { name: 'Elenco' }).click();
    await reception.locator('button.card').filter({ hasText: 'Tavolo 9' }).click();

    await waiter.locator('app-home a', { hasText: 'Tavolo 9' }).first().click();
    await waiter.locator('app-table .row').filter({ hasText: 'Braciola' }).getByText('Invia alla cucina').click();

    const ticket = cook.locator('.ticket').filter({ hasText: '#' + orderId });
    await ticket.getByText('Tutto pronto').click();
    await expect(waiter.locator('ion-toast')).toContainText('Braciola');
    await waiter.locator('app-table .row').filter({ hasText: 'Braciola' }).getByText('Consegnato').click();
    await expect(ticket).toHaveCount(0);

    // La cassa incassa in contanti
    await cashier.locator('app-cash-register .plate').filter({ hasText: 'Braciola' }).locator('.add').click();
    await expect(cashier.locator('#sidebar .total')).toContainText('€');

    expect(errors).toEqual([]);
});

test('una modifica al menu, con la foto, arriva subito al cliente', async ({ context }) => {
    const errors: string[] = [];
    const [ customer, admin ] = await Promise.all([ 'Cliente', 'Amministratore' ].map((role) => open(context, role, errors)));

    await admin.locator('app-home a', { hasText: 'Menù' }).first().click();
    await admin.locator('app-menu section').filter({ has: admin.getByRole('heading', { name: 'Dolci', exact: true }) }).locator('.new').click();

    const form = admin.locator('app-plate-form');
    await form.getByLabel('Nome').fill('Bonet');
    await form.getByLabel('Prezzo').fill('4.5');
    await form.locator('input[type="file"]').setInputFiles('../backend/src/demo/images/robiola.jpg');
    await expect(form.locator('.picture img')).toHaveAttribute('src', /^blob:/);
    await form.locator('.save').click();

    const plate = customer.locator('section[data-category]').filter({ hasText: 'Dolci' }).locator('.option, article, li, .plate').filter({ hasText: 'Bonet' }).first();
    await expect(plate).toContainText('4,50');
    await expect(plate.locator('img')).toHaveAttribute('src', /^blob:/);

    expect(errors).toEqual([]);
});

test('tutte le pagine si aprono e si ricaricano dal loro indirizzo', async ({ context }) => {
    const errors: string[] = [];
    // Il server vive finché una scheda resta aperta: la terza lo tiene acceso mentre le altre si ricaricano
    const [ admin, customer ] = await Promise.all([ 'Amministratore', 'Cliente', 'Cuoco' ].map((role) => open(context, role, errors)));

    const visit = async (page: Page, pages: { [url: string]: string }) => {
        for(const [ url, ready ] of Object.entries(pages)) {
            await page.goto('home/' + url);
            await expect(page.locator(ready).first()).toBeVisible();
        }
    };

    await Promise.all([
        visit(admin, {
            tables: 'app-tables dedalo-page-header', 'cash-register': 'app-cash-register .plate', menu: 'app-menu .plate', kitchen: 'app-kitchen .ticket',
            'manage-bookings': 'app-manage-bookings input', payments: 'app-payments .refunds .row', report: 'app-report .chart', users: 'app-users .row', settings: 'app-settings ion-toggle'
        }),
        visit(customer, { 'previous-orders': 'app-previous-orders .date', bookings: 'app-bookings h3', profile: 'app-profile .form', 'shopping-cart': 'app-shopping-cart dedalo-empty' })
    ]);

    expect(errors).toEqual([]);
});
