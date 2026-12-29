import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { session } from '../support/env';
import { openPage, PAGES } from '../support/pages';

for(const colorScheme of [ 'light', 'dark' ] as const)
    for(const current of PAGES)
        test.describe(`${current.name}, tema ${colorScheme === 'light' ? 'chiaro' : 'scuro'}`, () => {
            test.use({ colorScheme, storageState: (current.role == undefined) ? undefined : session(current.role) });

            // Comprende il contrasto dei testi, i nomi dei comandi e lo zoom della pagina
            test('rispetta le regole WCAG AA', async ({ page }) => {
                await openPage(page, current);

                // Su telefono e su desktop cambia la navigazione
                for(const [ width, height ] of [ [ 390, 844 ], [ 1440, 900 ] ]) {
                    await page.setViewportSize({ width, height });
                    await page.waitForTimeout(350);

                    const { violations } = await new AxeBuilder({ page }).withTags([ 'wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa' ]).analyze();

                    expect(violations.map(({ id, nodes }) => ({ id, nodes: nodes.slice(0, 10).map(({ html, any }) => `${html.slice(0, 160)} → ${any[0]?.message ?? ''}`) })), `${width}x${height}`).toEqual([]);
                }
            });
        });
