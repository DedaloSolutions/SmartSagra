import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PLACE_ID } from '../src/common/place';
import { ACCOUNTS, MENU, PASSWORD } from '../src/demo/data';
import { TestServer } from './support/server';

let server: TestServer;

before(async () => {
    server = await TestServer.start('demo', { DEMO: 'true', ADMIN_EMAIL: '', ADMIN_PASSWORD: '' }, PASSWORD);
});

after(() => server?.stop());


test('ogni accesso rapido funziona e ha il proprio ruolo', async () => {
    const { accounts } = await server.ok(undefined, 'GET', 'demo');
    assert.equal(accounts.length, ACCOUNTS.length);

    for(const { role, email, password } of accounts)
        assert.equal((await server.ok(await server.login(email, password), 'GET', 'user')).role, role);
});

test('la sagra di esempio è in corso, con dati coerenti', async () => {
    const [ plates, tables, tickets, bookings ] = await Promise.all([ 'plate/list', 'table/list', 'order/kitchen', 'booking/list' ].map((url) => server.ok(server.admin, 'GET', url)));

    assert.equal(plates.length, Object.values(MENU).flat().length + 1);
    assert.ok(tables.filter(({ groups }: { groups: unknown[] }) => groups.length > 0).length >= 3);
    assert.ok(tickets.length >= 3);
    assert.ok(Array.isArray(bookings));

    // Ogni piatto, tranne il coperto, ha la propria immagine
    for(const { id } of plates.filter(({ id }: { id: number }) => id !== PLACE_ID))
        assert.equal((await server.request(server.admin, 'GET', `plate/${id}/picture`)).status, 200);

    // Il pagato di ogni ordine corrisponde ai suoi pagamenti
    const [ [ { wrong } ] ] = await server.db.query('SELECT COUNT(*) AS `wrong` FROM `order` o WHERE o.`paid` <> COALESCE((SELECT SUM(p.`amount`) FROM `payment` p WHERE p.`orderId` = o.`id`), 0)') as any;
    assert.equal(Number(wrong), 0);

    // Nessun ordine nel futuro
    const [ [ { future } ] ] = await server.db.query('SELECT COUNT(*) AS `future` FROM `order` WHERE `createdAt` > DATE_ADD(UTC_TIMESTAMP(), INTERVAL 1 MINUTE)') as any;
    assert.equal(Number(future), 0);
});
