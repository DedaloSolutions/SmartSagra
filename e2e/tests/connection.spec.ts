import { expect, Page, test } from '@playwright/test';
import { AddressInfo, connect, createServer, Socket } from 'node:net';
import { api, login } from '../support/api';
import { API_URL, session } from '../support/env';

/**
 * Collega la pagina al server attraverso un passaggio che si può interrompere davvero, come una rete che cade
 */
async function controlConnection(page: Page) {
    const sockets = new Set<Socket>();

    const proxy = createServer((client) => {
        const server = connect(Number(new URL(API_URL).port), 'localhost');
        sockets.add(client);

        client.pipe(server).pipe(client);
        client.on('error', () => server.destroy());
        server.on('error', () => client.destroy());
        client.on('close', () => {
            sockets.delete(client);
            server.destroy();
        });
    });

    const listen = (port: number) => new Promise<void>((resolve) => proxy.listen(port, 'localhost', resolve));
    await listen(0);
    const { port } = proxy.address() as AddressInfo;

    await page.route('**/assets/config.json', (route) => route.fulfill({ json: { serverUrl: 'http://localhost:' + port } }));

    const drop = () => {
        proxy.close();
        sockets.forEach((socket) => socket.destroy());
    };
    page.on('close', drop);

    return { drop, restore: () => listen(port) };
}

/**
 * Fa fallire le prime richieste a un indirizzo, come con una rete ancora instabile
 */
async function failFirst(page: Page, url: string, count: number): Promise<void> {
    await page.route(url, (route) => (count-- > 0) ? route.abort() : route.fallback());
}

test.describe('cliente', () => {
    test.use({ storageState: session('User') });

    test('il menu si aggiorna dopo una riconnessione', async ({ page }, { repeatEachIndex }) => {
        const name = `Piatto offline ${repeatEachIndex}.`;
        const admin = await login('Administrator');
        const connection = await controlConnection(page);

        await page.goto('/home');
        await expect(page.getByText('Lasagne')).toBeVisible();
        await page.waitForTimeout(500);
        connection.drop();

        // Il tempo di almeno un tentativo di riconnessione fallito
        await page.waitForTimeout(2500);

        const [ { id: categoryId } ] = await api(admin, 'GET', 'category/list');
        const { id } = await api(admin, 'POST', 'plate', { name, price: 3, categoryId });

        // Senza connessione l'evento non arriva
        await page.waitForTimeout(500);
        await expect(page.getByText(name)).toHaveCount(0);

        // Più tentativi di quelli ripetuti da ogni singola richiesta
        await failFirst(page, '**/plate/list', 4);
        await connection.restore();
        await expect(page.getByText(name).first()).toBeVisible({ timeout: 20000 });

        await api(admin, 'DELETE', 'plate/' + id);
        await expect(page.getByText(name)).toHaveCount(0);
    });
});

test.describe('accoglienza', () => {
    test.use({ storageState: session('Receptionist'), viewport: { width: 390, height: 844 } });

    test('i tavoli si aggiornano dopo una riconnessione', async ({ page }, { repeatEachIndex }) => {
        const name = `Tavolo offline ${repeatEachIndex}.`;
        const admin = await login('Administrator');
        const connection = await controlConnection(page);

        await page.goto('/home/tables');
        await expect(page.getByText('Tavolo 1').first()).toBeVisible();
        await page.waitForTimeout(500);
        connection.drop();

        // Il tempo di almeno un tentativo di riconnessione fallito
        await page.waitForTimeout(2500);

        const { id } = await api(admin, 'POST', 'table', { name, rotated: false, seats: Array(4).fill(null), position: { x: 20, y: 400 }, size: { width: 200, height: 300 }, userIds: [] });

        await failFirst(page, '**/table/list', 1);
        await connection.restore();
        await expect(page.getByText(name).first()).toBeVisible({ timeout: 20000 });

        await api(admin, 'DELETE', 'table/' + id);
        await expect(page.getByText(name)).toHaveCount(0);
    });
});
