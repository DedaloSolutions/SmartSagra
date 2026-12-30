import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { Role, Session, TestServer } from './support/server';

const ROLES: Role[] = [ 'User', 'Cashier', 'Receptionist', 'Waiter', 'Cook', 'Administrator' ];
const STAFF: Role[] = [ 'Receptionist', 'Administrator' ];

// Ruoli ammessi da ogni richiesta. L'elenco è scritto a mano, così una modifica per errore ai permessi viene notata
const RULES: { [route: string]: Role[] } = {
    'GET /booking/shifts': [ 'User', ...STAFF ],
    'GET /booking/mine': [ 'User' ],
    'GET /booking/list': STAFF,
    'GET /booking/upcoming': [ 'Administrator' ],
    'POST /booking/': [ 'User', ...STAFF ],
    'PATCH /booking/:id': STAFF,
    'POST /booking/:id/cancel': [ 'User', ...STAFF ],
    'GET /booking/:id/orders': STAFF,
    'POST /booking/:id/arrive': STAFF,

    'GET /category/list': [ 'User', 'Cashier', 'Administrator' ],
    'GET /category/list/:page': [ 'User', 'Cashier', 'Administrator' ],
    'GET /category/:id': [ 'Administrator' ],
    'POST /category/': [ 'Administrator' ],
    'PATCH /category/order': [ 'Administrator' ],
    'PATCH /category/:id': [ 'Administrator' ],
    'DELETE /category/:id': [ 'Administrator' ],

    'POST /group/': STAFF,
    'PATCH /group/:id': [ 'Waiter', 'Administrator' ],
    'DELETE /group/:id': [ 'Waiter', 'Administrator' ],

    'GET /order/list': [ 'User' ],
    'GET /order/list/:page': [ 'User' ],
    'GET /order/kitchen': [ 'Cook', 'Administrator' ],
    'GET /order/:id': [ 'User', 'Cashier', 'Receptionist', 'Administrator' ],
    'GET /order/:id/payments': [ 'User', 'Cashier', 'Administrator' ],
    'POST /order/:id/payments': [ 'User', 'Cashier', 'Administrator' ],
    'POST /order/': [ 'User', 'Cashier', 'Administrator' ],
    'PATCH /order/:id': [ 'Waiter', 'Administrator' ],
    'POST /order/:id/plates': [ 'User' ],
    'PATCH /order/:id/notes': [ 'Waiter', 'Administrator' ],
    'PATCH /order/:id/status': [ 'Waiter', 'Cook', 'Administrator' ],

    'POST /order/:id/replace': [ 'Waiter', 'Administrator' ],
    'POST /order/:id/refund': [ 'Cashier', 'Administrator' ],

    'GET /payment/refunds': [ 'Cashier', 'Administrator' ],
    'GET /payment/list/:page': [ 'Cashier', 'Administrator' ],
    'GET /payment/today': [ 'Cashier', 'Administrator' ],
    'POST /payment/:id/cancel': [ 'Cashier', 'Administrator' ],

    'GET /plate/list': ROLES,
    'GET /plate/list/:page': ROLES,
    'GET /plate/:id': ROLES,
    'GET /plate/:id/picture': ROLES,
    'POST /plate/': [ 'Administrator' ],
    'PATCH /plate/order': [ 'Administrator' ],
    'PATCH /plate/:id': [ 'Administrator' ],
    'PATCH /plate/:id/sold-out': [ 'Cook', 'Administrator' ],
    'DELETE /plate/:id': [ 'Administrator' ],

    'GET /report/': [ 'Administrator' ],

    'GET /settings/': ROLES,
    'PATCH /settings/': [ 'Administrator' ],

    'GET /table/list': [ 'Receptionist', 'Waiter', 'Administrator' ],
    'GET /table/list/:page': [ 'Receptionist', 'Waiter', 'Administrator' ],
    'GET /table/:id': [ 'Receptionist', 'Waiter', 'Administrator' ],
    'POST /table/': [ 'Administrator' ],
    'PATCH /table/:id': [ 'Waiter', 'Administrator' ],
    'DELETE /table/:id': [ 'Administrator' ],

    'GET /user/list': [ 'Administrator' ],
    'GET /user/list/:page': [ 'Administrator' ],
    'GET /user/': ROLES,
    'GET /user/picture': ROLES,
    'GET /user/:id': [ 'Administrator' ],
    'GET /user/:id/picture': ROLES,
    'PATCH /user/password': ROLES,
    'PATCH /user/:id/password': [ 'Administrator' ],
    'PATCH /user/:id': [ 'Administrator' ],
    'PATCH /user/': ROLES,
    'DELETE /user/:id': [ 'Administrator' ]
};

// Accesso, registrazione e recupero della password sono pubblici o usano un altro token
const EXCLUDED: string[] = [ 'POST /user/login', 'POST /user/accessToken', 'POST /user/logout', 'POST /user/', 'POST /user/check-recover', 'POST /user/recover-password', 'POST /user/reset-password', 'GET /demo/' ];

const DENIED: string = "You don't have the rights to access this endpoint";

let server: TestServer;
const sessions = {} as { [role in Role]: Session };

before(async () => {
    server = await TestServer.start('permissions');

    for(const role of ROLES)
        sessions[role] = (role === 'Administrator') ? server.admin : await server.createUser(role);
});

after(() => server?.stop());

test('ogni richiesta del backend ha una regola', () => {
    const folder = path.join(__dirname, '..', 'src', 'routes');

    const routes = readdirSync(folder).filter((file) => file.endsWith('.routes.ts')).flatMap((file) =>
        [ ...readFileSync(path.join(folder, file), 'utf-8').matchAll(/^router\.(\w+)\('([^']+)'/gm) ].map(([ , method, url ]) => `${method.toUpperCase()} /${file.replace('.routes.ts', '')}${url}`)
    );

    assert.deepEqual(routes.filter((route) => !EXCLUDED.includes(route)).sort(), Object.keys(RULES).sort());
});

for(const [ route, allowed ] of Object.entries(RULES))
    test(route, async () => {
        // Con un id inesistente e senza contenuto, anche chi ha il permesso non modifica nulla
        const [ method, url ] = route.replace(':id', '999999').replace(':page', '0').split(' /');
        const body = [ 'GET', 'DELETE' ].includes(method) ? undefined : {};

        for(const role of ROLES) {
            const { status, body: { message } } = await server.request(sessions[role], method, url, body);
            const denied = (status === 401 && message === DENIED);

            assert.equal(denied, !allowed.includes(role), `${role}: ${status} ${message}`);
            assert.notEqual(status, 500, `${role}: errore del server`);
        }

        assert.ok([ 400, 401 ].includes((await server.request(undefined, method, url, body)).status), 'senza accesso');
    });

test('un cliente non può registrarsi con un ruolo dello staff', async () => {
    const user = { name: 'Furbo', surname: 'Prova', email: 'furbo@example.com', password: 'SagraProva1!', role: 'Administrator' };

    assert.equal((await server.request(undefined, 'POST', 'user', user)).status, 400);
    assert.equal((await server.request(sessions.User, 'POST', 'user', user)).status, 400);
});

test('un utente non può cambiare il proprio ruolo', async () => {
    const { status } = await server.request(sessions.User, 'PATCH', 'user', { role: 'Administrator' });

    assert.ok(status >= 400);
    assert.equal((await server.ok(sessions.User, 'GET', 'user')).role, 'User');
});

test('la sessione di un utente eliminato non è più valida', async () => {
    const waiter = await server.createUser('Waiter');

    assert.equal((await server.request(waiter, 'GET', 'settings')).status, 200);
    await server.ok(server.admin, 'DELETE', 'user/' + waiter.id);
    assert.equal((await server.request(waiter, 'GET', 'settings')).status, 401);
});

test('fuori dalla demo nessuna credenziale viene mostrata', async () => {
    assert.deepEqual(await server.ok(undefined, 'GET', 'demo'), { accounts: [] });
});
