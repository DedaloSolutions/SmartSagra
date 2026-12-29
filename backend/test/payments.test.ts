import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { item, Session, TestServer } from './support/server';

let server: TestServer;
let customer: Session, other: Session, cashier: Session, otherCashier: Session;
let pasta: number, water: number;

before(async () => {
    server = await TestServer.start('payments');
    customer = await server.createUser();
    other = await server.createUser();
    cashier = await server.createUser('Cashier');
    otherCashier = await server.createUser('Cashier');
    // Importi che con i numeri decimali perderebbero precisione
    pasta = await server.createPlate('Pasta', 8.1);
    water = await server.createPlate('Acqua', 1.15);
});

after(() => server?.stop());

const TOTAL: number = 26.6; // 3 × 8,10 + 2 × 1,15

const createOrder = async (): Promise<number> => (await server.ok(customer, 'POST', 'order', { plates: [ item(pasta, 3), item(water, 2) ] })).id;
const pay = (session: Session, orderId: number, body: object) => server.request(session, 'POST', `order/${orderId}/payments`, body);
const getPaid = async (orderId: number): Promise<number> => (await server.ok(server.admin, 'GET', 'order/' + orderId)).paid;
const getPayments = (orderId: number) => server.ok(server.admin, 'GET', `order/${orderId}/payments`);


test('la cassa registra ordine e incasso insieme', async () => {
    const { id, paid } = await server.ok(cashier, 'POST', 'order', { plates: [ item(pasta, 3), item(water, 2) ], payment: { amount: TOTAL, received: 50 } });

    assert.equal(paid, TOTAL);

    const [ payment ] = await getPayments(id);
    assert.deepEqual([ payment.method, payment.amount, payment.received, payment.cashier.id ], [ 'cash', TOTAL, 50, cashier.id ]);
});

test('se l\'incasso non è valido, non resta nemmeno l\'ordine', async () => {
    const count = async () => (await server.db.query('SELECT COUNT(*) AS `count` FROM `order`') as any)[0][0].count;
    const before = await count();

    assert.equal((await server.request(cashier, 'POST', 'order', { plates: [ item(pasta, 1) ], payment: { amount: 8.1, received: 5 } })).status, 400);
    assert.equal(await count(), before);
});

test('il pagamento simulato può riuscire o essere rifiutato', async () => {
    const id = await createOrder();

    assert.equal((await pay(customer, id, { amount: TOTAL, outcome: 'failure' })).status, 402);
    assert.equal((await pay(customer, id, { amount: TOTAL })).status, 400);
    assert.equal(await getPaid(id), 0);

    assert.equal((await pay(customer, id, { amount: TOTAL, outcome: 'success' })).status, 200);
    assert.equal(await getPaid(id), TOTAL);
});

test('un cliente non paga gli ordini degli altri e non si incassa i contanti', async () => {
    const id = await createOrder();

    assert.equal((await pay(other, id, { amount: TOTAL, outcome: 'success' })).status, 404);
    assert.equal((await pay(customer, id, { amount: TOTAL, received: 50 })).status, 400);
    assert.equal((await server.request(customer, 'POST', 'order', { plates: [ item(pasta, 1) ], payment: { amount: 8.1, received: 10 } })).status, 400);
    assert.equal(await getPaid(id), 0);
});

test('un importo diverso da quello dovuto viene rifiutato', async () => {
    const id = await createOrder();

    for(const amount of [ TOTAL - 0.01, TOTAL + 1, 0, -5, '26.6', null ])
        assert.equal((await pay(cashier, id, { amount, received: 100 })).status, 409, String(amount));

    assert.equal((await pay(cashier, id, { amount: TOTAL, received: TOTAL - 0.01 })).status, 400);
    assert.equal(await getPaid(id), 0);
});

test('di più pagamenti contemporanei ne passa uno solo', async () => {
    const id = await createOrder();

    const responses = await Promise.all([
        ...[ 1, 2, 3 ].map(() => pay(customer, id, { amount: TOTAL, outcome: 'success' })),
        ...[ 1, 2, 3 ].map(() => pay(cashier, id, { amount: TOTAL, received: 30 }))
    ]);

    assert.deepEqual(responses.map(({ status }) => status).sort(), [ 200, 409, 409, 409, 409, 409 ]);
    assert.equal((await getPayments(id)).length, 1);
    assert.equal(await getPaid(id), TOTAL);
});

test('dei piatti aggiunti si paga solo la differenza', async () => {
    const id = await createOrder();
    await pay(customer, id, { amount: TOTAL, outcome: 'success' });
    await server.ok(customer, 'POST', `order/${id}/plates`, { plates: [ item(water, 1) ] });

    assert.equal((await pay(cashier, id, { amount: 27.75, received: 30 })).status, 409);
    assert.equal((await pay(cashier, id, { amount: 1.15, received: 2 })).status, 200);
    assert.equal(await getPaid(id), 27.75);
});

test('un incasso si annulla una volta sola, e solo da chi lo ha fatto', async () => {
    const id = await createOrder();
    const { cash: before } = await server.ok(cashier, 'GET', 'payment/today');
    await pay(cashier, id, { amount: TOTAL, received: 30 });
    const [ payment ] = await getPayments(id);

    assert.equal((await server.ok(cashier, 'GET', 'payment/today')).cash, Math.round((before + TOTAL) * 100) / 100);
    assert.equal((await server.request(otherCashier, 'POST', `payment/${payment.id}/cancel`)).status, 404);

    const responses = await Promise.all([ 1, 2, 3 ].map(() => server.request(cashier, 'POST', `payment/${payment.id}/cancel`)));
    assert.deepEqual(responses.map(({ status }) => status).sort(), [ 204, 409, 409 ]);

    // L'ordine torna da pagare e l'incasso annullato resta visibile
    assert.equal(await getPaid(id), 0);
    assert.equal((await server.ok(cashier, 'GET', 'payment/today')).cash, before);
    assert.ok((await getPayments(id))[0].cancelledAt);
    assert.equal((await pay(cashier, id, { amount: TOTAL, received: 30 })).status, 200);
});

test('ogni cassiere vede solo i propri incassi', async () => {
    const id = await createOrder();
    await pay(otherCashier, id, { amount: TOTAL, received: 30 });

    const has = async (session: Session) => (await server.ok(session, 'GET', 'payment/list/0')).some(({ orderId }: { orderId: number }) => orderId === id);

    assert.equal(await has(otherCashier), true);
    assert.equal(await has(cashier), false);
    assert.equal(await has(server.admin), true);
});

test('il riepilogo corrisponde ai pagamenti e agli ordini', async () => {
    const today = new Date().toLocaleDateString('sv');
    const get = () => server.ok(server.admin, 'GET', `report?from=${today}&to=${today}`);
    const cents = (value: number) => Math.round(value * 100);
    const before = await get();

    const paid = await createOrder();
    await pay(cashier, paid, { amount: TOTAL, received: 30 });
    await createOrder();

    const report = await get();
    assert.equal(cents(report.revenue.total - before.revenue.total), cents(TOTAL));
    assert.equal(cents(report.revenue.cash - before.revenue.cash), cents(TOTAL));
    assert.equal(report.orders.count - before.orders.count, 2);
    assert.equal(cents(report.orders.due - before.orders.due), cents(TOTAL));
    assert.equal(cents(report.trend.reduce((acc: number, { amount }: { amount: number }) => acc + amount, 0)), cents(report.revenue.total));

    assert.equal((await server.request(server.admin, 'GET', 'report?from=2026-02-31&to=2026-03-01')).status, 400);
    assert.equal((await server.request(server.admin, 'GET', 'report?from=2026-03-02&to=2026-03-01')).status, 400);
});
