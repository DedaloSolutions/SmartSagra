import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { item, Session, TestServer } from './support/server';

let server: TestServer;
let customer: Session, other: Session, waiter: Session, otherWaiter: Session, cook: Session;
let pasta: number, water: number;

before(async () => {
    server = await TestServer.start('orders');
    customer = await server.createUser();
    other = await server.createUser();
    waiter = await server.createUser('Waiter');
    otherWaiter = await server.createUser('Waiter');
    cook = await server.createUser('Cook');
    pasta = await server.createPlate('Pasta', 8.5);
    water = await server.createPlate('Acqua', 1);
});

after(() => server?.stop());

/**
 * Crea un ordine e lo porta a un tavolo del cameriere
 */
async function seat(...plates: Array<ReturnType<typeof item>>): Promise<number> {
    const { id } = await server.ok(customer, 'POST', 'order', { plates });
    const tableId = await server.createTable('Tavolo ' + id, 8, [ waiter ]);
    await server.ok(server.admin, 'POST', 'group', { name: 'Gruppo ' + id, color: '#c0392b', ordersId: [ id ], tableId });

    return id;
}

const setStatus = (session: Session, orderId: number, status: string, ...items: Array<[ number, number ]>) =>
    server.request(session, 'PATCH', `order/${orderId}/status`, { status, items: items.map(([ plateId, index ]) => ({ plateId, index })) });

const getStatuses = async (orderId: number, plateId: number): Promise<string[]> =>
    (await server.ok(server.admin, 'GET', 'order/' + orderId)).plates.find(({ id }: { id: number }) => id === plateId).info.map(({ status }: { status: string }) => status);


test('un ordine conserva nome e prezzo anche se il piatto cambia o viene eliminato', async () => {
    const plate = await server.createPlate('Zuppa', 7);
    const { id } = await server.ok(customer, 'POST', 'order', { plates: [ item(plate, 2) ] });

    await server.ok(server.admin, 'PATCH', 'plate/' + plate, { name: 'Zuppa del giorno', price: 9 });
    await server.ok(server.admin, 'DELETE', 'plate/' + plate);

    const [ { name, price, amount } ] = (await server.ok(customer, 'GET', 'order/' + id)).plates;
    assert.deepEqual({ name, price, amount }, { name: 'Zuppa', price: 7, amount: 2 });

    assert.equal((await server.request(customer, 'POST', 'order', { plates: [ item(plate, 1) ] })).status, 400);
});

test('un cliente vede e modifica solo i propri ordini', async () => {
    const { id } = await server.ok(customer, 'POST', 'order', { plates: [ item(pasta, 1) ] });

    assert.equal((await server.request(other, 'GET', 'order/' + id)).status, 404);
    assert.equal((await server.request(other, 'POST', `order/${id}/plates`, { plates: [ item(water, 1) ] })).status, 404);
    assert.ok(!(await server.ok(other, 'GET', 'order/list')).some((order: { id: number }) => order.id === id));
});

test('gli ordini con dati non validi vengono rifiutati', async () => {
    const invalid: unknown[] = [
        [ item(pasta, 0) ],
        [ { ...item(pasta, 2), amount: 3 } ],
        [ item(999999, 1) ],
        [ item(pasta, 1, 'x'.repeat(201)) ],
        'pasta'
    ];

    for(const plates of invalid)
        assert.equal((await server.request(customer, 'POST', 'order', { plates })).status, 400, JSON.stringify(plates).slice(0, 80));
});

test('un piatto esaurito non si può ordinare né aggiungere', async () => {
    const plate = await server.createPlate('Torta', 4);
    const { id } = await server.ok(customer, 'POST', 'order', { plates: [ item(pasta, 1) ] });
    await server.ok(cook, 'PATCH', `plate/${plate}/sold-out`, { soldOut: true });

    assert.equal((await server.request(customer, 'POST', 'order', { plates: [ item(plate, 1) ] })).status, 409);
    assert.equal((await server.request(customer, 'POST', `order/${id}/plates`, { plates: [ item(plate, 1) ] })).status, 409);

    await server.ok(cook, 'PATCH', `plate/${plate}/sold-out`, { soldOut: false });
    assert.equal((await server.request(customer, 'POST', 'order', { plates: [ item(plate, 1) ] })).status, 200);
});

test('lo stato scelto da chi ordina viene ignorato', async () => {
    const { id } = await server.ok(customer, 'POST', 'order', { plates: [ { id: pasta, amount: 1, info: [ { status: 'delivered', notes: '' } ] } ] });

    assert.deepEqual(await getStatuses(id, pasta), [ 'new' ]);
});

test('un piatto passa dal cameriere alla cucina e torna al tavolo', async () => {
    const id = await seat(item(pasta, 2), item(water, 1));

    // Ogni ruolo può fare solo i propri passaggi
    assert.notEqual((await setStatus(cook, id, 'sent', [ pasta, 0 ])).status, 200);
    assert.notEqual((await setStatus(otherWaiter, id, 'sent', [ pasta, 0 ])).status, 200);
    assert.equal((await setStatus(waiter, id, 'sent', [ pasta, 0 ])).status, 200);
    assert.notEqual((await setStatus(waiter, id, 'ready', [ pasta, 0 ])).status, 200);
    assert.notEqual((await setStatus(waiter, id, 'delivered', [ pasta, 0 ])).status, 200);

    // In cucina arriva solo ciò che è stato inviato
    const ticket = (await server.ok(cook, 'GET', 'order/kitchen')).find(({ orderId }: { orderId: number }) => orderId === id);
    assert.equal(ticket.plates.length, 1);

    assert.equal((await setStatus(cook, id, 'ready', [ pasta, 0 ])).status, 200);
    assert.equal((await setStatus(waiter, id, 'delivered', [ pasta, 0 ], [ water, 0 ])).status, 200);

    assert.deepEqual(await getStatuses(id, pasta), [ 'delivered', 'new' ]);
    assert.deepEqual(await getStatuses(id, water), [ 'delivered' ]);
});

test('se un piatto non può cambiare stato, non cambia nessuno', async () => {
    const id = await seat(item(pasta, 2));
    await setStatus(waiter, id, 'sent', [ pasta, 0 ]);

    assert.notEqual((await setStatus(waiter, id, 'sent', [ pasta, 1 ], [ pasta, 0 ])).status, 200);
    assert.deepEqual(await getStatuses(id, pasta), [ 'sent', 'new' ]);
});

test('le modifiche contemporanee non si sovrascrivono', async () => {
    const id = await seat(item(pasta, 6));

    const responses = await Promise.all([ 0, 1, 2, 3, 4, 5 ].map((index) => setStatus(waiter, id, 'sent', [ pasta, index ])));

    assert.deepEqual(responses.map(({ status }) => status), Array(6).fill(200));
    assert.deepEqual(await getStatuses(id, pasta), Array(6).fill('sent'));
});

test('i piatti aggiunti non toccano quelli già in cucina', async () => {
    const id = await seat(item(pasta, 1));
    await setStatus(waiter, id, 'sent', [ pasta, 0 ]);

    await Promise.all([ 1, 2 ].map(() => server.ok(customer, 'POST', `order/${id}/plates`, { plates: [ item(pasta, 1) ] })));

    assert.deepEqual(await getStatuses(id, pasta), [ 'sent', 'new', 'new' ]);
});

test('se il pagamento è obbligatorio, un ordine non pagato non va in cucina', async (context) => {
    await server.updateSettings({ paymentRequired: true });
    context.after(() => server.updateSettings({ paymentRequired: false }));

    const id = await seat(item(pasta, 1));

    assert.notEqual((await setStatus(waiter, id, 'sent', [ pasta, 0 ])).status, 200);
    await server.ok(customer, 'POST', `order/${id}/payments`, { amount: 8.5, outcome: 'success' });
    assert.equal((await setStatus(waiter, id, 'sent', [ pasta, 0 ])).status, 200);
});

test('il coperto esiste dall\'inizio e non è eliminabile', async () => {
    assert.equal((await server.ok(customer, 'GET', 'plate/1')).name, 'Coperto');
    assert.equal((await server.request(server.admin, 'DELETE', 'plate/1')).status, 409);
});

test('un cameriere vede solo i propri tavoli', async () => {
    const own = await server.createTable('Tavolo proprio', 4, [ waiter ]);
    const notOwn = await server.createTable('Tavolo di un altro', 4, [ otherWaiter ]);
    const ids = (await server.ok(waiter, 'GET', 'table/list')).map(({ id }: { id: number }) => id);

    assert.ok(ids.includes(own) && !ids.includes(notOwn));
    assert.equal((await server.request(waiter, 'GET', 'table/' + own)).status, 200);
    assert.equal((await server.request(waiter, 'GET', 'table/' + notOwn)).status, 404);
});

test('gli id mancanti vengono rifiutati senza errori del server', async () => {
    const tableId = await server.createTable('Tavolo dei null', 4);
    const table = { name: 'Nuovo', rotated: false, seats: [ null ], position: { x: 0, y: 0 }, size: { width: 200, height: 300 } };

    const requests: Array<[ string, string, object ]> = [
        [ 'POST', 'group', { name: 'Gruppo', color: '#c0392b', ordersId: [ null ], tableId } ],
        [ 'POST', 'group', { name: 'Gruppo', color: '#c0392b', ordersId: [ 1 ], tableId: null } ],
        [ 'POST', 'order', { plates: [ { ...item(pasta, 1), id: null } ] } ],
        [ 'POST', 'table', { ...table, userIds: [ null ] } ],
        [ 'POST', 'plate', { name: 'Piatto', price: 1, categoryId: null } ]
    ];

    for(const [ method, url, body ] of requests) {
        const { status, body: { message } } = await server.request(server.admin, method, url, body);
        assert.ok(status >= 400 && status < 500, `${method} ${url} ${JSON.stringify(body)}: ${status} ${message}`);
    }
});
