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

test.describe('cliente', () => {
    test.use({ storageState: session('User') });

    test('il menu si aggiorna dopo una riconnessione', async ({ page }) => {
        const admin = await login('Administrator');
        const connection = await controlConnection(page);

        await page.goto('/home');
        await expect(page.getByText('Lasagne')).toBeVisible();
        await page.waitForTimeout(500);
        await connection.drop();

        const [ { id: categoryId } ] = await api(admin, 'GET', 'category/list');
        const { id } = await api(admin, 'POST', 'plate', { name: 'Piatto aggiunto offline', price: 3, categoryId });

        // Senza connessione l'evento non arriva
        await page.waitForTimeout(500);
        await expect(page.getByText('Piatto aggiunto offline')).toHaveCount(0);

        connection.restore();
        await expect(page.getByText('Piatto aggiunto offline').first()).toBeVisible({ timeout: 15000 });

        await api(admin, 'DELETE', 'plate/' + id);
        await expect(page.getByText('Piatto aggiunto offline')).toHaveCount(0);
    });
});

test.describe('accoglienza', () => {
    test.use({ storageState: session('Receptionist'), viewport: { width: 390, height: 844 } });

    test('i tavoli si aggiornano dopo una riconnessione', async ({ page }) => {
        const admin = await login('Administrator');
        const connection = await controlConnection(page);

        await page.goto('/home/tables');
        await expect(page.getByText('Tavolo 1').first()).toBeVisible();
        await page.waitForTimeout(500);
        await connection.drop();

        const { id } = await api(admin, 'POST', 'table', { name: 'Tavolo offline', rotated: false, seats: Array(4).fill(null), position: { x: 20, y: 400 }, size: { width: 200, height: 300 }, userIds: [] });

        connection.restore();
        await expect(page.getByText('Tavolo offline').first()).toBeVisible({ timeout: 15000 });

        await api(admin, 'DELETE', 'table/' + id);
        await expect(page.getByText('Tavolo offline')).toHaveCount(0);
    });
});
