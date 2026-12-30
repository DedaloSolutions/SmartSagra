import fs from 'fs';
import path from 'path';
import { getShiftTimes } from '../common/bookings';
import Log from '../common/Log';
import { getTotal } from '../common/payments';
import { PLACE_ID } from '../common/place';
import { PlateInfo, PlateStatus } from '../common/plateStatus';
import { getTransaction } from '../common/Transaction';
import { Booking, Category, Group, Order, Payment, Plate, PlateAmount, Settings, Table, User } from '../models';
import { ACCOUNTS, COVER, CUSTOMERS, MENU, PASSWORD, PAST_ORDERS, TABLES } from './data';

export const isDemo = (): boolean => process.env.DEMO === 'true';

/**
 * Restituisce le credenziali da mostrare all'accesso: fuori dalla demo non ce ne sono
 */
export const getAccounts = () => isDemo() ? ACCOUNTS.map(({ role, email }) => ({ role, email, password: PASSWORD })) : [];


type DemoItem = [ key: string, status: PlateStatus, amount?: number, notes?: string ];

const getDay = (date: Date): string => date.toLocaleDateString('sv');

/**
 * Prepara una sagra in corso, con date relative a oggi. Non tocca un database già usato
 */
export async function seedDemo(): Promise<void> {
    if(await User.count({ withDeleted: true }) > 0) {
        Log.log('Il database contiene già degli utenti: i dati di esempio non vengono inseriti', 'DB');
        return;
    }

    const transaction = await getTransaction();
    const { manager } = transaction;
    const now = Date.now();
    const pictures: string[] = [];

    try {
        // Utenti
        const users: { [email: string]: User } = {};

        for(const { role, ...user } of [ ...ACCOUNTS, ...CUSTOMERS.map((customer) => ({ ...customer, role: 'User' })) ])
            users[user.email] = await User.add({ ...user, password: PASSWORD }, { role, transaction });

        const [ customer, cashier, , waiter ] = ACCOUNTS.map(({ email }) => users[email]);
        const [ luca, sara, davide ] = CUSTOMERS.map(({ email }) => users[email]);

        // Menu
        await manager.update(Plate, { id: PLACE_ID }, COVER);
        const plates: { [key: string]: Plate } = { cover: await manager.findOneByOrFail(Plate, { id: PLACE_ID }) };

        for(const [ i, [ name, items ] ] of Object.entries(MENU).entries()) {
            // La prima categoria è quella del coperto
            const category = await manager.save(manager.create(Category, { name, position: i + 2 }));

            for(const [ j, { key, picture: file, ...item } ] of items.entries()) {
                const plate = await manager.save(manager.create(Plate, { description: '', allergens: [], ...item, categoryId: category.id, position: j + 1 }));
                const picture = path.join(process.env.PLATE_PICTURES_FOLDER!, plate.id.toString());

                fs.copyFileSync(path.join(__dirname, 'images', (file ?? key) + '.jpg'), picture);
                pictures.push(picture);
                plates[key] = plate;
            }
        }

        // Tavoli
        const tables: Table[] = [];

        for(const [ i, seats ] of TABLES.entries())
            tables.push(await manager.save(manager.create(Table, {
                name: `Tavolo ${i + 1}`, rotated: false, seats: Array(seats).fill(null),
                positionX: 20 + 240 * (i % 3), positionY: 20 + 340 * Math.floor(i / 3), width: 200, height: 300,
                users: [ waiter ]
            })));

        /**
         * Inserisce un ordine, con l'eventuale pagamento
         */
        const addOrder = async (user: User, createdAt: Date, items: DemoItem[], options: { groupId?: number, method?: 'cash' | 'online', replaced?: [ from: string, to: string ] } = {}): Promise<Order> => {
            const amounts: { [key: string]: PlateInfo[] } = {};
            const sentAt = new Date(Math.min(now, createdAt.getTime() + 6 * 60000)).toISOString();
            const readyAt = new Date(Math.min(now, createdAt.getTime() + 18 * 60000)).toISOString();

            for(const [ key, status, amount, notes ] of items)
                for(let i = 0; i < (amount ?? 1); i++)
                    (amounts[key] ??= []).push({
                        status, notes: (i === 0) ? (notes ?? '') : '',
                        ...([ 'sent', 'ready', 'unavailable' ].includes(status) ? { sentAt } : {}),
                        ...(status === 'ready' ? { readyAt } : {})
                    });

            const rows = Object.entries(amounts).map(([ key, info ]) => ({ plateId: plates[key].id, name: plates[key].name, price: plates[key].price, amount: info.length, info }));
            const [ from, to ] = (options.replaced ?? []).map((key) => plates[key]);
            // Se un piatto è stato sostituito dopo il pagamento, il cliente aveva pagato quello precedente
            const total = Math.round((getTotal(rows as PlateAmount[]) + (from?.price ?? 0) - (to?.price ?? 0)) * 100) / 100;
            const order = await manager.save(manager.create(Order, { userId: user.id, createdAt, groupId: options.groupId, changes: (from == undefined) ? null : [ { name: from.name, replacement: to.name } ], paid: (options.method == undefined) ? 0 : total }));

            await manager.insert(PlateAmount, rows.map((row) => ({ ...row, orderId: order.id })));

            if(options.method != undefined)
                await manager.insert(Payment, {
                    orderId: order.id, method: options.method, amount: total, createdAt,
                    // In contanti si riceve una banconota intera
                    ...(options.method === 'cash' ? { received: Math.ceil(total / 10) * 10, cashierId: cashier.id } : {})
                });

            return order;
        };

        // Sere precedenti, per il riepilogo e gli ordini del cliente
        for(let day = 6; day > 0; day--) {
            const evening = new Date(now);
            evening.setDate(evening.getDate() - day);
            const count = 14 + (day * 5) % 9;

            for(let i = 0; i < count; i++) {
                evening.setHours(19, Math.floor(i * 200 / count), 0, 0);
                const items = Object.entries(PAST_ORDERS[(i * 3 + day) % PAST_ORDERS.length]).map(([ key, amount ]): DemoItem => [ key, 'delivered', amount ]);

                await addOrder((i === 0 && day % 3 === 0) ? customer : [ luca, sara, davide ][i % 3], new Date(evening), items, { method: (i % 3 === 0) ? 'online' : 'cash' });
            }
        }

        // Tavoli occupati in questo momento
        const minutesAgo = (minutes: number): Date => new Date(now - minutes * 60000);

        const seat = async (table: Table, name: string, color: string, people: number): Promise<number> => {
            const { id } = await manager.save(manager.create(Group, { name, color, people, tableId: table.id }));
            table.seats = table.seats.map((seat, i) => (i < people) ? id : seat);
            await manager.save(table);

            return id;
        };

        await addOrder(customer, minutesAgo(17), [
            [ 'cover', 'delivered', 4 ], [ 'ragu', 'sent', 2 ], [ 'ragu', 'sent', 1, 'senza parmigiano' ], [ 'braciola', 'sent', 2 ], [ 'patatine', 'new', 2 ], [ 'acqua', 'delivered', 2 ]
        ], { groupId: await seat(tables[0], 'Famiglia Rossi', '#c0392b', 4) });

        await addOrder(luca, minutesAgo(26), [
            [ 'cover', 'delivered', 2 ], [ 'funghi', 'ready', 2 ], [ 'cortese', 'delivered', 1 ], [ 'crostata', 'new', 2 ]
        ], { groupId: await seat(tables[1], 'Ferri', '#2980b9', 2), method: 'cash' });

        const birthday = await seat(tables[6], 'Compleanno di Sara', '#8e44ad', 7);
        await addOrder(sara, minutesAgo(9), [ [ 'cover', 'delivered', 4 ], [ 'lepre', 'sent', 2 ], [ 'salsiccia', 'sent', 2, 'ben cotta' ], [ 'dolcetto', 'new', 1 ] ], { groupId: birthday, method: 'online' });
        await addOrder(davide, minutesAgo(8), [ [ 'cover', 'delivered', 3 ], [ 'funghi', 'sent', 3 ], [ 'acqua', 'new', 2 ] ], { groupId: birthday });

        // Il galletto è finito: a un tavolo va sostituito, all'altro lo è già e il cliente ritira la differenza in cassa
        await addOrder(sara, minutesAgo(21), [
            [ 'cover', 'delivered', 2 ], [ 'galletto', 'unavailable', 1, 'senza rosmarino' ], [ 'coniglio', 'sent', 1 ], [ 'rosato', 'delivered', 1 ]
        ], { groupId: await seat(tables[4], 'Coppia Colombo', '#16a085', 2), method: 'cash' });

        await addOrder(davide, minutesAgo(38), [
            [ 'cover', 'delivered', 3 ], [ 'salsiccia', 'delivered', 1 ], [ 'coniglio', 'delivered', 2 ], [ 'cavanna', 'delivered', 1 ]
        ], { groupId: await seat(tables[5], 'Marino', '#d35400', 3), method: 'cash', replaced: [ 'galletto', 'salsiccia' ] });

        // Ordini di chi deve ancora sedersi: uno pagato e uno da pagare in cassa
        await addOrder(customer, minutesAgo(3), [ [ 'cover', 'new', 2 ], [ 'nocciole', 'new', 2 ], [ 'cortese', 'new', 1 ] ], { method: 'online' });
        await addOrder(davide, minutesAgo(2), [ [ 'cover', 'new', 3 ], [ 'erbe', 'new', 2 ], [ 'peperonata', 'new', 1 ], [ 'elena', 'new', 1 ] ]);

        // Aperta da oggi per una settimana, a pranzo e a cena
        const days = Array.from({ length: 7 }, (_, i) => {
            const date = new Date(now);
            date.setDate(date.getDate() + i);

            return getDay(date);
        });
        const hours = { openAt: '12:00', closeAt: '00:00', shiftDuration: 90 };
        await manager.update(Settings, { id: 1 }, { ...hours, days, bookableQuota: 60, holdMinutes: 20 });

        /**
         * Inserisce una prenotazione nel turno indicato, se non è già iniziato
         */
        const book = async (customer: User | { name: string, phone: string }, dayIndex: number, minutes: number | undefined, people: number, table: Table): Promise<void> => {
            if(minutes == undefined)
                return;

            const startAt = new Date(days[dayIndex] + 'T00:00:00');
            startAt.setHours(0, minutes, 0, 0);

            // Chi ha prenotato al telefono non ha un utente
            const contact = (customer instanceof User) ? { name: `${customer.name} ${customer.surname}`, userId: customer.id } : customer;

            await manager.insert(Booking, {
                day: days[dayIndex], startAt, endAt: new Date(startAt.getTime() + hours.shiftDuration * 60000),
                people, ...contact, tableId: table.id
            });
        };

        const shifts = getShiftTimes(hours);
        const next = shifts.find((minutes) => new Date(days[0] + 'T00:00:00').setHours(0, minutes, 0, 0) > now);

        await book(luca, 0, next, 4, tables[3]);
        await book(sara, 0, next, 6, tables[7]);
        await book({ name: 'Famiglia Conti', phone: '055 0000000' }, 0, next, 2, tables[2]);
        await book(customer, 1, shifts[5], 4, tables[3]);
        await book(davide, 1, shifts[5], 8, tables[0]);
        await book(luca, 2, shifts[4], 5, tables[4]);

        await transaction.commit();
        Log.log('Dati di esempio inseriti', 'DB');
    } catch (exception) {
        await transaction.rollback();

        for(const picture of pictures)
            fs.rmSync(picture, { force: true });

        throw exception;
    }
}
