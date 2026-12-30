import { Request, Response, NextFunction } from 'express';
import RestException from '../common/RestException';

import { In, IsNull, LessThan, MoreThan } from 'typeorm';
import { Booking, Group, Order, Session, Settings, Table } from '../models';
import { getTransaction, Transaction } from '../common/Transaction';
import { findTable, getActiveBookings, getFreeSeats, getPeople, getShifts, lockBookings } from '../common/bookings';
import { emit, refreshBookings } from '../socket-io';
import { getAppUrl } from '../common/appUrl';
import { Mail } from '../channels';
import { formatDate, Language } from '../common/language';

const DAY: number = 24 * 60 * 60 * 1000;
const COLORS: string[] = ['rgba(255, 99, 132, 1)', 'rgba(54, 162, 235, 1)', 'rgba(255, 206, 86, 1)', 'rgba(75, 192, 192, 1)', 'rgba(153, 102, 255, 1)', 'rgba(255, 159, 64, 1)', 'rgba(46, 204, 113, 1)', 'rgba(231, 76, 60, 1)'];

/**
 * Descrive il turno di una prenotazione, da usare nelle email
 */
function describe({ startAt, people }: Booking, language: Language): { date: string, time: string, people: string } {
    return {
        date: formatDate(startAt, language, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }),
        time: formatDate(startAt, language, { hour: '2-digit', minute: '2-digit' }),
        people: people.toString()
    };
}

function parseId(value: unknown): number {
    const id = Number(value);

    if(!Number.isInteger(id) || id < 1)
        throw new RestException('Invalid id', undefined, 400);

    return id;
}

function parsePeople(value: unknown): number {
    if(typeof value !== 'number' || !Number.isInteger(value) || value < 1)
        throw new RestException('Invalid number of people', 'people', 400);

    return value;
}

/**
 * Valida il nome di chi prenota al telefono
 */
function parseName(value: unknown): string {
    if(typeof value !== 'string' || value.trim().length === 0 || value.trim().length > 100)
        throw new RestException('Invalid name', 'name', 400);

    return value.trim();
}

/**
 * Valida il numero di telefono, che è facoltativo
 */
function parsePhone(value: unknown): string | null {
    if(value == undefined || value === '')
        return null;

    if(typeof value !== 'string')
        throw new RestException('Invalid phone number', 'phone', 400);

    const phone = value.trim();
    const digits = phone.replace(/\D/g, '').length;

    if(phone.length === 0)
        return null;

    if(!/^\+?[\d ()./-]+$/.test(phone) || phone.length > 30 || digits < 5 || digits > 15)
        throw new RestException('Invalid phone number', 'phone', 400);

    return phone;
}

/**
 * Esegue un'operazione in cui nessun'altra richiesta può modificare le prenotazioni
 */
async function exclusive<T>(callback: (transaction: Transaction, settings: Settings) => Promise<T>): Promise<T> {
    const transaction = await getTransaction();

    try {
        const result = await callback(transaction, await lockBookings(transaction));

        // Confermo le modifiche al database
        await transaction.commit();

        return result;
    } catch (exception) {
        // Annullo le modifiche al database
        await transaction.rollback();

        // Rimbalzo l'eccezione
        throw exception;
    }
}

/**
 * Ottiene una prenotazione non ancora annullata né conclusa
 */
async function getOpenBooking({ manager }: Transaction, id: number, userId?: number): Promise<Booking> {
    const booking = await manager.findOne(Booking, { relations: { table: true, user: true }, where: { id, ...(userId == undefined ? {} : { userId }) } });

    if(booking == undefined)
        throw new RestException('Booking not found', undefined, 404);

    if(booking.cancelledAt != null)
        throw new RestException('The booking has been cancelled', undefined, 409);

    if(booking.arrivedAt != null)
        throw new RestException('The arrival has already been confirmed', undefined, 409);

    if(booking.endAt <= new Date())
        throw new RestException('The booking is over', undefined, 409);

    return booking;
}

export default class BookingController {

    static getShifts = async (req: Request & { query: { people?: string } }, res: Response, next: NextFunction) => {
        try {
            const people = parsePeople(Number(req.query.people));

            const settings = await Settings.load();
            const shifts = getShifts(settings);
            const tables = await Table.find();

            const bookings = (shifts.length === 0) ? [] : await getActiveBookings(Booking.getRepository().manager, settings, {
                startAt: new Date(Math.min(...shifts.map(({ startAt }) => startAt.getTime()))),
                endAt: new Date(Math.max(...shifts.map(({ endAt }) => endAt.getTime())))
            });

            // Restituisco tutti i turni, indicando quelli in cui c'è posto
            res.json({
                maxPeople: Math.max(0, ...tables.map(({ seats }) => seats.length)),
                shifts: shifts.map((shift) => ({ ...shift, available: findTable(settings, tables, bookings, shift, people) != undefined }))
            });
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static getMine = async (req: Request, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Restituisco le prenotazioni del cliente, dalla più recente
            res.json(await Booking.find({ relations: { table: true }, where: { userId: res.locals.session!.userId }, order: { startAt: 'DESC', id: 'DESC' }, take: 50 }));
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static getList = async (req: Request & { query: { day?: string } }, res: Response, next: NextFunction) => {
        try {
            const { day } = req.query;
            const { bookingsEnabled } = await Settings.load();

            if(day !== undefined && typeof day !== 'string')
                throw new RestException('Invalid value', undefined, 400);

            // La mappa dei tavoli richiede sempre l'elenco: se la sagra non accetta prenotazioni è vuoto
            if(!bookingsEnabled) {
                res.json([]);
                return;
            }

            // Senza un giorno, restituisco quelle in corso e delle prossime ore, da mostrare sulla mappa
            const bookings = await Booking.find({
                relations: { table: true },
                where: (day !== undefined) ? { day } : {
                    cancelledAt: IsNull(),
                    endAt: MoreThan(new Date()),
                    startAt: LessThan(new Date(Date.now() + DAY))
                },
                order: { startAt: 'ASC', id: 'ASC' }
            });

            res.json(bookings);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static countUpcoming = async (req: Request, res: Response, next: NextFunction) => {
        try {
            // Prenotazioni che non sarebbero più visibili disattivandole
            res.json({ count: await Booking.countBy({ cancelledAt: IsNull(), arrivedAt: IsNull(), endAt: MoreThan(new Date()) }) });
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static insert = async (req: Request & { body: { startAt: string, people: number, name?: string, phone?: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo e valido il body
            const { startAt } = req.body as { startAt: string };
            const people = parsePeople(req.body.people);
            const { user } = res.locals.session!;

            // Lo staff prenota per chi telefona, un cliente solo per sé
            const customer = (user.roleName === 'User') ? user : null;
            const name = (customer != null) ? `${customer.name} ${customer.surname}` : parseName(req.body.name);
            const phone = (customer != null) ? null : parsePhone(req.body.phone);

            const booking = await exclusive(async (transaction, settings) => {
                const { manager } = transaction;

                // Il turno deve esistere e non essere ancora iniziato
                const shift = getShifts(settings).find((shift) => shift.startAt.toISOString() === startAt);

                if(shift == undefined)
                    throw new RestException('The shift is no longer available', undefined, 409);

                const bookings = await getActiveBookings(manager, settings, shift);

                if(customer != null && bookings.some(({ userId }) => userId === customer.id))
                    throw new RestException('You already have a booking in this shift', undefined, 409);

                const table = findTable(settings, await manager.find(Table), bookings, shift, people);

                if(table == undefined)
                    throw new RestException('There are not enough seats in this shift', undefined, 409);

                const booking = new Booking();
                booking.day = shift.day;
                booking.startAt = shift.startAt;
                booking.endAt = shift.endAt;
                booking.people = people;
                booking.name = name;
                booking.phone = phone;
                booking.arrivedAt = null;
                booking.cancelledAt = null;
                booking.groupId = null;
                booking.userId = customer?.id ?? null;
                booking.tableId = table.id;
                await manager.save(booking);

                booking.table = table;

                return booking;
            });

            // Mando la conferma, senza far attendere la risposta
            if(customer != null)
                Mail.send('booking-confirmation', customer.email, customer.language, { name: customer.name, ...describe(booking, customer.language), url: getAppUrl('home/bookings') });

            refreshBookings(booking.userId);

            // Restituisco la prenotazione
            res.json(booking);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static update = async (req: Request & { params: { id: string }, body: { tableId: number } }, res: Response, next: NextFunction) => {
        try {
            // Estrapolo gli id
            const id = parseId(req.params.id);
            const tableId = parseId(req.body.tableId);

            const booking = await exclusive(async (transaction, settings) => {
                const booking = await getOpenBooking(transaction, id);
                const table = await transaction.manager.findOneBy(Table, { id: tableId });

                if(table == undefined)
                    throw new RestException('Table not found', undefined, 404);

                // Controllo che le altre prenotazioni lascino abbastanza posti
                const bookings = (await getActiveBookings(transaction.manager, settings, booking, { tableId })).filter((other) => other.id !== id);

                if(getFreeSeats(table, bookings, booking) < booking.people)
                    throw new RestException('The table does not have enough free seats', undefined, 409);

                booking.table = table;
                booking.tableId = table.id;

                return await transaction.manager.save(booking);
            });

            refreshBookings(booking.userId);

            // Restituisco la prenotazione
            res.json(booking);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static cancel = async (req: Request & { params: { id: string } }, res: Response & { locals: { session?: Session } }, next: NextFunction) => {
        try {
            // Estrapolo l'id
            const id = parseId(req.params.id);
            const { user } = res.locals.session!;
            const isCustomer = (user.roleName === 'User');

            const booking = await exclusive(async (transaction) => {
                // Un cliente può annullare solo le proprie prenotazioni
                const booking = await getOpenBooking(transaction, id, isCustomer ? user.id : undefined);
                booking.cancelledAt = new Date();

                return await transaction.manager.save(booking);
            });

            // Se è stato lo staff ad annullare, avviso il cliente
            if(!isCustomer && booking.user != undefined)
                Mail.send('booking-cancelled', booking.user.email, booking.user.language, { name: booking.user.name, ...describe(booking, booking.user.language), url: getAppUrl('home/bookings') });

            refreshBookings(booking.userId);

            // Restituisco 204 No Content
            res.status(204).end();
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static getOrders = async (req: Request & { params: { id: string } }, res: Response, next: NextFunction) => {
        try {
            const booking = await Booking.findOneBy({ id: parseId(req.params.id) });

            if(booking == undefined)
                throw new RestException('Booking not found', undefined, 404);

            // Ottengo gli ordini recenti del cliente che non sono ancora stati portati a un tavolo: chi ha telefonato non ne ha
            const orders = (booking.userId == null) ? [] : await Order.find({
                relations: { plates: true },
                where: { userId: booking.userId, groupId: IsNull(), createdAt: MoreThan(new Date(Date.now() - 7 * DAY)) },
                order: { id: 'ASC' }
            });

            res.json(orders);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

    static arrive = async (req: Request & { params: { id: string }, body: { ordersId?: number[] } }, res: Response, next: NextFunction) => {
        try {
            // Estrapolo e valido i parametri
            const id = parseId(req.params.id);
            const { ordersId = [] } = req.body as { ordersId?: number[] };

            if(!Array.isArray(ordersId) || ordersId.some((orderId) => !Number.isInteger(orderId) || orderId < 1))
                throw new RestException('Invalid orders id', undefined, 400);

            const { booking, group, table } = await exclusive(async (transaction, settings) => {
                const { manager } = transaction;
                const booking = await getOpenBooking(transaction, id);

                if(booking.startAt.getTime() - Date.now() > DAY / 2)
                    throw new RestException('The booking is not for today', undefined, 409);

                const table = await manager.findOne(Table, { relations: { users: true, groups: { orders: { plates: true } } }, where: { id: booking.tableId } });

                if(table == undefined)
                    throw new RestException('Table not found', undefined, 404);

                // Al tavolo possono esserci clienti senza prenotazione, oppure altri prenotati che devono ancora arrivare
                const expected = (await getActiveBookings(manager, settings, booking, { tableId: table.id })).filter((other) => other.id !== id && other.arrivedAt == null);
                const occupied = table.groups.reduce((acc, group) => acc + getPeople(group), 0);

                if(getFreeSeats(table, expected, booking) - occupied < booking.people)
                    throw new RestException('The table does not have enough free seats', undefined, 409);

                // Collego solo gli ordini del cliente non ancora portati a un tavolo
                const orders = (ordersId.length === 0 || booking.userId == null) ? [] : await manager.find(Order, { relations: { plates: true }, where: { id: In(ordersId), userId: booking.userId, groupId: IsNull() } });

                if(orders.length !== new Set(ordersId).size)
                    throw new RestException('Invalid orders', undefined, 400);

                // Creo il gruppo al tavolo
                const group = new Group();
                group.name = booking.name;
                group.color = COLORS[booking.id % COLORS.length];
                group.people = booking.people;
                group.tableId = table.id;
                group.orders = orders;
                await manager.save(group);

                booking.arrivedAt = new Date();
                booking.groupId = group.id;
                await manager.save(booking);

                return { booking, group, table };
            });

            // Sollevo l'evento per un nuovo gruppo
            emit({ ids: { include: table.users.map(({ id }) => id) }, roles: { include: [ 'Receptionist', 'Administrator' ] } }, 'group:add', group);
            refreshBookings(booking.userId);

            // Restituisco la prenotazione
            res.json(booking);
        } catch (exception) {
            // Continuo lo stack per gestire l'eccezione
            next(exception);
        }
    }

}
