import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import { item, Session, TestServer } from './support/server';

let server: TestServer;
let customers: Session[], receptionist: Session;
let small: number, large: number;

/**
 * Orario di un turno, a partire da oggi
 */
function getTime(days: number, hours: number): string {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(hours, 0, 0, 0);

    return date.toISOString();
}

const getDay = (days: number): string => new Date(getTime(days, 12)).toLocaleDateString('sv');

const book = (session: Session, people: unknown, startAt: string = getTime(1, 19)) => server.request(session, 'POST', 'booking', { people, startAt });

/**
 * Sposta una prenotazione in un turno appena iniziato
 */
async function startShift(id: number): Promise<void> {
    const startAt = new Date(Date.now() - 5 * 60000);
    const toSql = (date: Date) => date.toISOString().slice(0, 19).replace('T', ' ');

    await server.db.query('UPDATE `booking` SET `day` = ?, `startAt` = ?, `endAt` = ? WHERE `id` = ?', [ startAt.toLocaleDateString('sv'), toSql(startAt), toSql(new Date(Date.now() + 55 * 60000)), id ]);
}

before(async () => {
    server = await TestServer.start('bookings');
    customers = await Promise.all(Array.from({ length: 6 }, () => server.createUser()));
    receptionist = await server.createUser('Receptionist');
    small = await server.createTable('Piccolo', 4);
    large = await server.createTable('Grande', 8);
});

after(() => server?.stop());

// Ogni prova parte senza prenotazioni, con tutti i posti prenotabili
beforeEach(async () => {
    await server.db.query('DELETE FROM `booking`');
    await server.updateSettings({ days: [ getDay(1), getDay(2) ], openAt: '19:00', closeAt: '23:00', shiftDuration: 60, bookableQuota: 100, holdMinutes: 20 });
});


test('i turni dipendono dai giorni e dagli orari di apertura', async () => {
    const { maxPeople, shifts } = await server.ok(customers[0], 'GET', 'booking/shifts?people=2');

    assert.equal(maxPeople, 8);
    assert.equal(shifts.length, 8);
    assert.equal(shifts[0].startAt, getTime(1, 19));
    assert.ok(shifts.every(({ available }: { available: boolean }) => available));

    await server.updateSettings({ days: [] });
    assert.deepEqual((await server.ok(customers[0], 'GET', 'booking/shifts?people=2')).shifts, []);
});

test('viene assegnato il tavolo che lascia meno posti vuoti', async () => {
    assert.equal((await book(customers[0], 3)).body.table.id, small);
    assert.equal((await book(customers[1], 3)).body.table.id, large);
    assert.equal((await book(customers[2], 5)).body.table?.id, large);
    assert.equal((await book(customers[3], 2)).status, 409);

    // Un altro turno è ancora libero
    assert.equal((await book(customers[3], 2, getTime(1, 20))).status, 200);
});

test('le richieste non valide vengono rifiutate', async () => {
    for(const people of [ 0, -1, 1.5, '2', null ])
        assert.equal((await book(customers[0], people)).status, 400, String(people));

    assert.equal((await book(customers[0], 9)).status, 409);
    assert.equal((await book(customers[0], 2, getTime(1, 18))).status, 409);
    assert.equal((await book(customers[0], 2, getTime(-1, 19))).status, 409);
});

test('le richieste contemporanee non superano i posti', async () => {
    const responses = await Promise.all(customers.map((customer) => book(customer, 4)));

    // 4 posti nel tavolo piccolo e 8 nel grande
    assert.equal(responses.filter(({ status }) => status === 200).length, 3);
    assert.equal(responses.filter(({ status }) => status === 409).length, 3);
});

test('un cliente ha una sola prenotazione per turno', async () => {
    const responses = await Promise.all([ 1, 2, 3, 4 ].map(() => book(customers[0], 2)));

    assert.deepEqual(responses.map(({ status }) => status).sort(), [ 200, 409, 409, 409 ]);
});

test('la quota lascia dei posti a chi arriva senza prenotare', async () => {
    await server.updateSettings({ bookableQuota: 50 });

    assert.equal((await book(customers[0], 4)).status, 200);
    assert.equal((await book(customers[1], 3)).status, 409);
    assert.equal((await book(customers[1], 2)).status, 200);
});

test('un annullamento libera i posti, e solo il cliente o lo staff possono farlo', async () => {
    const { body: { id } } = await book(customers[0], 8);

    assert.equal((await book(customers[1], 8)).status, 409);
    assert.equal((await server.request(customers[1], 'POST', `booking/${id}/cancel`)).status, 404);
    assert.equal((await server.request(customers[0], 'POST', `booking/${id}/cancel`)).status, 204);
    assert.equal((await server.request(receptionist, 'POST', `booking/${id}/cancel`)).status, 409);
    assert.equal((await book(customers[1], 8)).status, 200);
});

test('una prenotazione si sposta solo su un tavolo con abbastanza posti', async () => {
    const { body: { id } } = await book(customers[0], 6);

    assert.equal((await server.request(receptionist, 'PATCH', 'booking/' + id, { tableId: small })).status, 409);

    const { body: { id: movable } } = await book(customers[1], 2);
    await server.ok(receptionist, 'PATCH', 'booking/' + movable, { tableId: large });
    const [ booking ] = await server.ok(customers[1], 'GET', 'booking/mine');
    assert.equal(booking.table.id, large);
});

test('l\'arrivo crea il gruppo con gli ordini del cliente, una volta sola', async () => {
    const [ customer, other ] = customers;
    const { body: { id } } = await book(customer, 3);

    // Non si può confermare l'arrivo prima del giorno prenotato
    assert.equal((await server.request(receptionist, 'POST', `booking/${id}/arrive`, {})).status, 409);

    await startShift(id);

    const pasta = await server.createPlate('Pasta', 8);
    const { id: orderId } = await server.ok(customer, 'POST', 'order', { plates: [ item(pasta, 1) ] });
    const { id: otherOrderId } = await server.ok(other, 'POST', 'order', { plates: [ item(pasta, 1) ] });

    assert.notEqual((await server.request(receptionist, 'POST', `booking/${id}/arrive`, { ordersId: [ otherOrderId ] })).status, 200);

    const responses = await Promise.all([ 1, 2 ].map(() => server.request(receptionist, 'POST', `booking/${id}/arrive`, { ordersId: [ orderId ] })));
    assert.equal(responses.filter(({ status }) => status < 300).length, 1);

    const { groups } = await server.ok(server.admin, 'GET', 'table/' + small);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].people, 3);
    assert.deepEqual(groups[0].orders.map(({ id }: { id: number }) => id), [ orderId ]);
});

test('un tavolo prenotato non è eliminabile', async () => {
    await book(customers[0], 4);

    assert.equal((await server.request(server.admin, 'DELETE', 'table/' + small)).status, 409);
});

test('l\'accoglienza prenota per chi telefona, con le stesse regole sui posti', async () => {
    const call = (body: object) => server.request(receptionist, 'POST', 'booking', { name: ' Rossi ', phone: '+39 055 123456', people: 4, startAt: getTime(1, 19), ...body });

    const { status, body: booking } = await call({});
    assert.equal(status, 200);
    assert.equal(booking.name, 'Rossi');
    assert.equal(booking.phone, '+39 055 123456');
    assert.equal(booking.table.id, small);

    // Nello stesso turno possono telefonare più persone, anche senza lasciare il numero
    const { body: other } = await call({ name: 'Bianchi', phone: '', people: 8 });
    assert.equal(other.table.id, large);
    assert.equal(other.phone, undefined);
    assert.equal((await call({ people: 1 })).status, 409);
    assert.equal((await book(customers[0], 1)).status, 409);

    // Una prenotazione telefonica non appartiene a nessun cliente
    assert.deepEqual(await server.ok(customers[0], 'GET', 'booking/mine'), []);
    assert.equal((await server.request(customers[0], 'POST', `booking/${booking.id}/cancel`)).status, 404);
    assert.equal((await server.request(receptionist, 'POST', `booking/${booking.id}/cancel`)).status, 204);
    assert.equal((await book(customers[0], 4)).status, 200);
});

test('nome e telefono di chi chiama vengono controllati', async () => {
    const call = (body: object) => server.request(receptionist, 'POST', 'booking', { name: 'Rossi', people: 2, startAt: getTime(1, 19), ...body });

    for(const name of [ undefined, null, '', '  ', 5, 'a'.repeat(101) ])
        assert.equal((await call({ name })).status, 400, String(name));

    for(const phone of [ 'abc', '12', '1'.repeat(16), 55123456, '055 1234; 5' ])
        assert.equal((await call({ phone })).status, 400, String(phone));

    // Un cliente prenota solo a proprio nome
    const { body } = await server.request(customers[0], 'POST', 'booking', { name: 'Rossi', phone: '055123456', people: 2, startAt: getTime(1, 19) });
    assert.notEqual(body.name, 'Rossi');
    assert.equal(body.phone, undefined);
});

test('chi ha telefonato si siede senza ordini da collegare', async () => {
    const { id } = await server.ok(receptionist, 'POST', 'booking', { name: 'Verdi', people: 6, startAt: getTime(1, 19) });
    await startShift(id);

    const pasta = await server.createPlate('Pasta al telefono', 8);
    const { id: orderId } = await server.ok(customers[0], 'POST', 'order', { plates: [ item(pasta, 1) ] });

    assert.deepEqual(await server.ok(receptionist, 'GET', `booking/${id}/orders`), []);
    assert.equal((await server.request(receptionist, 'POST', `booking/${id}/arrive`, { ordersId: [ orderId ] })).status, 400);
    await server.ok(receptionist, 'POST', `booking/${id}/arrive`, {});

    const { groups } = await server.ok(server.admin, 'GET', 'table/' + large);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].name, 'Verdi');
    assert.equal(groups[0].people, 6);
});

test('se le prenotazioni sono disattivate, vengono rifiutate senza perdere quelle già fatte', async (context) => {
    context.after(() => server.updateSettings({ bookingsEnabled: true }));

    assert.equal((await book(customers[0], 2)).status, 200);
    assert.equal((await server.ok(server.admin, 'GET', 'booking/upcoming')).count, 1);

    await server.updateSettings({ bookingsEnabled: false });
    assert.equal((await book(customers[1], 2)).status, 409);
    assert.equal((await server.request(customers[0], 'GET', 'booking/shifts?people=2')).status, 409);
    assert.equal((await server.request(customers[0], 'GET', 'booking/mine')).status, 409);
    assert.deepEqual(await server.ok(receptionist, 'GET', 'booking/list?day=' + getDay(1)), []);

    // Riattivandole tornano visibili
    await server.updateSettings({ bookingsEnabled: true });
    assert.equal((await server.ok(receptionist, 'GET', 'booking/list?day=' + getDay(1))).length, 1);
});
