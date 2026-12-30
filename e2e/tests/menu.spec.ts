import { expect, test } from '@playwright/test';
import { session } from '../support/env';

test('l\'amministratore cambia il menu e il cliente vede subito le modifiche', async ({ browser }) => {
    const [ admin, customer ] = await Promise.all([ 'Administrator' as const, 'User' as const ].map(async (role) =>
        (await browser.newContext({ storageState: session(role), viewport: { width: 390, height: 844 } })).newPage()
    ));
    await Promise.all([ admin.goto('/home'), customer.goto('/home') ]);

    // La pagina è raggiungibile dalla barra, senza passare dalla cassa
    await admin.goto('/home/tables');
    await admin.locator('nav.bar a', { hasText: 'Menù' }).click();

    // Categoria
    await admin.locator('app-menu #header ion-button').click();
    await admin.locator('ion-alert input').fill('Formaggi');
    await admin.locator('ion-alert button', { hasText: 'Conferma' }).click();
    const section = admin.locator('app-menu section').filter({ has: admin.getByRole('heading', { name: 'Formaggi', exact: true }) });

    // Piatti, il primo con una foto
    const form = admin.locator('app-plate-form');
    const add = async (name: string, price: string, picture: boolean = false) => {
        await section.locator('.new').click();
        await expect(form.locator('.save')).toHaveAttribute('disabled');
        await form.getByLabel('Nome').fill(name);
        await form.getByLabel('Prezzo').fill(price);
        await form.getByLabel('Latte').check();

        if(picture)
            await form.locator('input[type="file"]').setInputFiles('../backend/src/demo/images/robiola.jpg');

        if(picture)
            await expect(form.locator('.picture img')).toHaveAttribute('src', /^blob:/);

        await form.locator('.save').click();
        await expect(form).toHaveCount(0);
    };
    await add('Robiola di prova', '3', true);
    await add('Toma di prova', '3.5');

    const names = customer.locator('section[data-category]').filter({ hasText: 'Formaggi' }).getByText('di prova', { exact: false });
    await expect(names).toHaveText([ /Robiola/, /Toma/ ]);
    await expect(customer.locator('section[data-category]').filter({ hasText: 'Formaggi' }).locator('img').first()).toHaveAttribute('src', /^blob:/);

    // Ordine
    await section.getByLabel('Sposta su Toma di prova').click();
    await expect(section.locator('.plate b')).toHaveText([ 'Toma di prova', 'Robiola di prova' ]);
    await expect(names).toHaveText([ /Toma/, /Robiola/ ]);

    // Modifica
    await section.locator('.open', { hasText: 'Toma' }).click();
    await form.getByLabel('Prezzo').fill('4.2');
    await form.locator('.save').click();
    await expect(customer.locator('section[data-category]').filter({ hasText: 'Formaggi' })).toContainText('4,20');

    // Una categoria si elimina solo quando è vuota
    await section.getByLabel('Elimina Formaggi').click();
    await expect(admin.locator('ion-alert')).toContainText('Non puoi eliminare');
    await admin.locator('ion-alert button').click();
    await expect(admin.locator('ion-alert')).toHaveCount(0);

    for(const name of [ 'Toma', 'Robiola' ]) {
        await section.locator('.open', { hasText: name }).click();
        await form.locator('.delete').click();
        await admin.locator('ion-alert button', { hasText: 'Elimina' }).click();
        await expect(form).toHaveCount(0);
        await expect(names.filter({ hasText: name })).toHaveCount(0);
    }

    await section.getByLabel('Elimina Formaggi').click();
    await admin.locator('ion-alert button', { hasText: 'Elimina' }).click();
    await expect(section).toHaveCount(0);
});
