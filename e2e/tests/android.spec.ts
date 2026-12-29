import { AxeBuilder } from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { API_URL, session } from '../support/env';

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

/**
 * Fa credere all'app di essere installata su Android. Le parti native sono sostituite da quelle del browser
 */
async function simulateAndroid(page: Page): Promise<void> {
    await page.addInitScript(() => { (window as any).CapacitorCustomPlatform = { name: 'android', plugins: {} }; });
    await page.route('**/assets/config.json', (route) => route.fulfill({ json: { serverUrl: '' } }));
}

/**
 * Conserva i file condivisi, invece di aprire la finestra del dispositivo
 */
async function captureShares(page: Page): Promise<void> {
    await page.addInitScript(() => {
        navigator.canShare = () => true;
        navigator.share = async (data) => { (window as any).shared = data; };
    });
}

test('l\'app installata chiede il server e lo ricorda', async ({ page }) => {
    await simulateAndroid(page);
    await page.goto('/');

    const address = page.getByLabel('Indirizzo del server');
    const connect = page.getByRole('button', { name: 'Collegati' });

    await expect(connect).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags([ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa' ]).analyze();
    expect(violations).toEqual([]);

    await address.fill('non valido!');
    await connect.click();
    await expect(page.getByRole('alert')).toHaveText('Indirizzo non valido');

    // Un indirizzo che non risponde
    await address.fill('localhost:1');
    await connect.click();
    await expect(page.getByRole('alert')).toContainText('Server non trovato');

    await address.fill(API_URL.replace('http://', ''));
    await connect.click();
    await expect(page.getByLabel('Password')).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Password')).toBeVisible();

    await page.getByRole('button', { name: 'Cambia server' }).click();
    await expect(address).toHaveValue(API_URL);
    await page.getByRole('button', { name: 'Annulla' }).click();
    await expect(page.getByLabel('Password')).toBeVisible();
});

test('nel browser il server non viene chiesto', async ({ page }) => {
    await page.goto('/login');

    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cambia server' })).toBeHidden();
});

test.describe('ricevuta da telefono', () => {
    test.use({ storageState: session('Cashier') });

    test('viene condivisa in PDF', async ({ page }, testInfo) => {
        await captureShares(page);
        await page.goto('/home/payments');

        const share = page.getByRole('button', { name: 'Condividi ricevuta' }).first();
        await expect(share).toBeVisible();
        await share.click();
        await page.waitForFunction(() => (window as any).shared != undefined);

        const { name, type, bytes } = await page.evaluate(async () => {
            const [ file ]: File[] = (window as any).shared.files;

            return { name: file.name, type: file.type, bytes: Array.from(new Uint8Array(await file.arrayBuffer())) };
        });
        const pdf = Buffer.from(bytes);
        await testInfo.attach('ricevuta', { body: pdf, contentType: 'application/pdf' });

        expect(name).toMatch(/^Ricevuta-SmartSagra-\d+\.pdf$/);
        expect(type).toBe('application/pdf');
        expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
        expect(pdf.toString('latin1')).toContain('Ricevuta non fiscale');
    });
});
