import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { item, Response, Session, TestServer } from './support/server';

let server: TestServer;
let customer: Session, waiter: Session, otherWaiter: Session, cook: Session, cashier: Session, otherCashier: Session;
let chicken: number, sausage: number, grill: number, water: number;

before(async () => {
    server = await TestServer.start('replacements');
    customer = await server.createUser();
    waiter = await server.createUser('Waiter');
    otherWaiter = await server.createUser('Waiter');
    cook = await server.createUser('Cook');
    cashier = await server.createUser('Cashier');
    otherCashier = await server.createUser('Cashier');
    chicken = await server.createPlate('Galletto', 11.1);
    sausage = await server.createPlate('Salsiccia', 7.05);
    grill = await server.createPlate('Grigliata', 14.35);
    water = await server.createPlate('Acqua', 1);
});

after(() => server?.stop());

type Method = 'cash' | 'online' | undefined;

/**
 * Porta a un tavolo un ordine, eventualmente già pagato, in cui la cucina ha finito la prima porzione
 */
async function createOrder(method: Method, plateId: number = chicken, amount: number = 1): Promise<{ id: number, groupId: number }> {
    const { id, plates } = await server.ok(customer, 'POST', 'order', { plates: [ item(plateId, amount) ] });
    const total = plates.reduce((acc: number, { amount, price }: { amount: number, price: number }) => acc + Math.round(amount * price * 100), 0) / 100;

    if(method === 'cash')
        await server.ok(cashier, 'POST', `order/${id}/payments`, { amount: total, received: 100 });
    else if(method === 'online')
        await server.ok(customer, 'POST', `order/${id}/payments`, { amount: total, outcome: 'success' });

    const tableId = await server.createTable('Tavolo ' + id, 8, [ waiter ]);
    const { id: groupId } = await server.ok(server.admin, 'POST', 'group', { name: 'Gruppo ' + id, color: '#c0392b', ordersId: [ id ], tableId });

    await server.ok(waiter, 'PATCH', `order/${id}/status`, { status: 'sent', items: Array.from({ length: amount }, (_, index) => ({ plateId, index })) });
    await setFinished(id, plateId);

    return { id, groupId };
}

const setFinished = (id: number, plateId: number, index: number = 0) => server.ok(cook, 'PATCH', `order/${id}/status`, { status: 'unavailable', items: [ { plateId, index } ] });

const replace = (id: number, plateId: number, replacementId: number | null, session: Session = waiter): Promise<Response> =>
    server.request(session, 'POST', `order/${id}/replace`, { plateId, index: 0, replacementId });

const refund = (id: number, amount: number, session: Session = cashier) => server.request(session, 'POST', `order/${id}/refund`, { amount });

const getOrder = (id: number) => server.ok(server.admin, 'GET', 'order/' + id);
const getAmounts = async (id: number): Promise<number[]> => (await server.ok(server.admin, 'GET', `order/${id}/payments`)).map(({ amount }: { amount: number }) => amount);
const getRefund = async (id: number) => (await server.ok(cashier, 'GET', 'payment/refunds')).find(({ orderId }: { orderId: number }) => orderId === id);


test('una porzione finita esce dalla cucina e il sostituto ci arriva subito', async () => {
    const { id } = await createOrder('cash', chicken, 2);
    const getTicket = async () => (await server.ok(cook, 'GET', 'order/kitchen')).find(({ orderId }: { orderId: number }) => orderId === id).plates.map(({ name }: { name: string }) => name);

    assert.deepEqual(await getTicket(), [ 'Galletto' ]);
    assert.equal((await replace(id, chicken, grill)).status, 200);
    assert.deepEqual((await getTicket()).sort(), [ 'Galletto', 'Grigliata' ]);

    const { plates, changes } = await getOrder(id);
    assert.deepEqual(plates.map(({ id, amount, info }: any) => [ id, amount, info.length ]).sort(), [ [ chicken, 1, 1 ], [ grill, 1, 1 ] ].sort());
    assert.deepEqual(changes, [ { name: 'Galletto', replacement: 'Grigliata' } ]);
});

test('solo il cameriere del tavolo sostituisce, e solo le porzioni finite', async () => {
    const { id } = await createOrder('cash', chicken, 1);

    assert.equal((await replace(id, chicken, sausage, otherWaiter)).status, 404);
    assert.equal((await replace(id, chicken, 1)).status, 400);
    assert.equal((await replace(id, chicken, 999999)).status, 404);
    assert.equal((await replace(id, sausage, grill)).status, 400);

    // Due richieste insieme sostituiscono una porzione sola
    const responses = await Promise.all([ replace(id, chicken, sausage), replace(id, chicken, sausage) ]);
    assert.equal(responses.filter(({ status }) => status === 200).length, 1);

    // Il sostituto è in preparazione
    assert.equal((await replace(id, sausage, grill)).status, 409);
});

test('se l\'ordine non è pagato, cambia solo il totale', async () => {
    const { id } = await createOrder(undefined);
    const { body } = await replace(id, chicken, grill);

    assert.deepEqual([ body.refunded, body.credit ], [ 0, 0 ]);
    assert.equal((await server.request(cashier, 'POST', `order/${id}/payments`, { amount: 14.35, received: 20 })).status, 200);
});

test('un sostituto più caro lo offre la sagra', async () => {
    const { id } = await createOrder('cash');
    const { body } = await replace(id, chicken, grill);

    assert.deepEqual([ body.refunded, body.credit ], [ 0, 0 ]);
    assert.equal(body.order.plates[0].info[0].offered, 3.25);
    assert.equal((await server.request(cashier, 'POST', `order/${id}/payments`, { amount: 3.25, received: 5 })).status, 409);

    // Se finisce anche il sostituto, conta quello che il cliente ha pagato davvero
    await setFinished(id, grill);
    assert.equal((await replace(id, grill, sausage)).body.credit, 4.05);
});

test('chi ha pagato online viene rimborsato subito', async () => {
    const { id } = await createOrder('online');
    const { body } = await replace(id, chicken, sausage);

    assert.deepEqual([ body.refunded, body.credit ], [ 4.05, 0 ]);
    assert.deepEqual(await getAmounts(id), [ 11.1, -4.05 ]);
    assert.equal(await getRefund(id), undefined);

    // Il cliente ha già ricevuto una parte dell'importo
    const [ payment, { id: refundId } ] = await server.ok(server.admin, 'GET', `order/${id}/payments`);
    assert.equal((await server.request(server.admin, 'POST', `payment/${payment.id}/cancel`)).status, 409);
    assert.equal((await server.request(server.admin, 'POST', `payment/${refundId}/cancel`)).status, 409);
    assert.equal((await getOrder(id)).paid, 7.05);
});

test('chi ha pagato in contanti ritira il rimborso in cassa, una volta sola', async () => {
    const { id, groupId } = await createOrder('cash');

    // Finché la porzione non è sostituita, il tavolo non si può liberare
    assert.equal((await server.request(waiter, 'DELETE', 'group/' + groupId)).status, 409);
    assert.equal((await replace(id, chicken, sausage)).body.credit, 4.05);
    assert.equal((await server.request(waiter, 'DELETE', 'group/' + groupId)).status, 204);

    // Il rimborso resta anche a tavolo liberato, e si cerca in più modi
    const { amount, changes, group } = await getRefund(id);
    assert.deepEqual([ amount, changes, group ], [ 4.05, [ { name: 'Galletto', replacement: 'Salsiccia' } ], 'Gruppo ' + id ]);

    for(const [ q, found ] of [ [ id.toString(), true ], [ 'gruppo ' + id, true ], [ 'TAVOLO ' + id, true ], [ 'nessuno', false ] ] as const) {
        const refunds = await server.ok(cashier, 'GET', 'payment/refunds?q=' + encodeURIComponent(q));
        assert.equal(refunds.some(({ orderId }: { orderId: number }) => orderId === id), found, q);
    }

    const { cash } = await server.ok(cashier, 'GET', 'payment/today');
    assert.equal((await refund(id, 5)).status, 409);

    const responses = await Promise.all([ refund(id, 4.05), refund(id, 4.05, otherCashier) ]);
    assert.deepEqual(responses.map(({ status }) => status).sort(), [ 200, 409 ]);
    assert.deepEqual(await getAmounts(id), [ 11.1, -4.05 ]);
    assert.equal(await getRefund(id), undefined);

    // I contanti restituiti escono dalla cassa di chi li ha consegnati
    const first = (responses[0].status === 200);
    assert.equal((await server.ok(cashier, 'GET', 'payment/today')).cash, Math.round((cash - (first ? 4.05 : 0)) * 100) / 100);

    // Un rimborso segnato per errore torna da ritirare
    const [ payment, { id: refundId } ] = await server.ok(server.admin, 'GET', `order/${id}/payments`);
    assert.equal((await server.request(cashier, 'POST', `payment/${payment.id}/cancel`)).status, 409);
    assert.equal((await server.request(first ? cashier : otherCashier, 'POST', `payment/${refundId}/cancel`)).status, 204);
    assert.equal((await getRefund(id)).amount, 4.05);
});

test('togliendo l\'unico piatto si rimborsa tutto', async () => {
    const { id } = await createOrder('cash');

    assert.equal((await replace(id, chicken, null)).body.credit, 11.1);
    assert.deepEqual((await getOrder(id)).plates, []);
    assert.deepEqual((await getRefund(id)).changes, [ { name: 'Galletto', replacement: null } ]);
    assert.equal((await refund(id, 11.1)).status, 200);
});

test('i piatti aggiunti riducono il rimborso', async () => {
    const { id } = await createOrder('cash');
    await replace(id, chicken, sausage);

    await server.ok(customer, 'POST', `order/${id}/plates`, { plates: [ item(water, 1) ] });
    assert.equal((await getRefund(id)).amount, 3.05);

    await server.ok(customer, 'POST', `order/${id}/plates`, { plates: [ item(water, 4) ] });
    assert.equal(await getRefund(id), undefined);

    // Resta da pagare solo la differenza
    assert.equal((await server.request(cashier, 'POST', `order/${id}/payments`, { amount: 0.95, received: 1 })).status, 200);
});

test('una porzione non ancora inviata si sostituisce solo se il piatto è esaurito', async () => {
    const plateId = await server.createPlate('Trippa', 8);
    const { id } = await createOrder(undefined);
    await server.ok(customer, 'POST', `order/${id}/plates`, { plates: [ item(plateId, 1) ] });

    assert.equal((await replace(id, plateId, sausage)).status, 409);
    await server.ok(cook, 'PATCH', `plate/${plateId}/sold-out`, { soldOut: true });
    assert.equal((await replace(id, chicken, plateId)).status, 409);
    assert.equal((await replace(id, plateId, sausage)).status, 200);

    // Il pagamento può essere obbligatorio, quindi l'invio resta al cameriere
    assert.equal((await getOrder(id)).plates.find(({ id }: { id: number }) => id === sausage).info[0].status, 'new');
});

test('il riepilogo separa rimborsi, crediti e differenze offerte', async () => {
    const today = new Date().toLocaleDateString('sv');
    const get = () => server.ok(server.admin, 'GET', `report?from=${today}&to=${today}`);
    const before = await get();

    await replace((await createOrder('online')).id, chicken, sausage);
    await replace((await createOrder('cash')).id, chicken, sausage);
    await replace((await createOrder('cash')).id, chicken, grill);
    await replace((await createOrder(undefined)).id, chicken, sausage);

    const report = await get();
    const diff = (get: (current: any) => number) => Math.round((get(report) - get(before)) * 100) / 100;

    assert.equal(diff(({ revenue }) => revenue.total), 29.25);
    assert.equal(diff(({ revenue }) => revenue.count), 3);
    assert.deepEqual([ diff(({ refunds }) => refunds.count), diff(({ refunds }) => refunds.amount), diff(({ refunds }) => refunds.pending) ], [ 1, 4.05, 4.05 ]);
    assert.deepEqual([ diff(({ orders }) => orders.offered), diff(({ orders }) => orders.due), diff(({ orders }) => orders.total) ], [ 3.25, 7.05, 32.25 ]);
});
