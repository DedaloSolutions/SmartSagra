import { expect, Page, test, WebSocketRoute } from '@playwright/test';
import { api, login } from '../support/api';
import { session } from '../support/env';

/**
 * Permette di interrompere e ripristinare la connessione in tempo reale
 */
async function controlConnection(page: Page) {
    let online = true;
    const sockets: WebSocketRoute[] = [];

    await page.routeWebSocket(/socket\.io/, (socket) => {
        if(!online) {
            socket.close();
            return;
        }

        socket.connectToServer();
        sockets.push(socket);
    });

    return {
        drop: async () => {
            online = false;
            await Promise.all(sockets.map((socket) => socket.close()));
        },
        restore: () => online = true
    };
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
        await connection.drop();

        const [ { id: categoryId } ] = await api(admin, 'GET', 'category/list');
        const { id } = await api(admin, 'POST', 'plate', { name, price: 3, categoryId });

        // Senza connessione l'evento non arriva
        await page.waitForTimeout(500);
        await expect(page.getByText(name)).toHaveCount(0);

        // Più tentativi di quelli ripetuti da ogni singola richiesta
        await failFirst(page, '**/plate/list', 4);
        connection.restore();
        await expect(page.getByText(name).first()).toBeVisible({ timeout: 15000 });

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
        await connection.drop();

        const { id } = await api(admin, 'POST', 'table', { name, rotated: false, seats: Array(4).fill(null), position: { x: 20, y: 400 }, size: { width: 200, height: 300 }, userIds: [] });

        await failFirst(page, '**/table/list', 1);
        connection.restore();
        await expect(page.getByText(name).first()).toBeVisible({ timeout: 15000 });

        await api(admin, 'DELETE', 'table/' + id);
        await expect(page.getByText(name)).toHaveCount(0);
    });
});
