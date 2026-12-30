import { defineConfig } from '@playwright/test';
import { API_URL, APP_URL } from './support/env';

export default defineConfig({
    testDir: './tests',
    fullyParallel: true,
    workers: 6,
    timeout: 60000,
    // I computer dei controlli automatici sono più lenti
    expect: { timeout: 15000 },
    reporter: 'list',

    use: {
        baseURL: APP_URL,
        // Uso il Chrome installato, senza scaricare altri browser
        channel: 'chrome',
        locale: 'it-IT',
        screenshot: 'only-on-failure'
    },

    projects: [
        { name: 'setup', testMatch: 'setup.ts' },
        { name: 'app', testMatch: '*.spec.ts', testIgnore: [ 'bookings-off.spec.ts', 'menu.spec.ts' ], dependencies: [ 'setup' ] },
        // Cambiano un'impostazione e il menu, usati da tutte le altre prove
        { name: 'impostazioni', testMatch: [ 'bookings-off.spec.ts', 'menu.spec.ts' ], dependencies: [ 'app' ] }
    ],

    webServer: [
        { command: 'node support/backend.mjs', url: API_URL + '/settings', reuseExistingServer: false, ignoreHTTPSErrors: true, gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 } },
        { command: 'node support/frontend.mjs', url: APP_URL, reuseExistingServer: false }
    ]
});
