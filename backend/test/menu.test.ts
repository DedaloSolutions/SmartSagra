import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Session, TestServer } from './support/server';

let server: TestServer;
let customer: Session;

before(async () => {
    server = await TestServer.start('menu');
    customer = await server.createUser();
});

after(() => server?.stop());

const getCategories = async (): Promise<number[]> => (await server.ok(customer, 'GET', 'category/list')).map(({ id }: { id: number }) => id);

const getPlates = async (category: number): Promise<number[]> =>
    (await server.ok(customer, 'GET', 'plate/list')).filter(({ categoryId }: { categoryId: number }) => categoryId === category).map(({ id }: { id: number }) => id);

const addCategory = async (name: string): Promise<number> => (await server.ok(server.admin, 'POST', 'category', { name })).id;

const addPlate = async (name: string, categoryId: number): Promise<number> => (await server.ok(server.admin, 'POST', 'plate', { name, price: 6, categoryId })).id;


test('l\'amministratore sceglie l\'ordine delle categorie', async () => {
    const [ cover ] = await getCategories();
    const first = await addCategory('Primi');
    const desserts = await addCategory('Dolci');
    const mains = await addCategory('Secondi');

    assert.deepEqual(await getCategories(), [ cover, first, desserts, mains ]);

    await server.ok(server.admin, 'PATCH', 'category/order', { ids: [ cover, first, mains, desserts ] });
    assert.deepEqual(await getCategories(), [ cover, first, mains, desserts ]);

    // Una nuova categoria va in fondo
    const drinks = await addCategory('Bevande');
    assert.deepEqual(await getCategories(), [ cover, first, mains, desserts, drinks ]);
});

test('l\'amministratore sceglie l\'ordine dei piatti di una categoria', async () => {
    const category = await addCategory('Contorni');
    const other = await addCategory('Formaggi');
    const fries = await addPlate('Patatine', category);
    const peppers = await addPlate('Peperonata', category);
    const cheese = await addPlate('Robiola', other);

    await server.ok(server.admin, 'PATCH', 'plate/order', { categoryId: category, ids: [ peppers, fries ] });
    assert.deepEqual(await getPlates(category), [ peppers, fries ]);

    // Modificare un piatto non lo sposta, cambiargli categoria lo porta in fondo
    await server.ok(server.admin, 'PATCH', 'plate/' + peppers, { name: 'Peperonata piccante', categoryId: category });
    assert.deepEqual(await getPlates(category), [ peppers, fries ]);

    await server.ok(server.admin, 'PATCH', 'plate/' + peppers, { categoryId: other });
    assert.deepEqual(await getPlates(other), [ cheese, peppers ]);
});

test('un ordine incompleto o non valido viene rifiutato', async () => {
    const category = await addCategory('Vini');
    const white = await addPlate('Cortese', category);
    const red = await addPlate('Dolcetto', category);
    const send = async (body: object) => (await server.request(server.admin, 'PATCH', 'plate/order', body)).status;

    assert.equal(await send({ categoryId: category, ids: [ red ] }), 409);
    assert.equal(await send({ categoryId: category, ids: [ red, white, 1 ] }), 409);
    assert.equal(await send({ categoryId: category, ids: [ red, red ] }), 400);
    assert.equal(await send({ categoryId: category, ids: 'tutti' }), 400);
    assert.equal(await send({ ids: [ red, white ] }), 400);
    assert.deepEqual(await getPlates(category), [ white, red ]);
});
