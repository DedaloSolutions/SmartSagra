import { defineConfig } from '@playwright/test';

// La demo per GitHub Pages, compilata con "npm run build" nella cartella pages
export default defineConfig({
    testDir: './pages',
    fullyParallel: true,
    workers: 3,
    timeout: 60000,
    expect: { timeout: 15000 },
    reporter: 'list',

    use: {
        baseURL: 'http://localhost:8301/SmartSagra/',
        channel: 'chrome',
        locale: 'it-IT',
        screenshot: 'only-on-failure'
    },

    webServer: { command: 'node ../pages/serve.mjs', env: { PORT: '8301' }, url: 'http://localhost:8301/SmartSagra/', reuseExistingServer: false }
});
