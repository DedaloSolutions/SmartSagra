import { test as setup } from '@playwright/test';
import { api, login } from '../support/api';
import { EMAILS, getStorageState, PASSWORD, Role, session } from '../support/env';
import { mkdirSync, writeFileSync } from 'node:fs';

const STAFF: Array<{ role: Role, name: string, surname: string }> = [
    { role: 'Cashier', name: 'Carla', surname: 'Bianchi' },
    { role: 'Receptionist', name: 'Rita', surname: 'Galli' },
    { role: 'Waiter', name: 'Marco', surname: 'Verdi' },
    { role: 'Cook', name: 'Piero', surname: 'Conti' }
];

const item = (id: number, amount: number, notes: string = '') => ({ id, amount, info: Array.from({ length: amount }, () => ({ status: 'new', notes })) });

/**
 * Prepara una sagra in corso e salva la sessione di ogni ruolo
 */
setup('dati di prova', async () => {
    const admin = await login('Administrator');

    for(const { role, name, surname } of STAFF)
        await api(admin, 'POST', 'user', { name, surname, role, email: EMAILS[role], password: PASSWORD });

    await api(undefined, 'POST', 'user', { name: 'Maria Antonietta', surname: 'Degli Alessandri', email: EMAILS.User, password: PASSWORD });

    // Menu, con nomi lunghi e brevi
    const menu: { [category: string]: Array<[ string, number ]> } = {
        'Primi': [ [ 'Tagliatelle al ragù della tradizione', 8.5 ], [ 'Lasagne', 9 ] ],
        'Secondi': [ [ 'Grigliata mista con patate al forno', 14 ], [ 'Salsiccia', 6 ] ],
        'Bevande': [ [ 'Acqua naturale', 1 ], [ 'Birra', 5 ] ]
    };
    const plates: number[] = [];

    for(const [ name, items ] of Object.entries(menu)) {
        const { id: categoryId } = await api(admin, 'POST', 'category', { name });

        for(const [ name, price ] of items)
            plates.push((await api(admin, 'POST', 'plate', { name, price, categoryId, description: 'Preparato in casa con ingredienti del posto', allergens: [ 'gluten', 'milk' ] })).id);
    }

    await api(admin, 'PATCH', `plate/${plates[1]}/sold-out`, { soldOut: true });

    const sessions = {} as { [role in Role]: Awaited<ReturnType<typeof login>> };

    for(const role of Object.keys(EMAILS) as Role[])
        sessions[role] = await login(role);

    // Tavoli
    const tables: number[] = [];

    for(let i = 0; i < 4; i++)
        tables.push((await api(admin, 'POST', 'table', { name: `Tavolo ${i + 1}`, rotated: false, seats: Array(8).fill(null), position: { x: 20 + 220 * i, y: 20 }, size: { width: 200, height: 300 }, userIds: [ sessions.Waiter.id ] })).id);

    // Un ordine al tavolo, pagato e in parte in cucina
    const order = await api(sessions.User, 'POST', 'order', { plates: [ item(1, 2), item(plates[0], 2), item(plates[2], 1, 'senza patate, per favore') ] });
    await api(admin, 'POST', 'group', { name: 'Compleanno di Alessandra', color: '#c0392b', ordersId: [ order.id ], tableId: tables[0] });
    await api(sessions.Cashier, 'POST', `order/${order.id}/payments`, { amount: 31, received: 50 });
    await api(sessions.Waiter, 'PATCH', `order/${order.id}/status`, { status: 'sent', items: [ { plateId: plates[0], index: 0 }, { plateId: plates[2], index: 0 } ] });

    // Un ordine pagato in contanti, con un piatto da sostituire e uno già tolto da rimborsare
    const finished = await api(sessions.User, 'POST', 'order', { plates: [ item(plates[0], 1, 'senza parmigiano'), item(plates[3], 1) ] });
    await api(admin, 'POST', 'group', { name: 'Famiglia Degli Alessandri', color: '#2980b9', ordersId: [ finished.id ], tableId: tables[1] });
    await api(sessions.Cashier, 'POST', `order/${finished.id}/payments`, { amount: 14.5, received: 20 });
    const items = [ { plateId: plates[0], index: 0 }, { plateId: plates[3], index: 0 } ];
    await api(sessions.Waiter, 'PATCH', `order/${finished.id}/status`, { status: 'sent', items });
    await api(sessions.Cook, 'PATCH', `order/${finished.id}/status`, { status: 'unavailable', items });
    await api(sessions.Waiter, 'POST', `order/${finished.id}/replace`, { plateId: plates[3], index: 0, replacementId: plates[4] });

    // Una prenotazione per domani
    const date = new Date();
    date.setDate(date.getDate() + 1);
    const day = date.toLocaleDateString('sv');

    await api(admin, 'PATCH', 'settings', { ...await api(admin, 'GET', 'settings'), days: [ day ] });
    await api(sessions.User, 'POST', 'booking', { people: 4, startAt: new Date(day + 'T19:00:00').toISOString() });

    mkdirSync('.data', { recursive: true });

    for(const role of Object.keys(sessions) as Role[])
        writeFileSync(session(role), JSON.stringify(getStorageState(sessions[role])));
});
