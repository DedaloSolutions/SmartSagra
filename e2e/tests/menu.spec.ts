import { expect, Locator, test } from '@playwright/test';
import { api, login } from '../support/api';
import { session } from '../support/env';

// Le prove cambiano lo stesso menu, quindi vanno eseguite una alla volta
test.describe.configure({ mode: 'serial' });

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

for(const touch of [ false, true ])
    test(`piatti e categorie si riordinano trascinandoli, con ${touch ? 'il dito' : 'il mouse'}`, async ({ browser }) => {
        const admin = await login('Administrator');
        const suffix = touch ? 'dito' : 'mouse';
        const categories: number[] = [];

        for(const name of [ 'Zuppe', 'Fritti' ])
            categories.push((await api(admin, 'POST', 'category', { name: `${name} ${suffix}` })).id);

        const plates: number[] = [];

        for(const name of [ 'Uno', 'Due', 'Tre' ])
            plates.push((await api(admin, 'POST', 'plate', { name: `${name} ${suffix}`, price: 5, categoryId: categories[0] })).id);

        const context = await browser.newContext({ storageState: session('Administrator'), viewport: { width: 390, height: 844 }, hasTouch: touch, isMobile: touch });
        const page = await context.newPage();
        await page.goto('/home/menu');

        const cdp = await context.newCDPSession(page);
        const section = (id: number) => page.locator(`section[data-category="${id}"]:not(.cdk-drag-preview)`);
        const names = (id: number) => section(id).locator('.plate b');

        /**
         * Trascina un elemento sopra un altro, a piccoli passi come una persona
         */
        const drag = async (source: Locator, target: Locator, offset: number) => {
            await section(categories[0]).evaluate((element) => element.scrollIntoView({ block: 'start' }));
            const from = (await source.boundingBox())!;
            const x = from.x + 90;
            const y = from.y + from.height / 2;
            const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', y: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: (type === 'touchEnd') ? [] : [ { x, y } ] });
            const move = (y: number) => touch ? send('touchMove', y) : page.mouse.move(x, y);

            if(touch) {
                await send('touchStart', y);
                await page.waitForTimeout(400);
            } else {
                await page.mouse.move(x, y);
                await page.mouse.down();
            }

            await move(y + 8 * Math.sign(offset));
            await page.waitForTimeout(100);

            // Le categorie si chiudono all'inizio del trascinamento, quindi leggo ora la destinazione
            const to = (await target.boundingBox())!;
            const end = to.y + to.height / 2 + offset;

            for(let i = 1; i <= 10; i++) {
                await move(y + (end - y) * i / 10);
                await page.waitForTimeout(30);
            }

            await (touch ? send('touchEnd', end) : page.mouse.up());
            await expect(page.locator('.cdk-drag-preview')).toHaveCount(0);
        };

        const getSaved = async (categoryId: number) => (await api(admin, 'GET', 'plate/list')).filter((plate: { categoryId: number }) => plate.categoryId === categoryId).map(({ id }: { id: number }) => id);
        const plate = (name: string) => page.locator('.plate:not(.cdk-drag-preview)').filter({ hasText: `${name} ${suffix}` });

        // Nella stessa categoria
        await drag(plate('Uno'), plate('Tre'), 10);
        await expect(names(categories[0])).toHaveText([ `Due ${suffix}`, `Tre ${suffix}`, `Uno ${suffix}` ]);
        await expect.poll(() => getSaved(categories[0])).toEqual([ plates[1], plates[2], plates[0] ]);

        // Trascinare non apre la scheda del piatto
        await expect(page.locator('app-plate-form')).toHaveCount(0);

        // In un'altra categoria, ancora vuota
        await drag(plate('Tre'), section(categories[1]).locator('.plates'), 4);
        await expect(names(categories[1])).toHaveText([ `Tre ${suffix}` ]);
        await expect.poll(() => getSaved(categories[1])).toEqual([ plates[2] ]);

        // Categorie
        await drag(section(categories[0]).locator('.category'), section(categories[1]).locator('.category'), 10);
        await expect.poll(async () => (await api(admin, 'GET', 'category/list')).map(({ id }: { id: number }) => id).filter((id: number) => categories.includes(id))).toEqual([ categories[1], categories[0] ]);
        await expect(section(categories[0]).locator('.plates')).toBeVisible();

        // Un tocco semplice apre ancora la scheda
        await plate('Due').locator('.open').click();
        await expect(page.locator('app-plate-form')).toBeVisible();

        for(const id of plates)
            await api(admin, 'DELETE', 'plate/' + id);

        for(const id of categories)
            await api(admin, 'DELETE', 'category/' + id);
    });
