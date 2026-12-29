import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PASSWORD, TestServer } from './support/server';

let server: TestServer;

before(async () => {
    server = await TestServer.start('sessions');
});

after(() => server?.stop());

const login = (email: string, password: string) => server.request(undefined, 'POST', 'user/login', { email, password });


test('una sessione inutilizzata scade', async () => {
    const user = await server.createUser();
    await server.db.query('UPDATE `session` SET `lastUsedAt` = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 HOUR) WHERE `userId` = ?', [ user.id ]);

    assert.equal((await server.request(user, 'GET', 'settings')).status, 401);
});

test('dopo dieci password sbagliate l\'account si blocca, ma non gli altri', async () => {
    const user = await server.createUser();
    const other = await server.createUser();

    for(let i = 0; i < 10; i++)
        assert.equal((await login(user.email, 'Sbagliata1!')).status, 401);

    assert.equal((await login(user.email, PASSWORD)).status, 429);
    assert.equal((await login(other.email, PASSWORD)).status, 200);
});

test('il cambio della password richiede quella attuale e rispetta le regole', async () => {
    const user = await server.createUser();
    const change = (currentPassword: string, newPassword: string) => server.request(user, 'PATCH', 'user/password', { currentPassword, newPassword });

    assert.ok((await change('Sbagliata1!', 'NuovaSagra1!')).status >= 400);

    for(const password of [ 'Corta1!', 'tutteminuscole1!', 'TUTTEMAIUSCOLE1!', 'SenzaNumeri!', 'SenzaSimboli1', PASSWORD ])
        assert.ok((await change(PASSWORD, password)).status >= 400, password);

    assert.ok((await change(PASSWORD, 'NuovaSagra1!')).status < 300);
    assert.equal((await login(user.email, PASSWORD)).status, 401);
    assert.equal((await login(user.email, 'NuovaSagra1!')).status, 200);
});

test('la risposta agli utenti non contiene dati riservati', async () => {
    const text = JSON.stringify(await server.ok(server.admin, 'GET', 'user/list'));

    assert.doesNotMatch(text, /password|recover|token/i);
});

test('la connessione in tempo reale distingue una sessione non valida da un errore momentaneo', async () => {
    const user = await server.createUser();

    assert.deepEqual(await server.connect(user), { closed: false, messages: [ '0{', '40' ] });

    // Sessione non valida: l'app non deve riprovare
    assert.ok((await server.connect({ ...user, refreshToken: 'inesistente' })).messages.includes('41'));

    // Database non disponibile: la connessione si chiude, ma l'app può riconnettersi
    await server.db.query('RENAME TABLE `session` TO `session_offline`');
    const result = await server.connect(user).finally(() => server.db.query('RENAME TABLE `session_offline` TO `session`'));
    assert.equal(result.closed, true);
    assert.ok(!result.messages.includes('41'));

    assert.equal((await server.connect(user)).closed, false);
});
