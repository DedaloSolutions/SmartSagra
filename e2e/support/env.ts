export const API_URL: string = 'http://localhost:8090';
export const APP_URL: string = 'http://localhost:4290';

export const PASSWORD: string = 'SagraProva1!';

export type Role = 'User' | 'Cashier' | 'Receptionist' | 'Waiter' | 'Cook' | 'Administrator';

export const EMAILS: { [role in Role]: string } = {
    User: 'cliente@example.com',
    Cashier: 'cassa@example.com',
    Receptionist: 'accoglienza@example.com',
    Waiter: 'cameriere@example.com',
    Cook: 'cucina@example.com',
    Administrator: 'admin@example.com'
};

/**
 * File con la sessione di un ruolo, creato da setup.ts
 */
export const session = (role: Role): string => `.data/${role}.json`;

/**
 * Contenuto del browser di un utente già entrato
 */
export const getStorageState = (data: { uuid: string, refreshToken: string }) => ({
    cookies: [],
    origins: [ {
        origin: APP_URL,
        localStorage: [ 'uuid', 'refreshToken' ].map((name) => ({ name: 'CapacitorStorage.' + name, value: JSON.stringify(data[name as keyof typeof data]) }))
    } ]
});
