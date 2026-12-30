import { expect, test } from '@playwright/test';
import { session } from '../support/env';
import { openPage, PAGES } from '../support/pages';

// Ogni formato viene provato in verticale e in orizzontale
const SIZES: Array<[ number, number ]> = [ [ 360, 740 ], [ 390, 844 ], [ 768, 1024 ], [ 1024, 1366 ], [ 900, 1440 ], [ 1080, 1920 ] ];

const MIN_TARGET: number = 44;

/**
 * Cerca gli elementi che escono dallo schermo e i comandi troppo piccoli da toccare
 */
function findProblems(minTarget: number): string[] {
    const problems: string[] = [];
    const describe = (element: Element) => `${element.tagName.toLowerCase()}.${element.className} "${(element.textContent ?? '').trim().slice(0, 30)}"`;

    // Un contenuto può uscire dallo schermo solo se si trova in un'area che scorre
    const isScrollable = (element: Element): boolean => {
        for(let parent = element.parentElement; parent != null; parent = parent.parentElement)
            if([ 'auto', 'scroll' ].includes(getComputedStyle(parent).overflowX) && parent.scrollWidth > parent.clientWidth)
                return true;

        return false;
    };

    for(const element of document.querySelectorAll('app-root *')) {
        const { left, right, width, height } = element.getBoundingClientRect();

        if(width === 0 || height === 0 || !element.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || element.closest('.ion-page-hidden, ion-menu:not(.show-menu):not(.menu-pane-visible)') != null)
            continue;

        if((left < -1 || right > innerWidth + 1) && !isScrollable(element))
            problems.push(`fuori dallo schermo: ${describe(element)}`);

        // Una casella si tocca anche sulla sua etichetta
        const target = element.matches('input[type="checkbox"]') ? (element.closest('label') ?? element).getBoundingClientRect().height : height;

        // I link dentro un testo seguono l'altezza della riga
        if(element.matches('button, ion-button, input, select, nav a') && getComputedStyle(element).pointerEvents !== 'none' && Math.round(target) < minTarget)
            problems.push(`alto ${Math.round(target)} px: ${describe(element)}`);
    }

    if(document.documentElement.scrollWidth > innerWidth)
        problems.push('la pagina scorre in orizzontale');

    return [ ...new Set(problems) ];
}

for(const current of PAGES)
    test.describe(current.name, () => {
        test.use({ storageState: (current.role == undefined) ? undefined : session(current.role) });

        test('si adatta a ogni schermo', async ({ page }) => {
            await openPage(page, current);

            const problems: { [size: string]: string[] } = {};

            for(const [ short, long ] of SIZES)
                for(const [ width, height ] of [ [ short, long ], [ long, short ] ]) {
                    await page.setViewportSize({ width, height });
                    await page.waitForTimeout(350);

                    const found = await page.evaluate(findProblems, MIN_TARGET);

                    if(found.length > 0)
                        problems[`${width}x${height}`] = found.slice(0, 5);
                }

            expect(problems).toEqual({});
        });
    });
