import { EntityManager, IsNull, LessThan, MoreThan } from 'typeorm';
import { Booking, Group, Settings, Table } from '../models';
import { Transaction } from './Transaction';

export interface Shift {
    day: string,
    startAt: Date,
    endAt: Date
}

type Interval = Pick<Shift, 'startAt' | 'endAt'>;

const PLACE_ID: number = 1; // Id del piatto che rappresenta il coperto

const toMinutes = (time: string): number => {
    const [ hours, minutes ] = time.split(':').map((value) => Number.parseInt(value));

    return hours * 60 + minutes;
}

const overlaps = (a: Interval, b: Interval): boolean => a.startAt < b.endAt && b.startAt < a.endAt;

/**
 * Calcola i turni di un giorno, in minuti dalla mezzanotte
 */
export function getShiftTimes({ openAt, closeAt, shiftDuration }: Pick<Settings, 'openAt' | 'closeAt' | 'shiftDuration'>): number[] {
    const open = toMinutes(openAt);
    let close = toMinutes(closeAt);

    // La sagra può chiudere dopo la mezzanotte
    if(close <= open)
        close += 24 * 60;

    const times: number[] = [];

    for(let time = open; time + shiftDuration <= close; time += shiftDuration)
        times.push(time);

    return times;
}

/**
 * Ottiene i turni che devono ancora iniziare
 */
export function getShifts(settings: Settings): Shift[] {
    const now = new Date();

    return settings.days.flatMap((day) => {
        const [ year, month, date ] = day.split('-').map((value) => Number.parseInt(value));

        return getShiftTimes(settings).map((time) => ({
            day,
            startAt: new Date(year, month - 1, date, 0, time),
            endAt: new Date(year, month - 1, date, 0, time + settings.shiftDuration)
        }));
    }).filter(({ startAt }) => startAt > now);
}

/**
 * Fa attendere le altre modifiche alle prenotazioni, così due richieste contemporanee non possono occupare gli stessi posti
 */
export function lockBookings({ manager }: Transaction): Promise<Settings> {
    return manager.findOneOrFail(Settings, { where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
}

/**
 * Controlla se una prenotazione occupa ancora dei posti: vengono liberati se il cliente non si presenta oppure quando lascia il tavolo
 */
export function isActive({ startAt, arrivedAt, cancelledAt, group }: Booking, { holdMinutes }: Settings): boolean {
    if(cancelledAt != null)
        return false;

    if(arrivedAt != null)
        return group != undefined && group.deletedAt == null;

    return startAt.getTime() + holdMinutes * 60000 > Date.now();
}

/**
 * Ottiene le prenotazioni attive che si sovrappongono all'intervallo indicato
 */
export async function getActiveBookings(manager: EntityManager, settings: Settings, { startAt, endAt }: Interval, where: { userId?: number, tableId?: number } = {}): Promise<Booking[]> {
    const bookings = await manager.find(Booking, {
        relations: ['group'],
        where: { ...where, cancelledAt: IsNull(), startAt: LessThan(endAt), endAt: MoreThan(startAt) }
    });

    return bookings.filter((booking) => isActive(booking, settings));
}

/**
 * Calcola i posti di un tavolo non prenotati in un turno
 */
export function getFreeSeats({ id, seats }: Table, bookings: Booking[], shift: Interval): number {
    return bookings
        .filter((booking) => booking.tableId === id && overlaps(booking, shift))
        .reduce((acc, { people }) => acc - people, seats.length);
}

/**
 * Sceglie il tavolo per una prenotazione: tra quelli abbastanza grandi, quello che lascia meno posti vuoti
 * @returns Il tavolo, oppure undefined se non c'è posto o se è stata raggiunta la quota prenotabile
 */
export function findTable(settings: Settings, tables: Table[], bookings: Booking[], shift: Interval, people: number): Table | undefined {
    const total = tables.reduce((acc, { seats }) => acc + seats.length, 0);
    const booked = bookings.filter((booking) => overlaps(booking, shift)).reduce((acc, { people }) => acc + people, 0);

    if(booked + people > Math.floor(total * settings.bookableQuota / 100))
        return undefined;

    return tables
        .map((table) => ({ table, free: getFreeSeats(table, bookings, shift) }))
        .filter(({ free }) => free >= people)
        .sort((a, b) => a.free - b.free || a.table.id - b.table.id)[0]?.table;
}

/**
 * Conta le persone di un gruppo: quelle prenotate, oppure i coperti ordinati
 */
export function getPeople({ people, orders }: Group): number {
    return people ?? (orders ?? []).reduce((acc, { plates }) => acc + (plates.find(({ plateId }) => plateId === PLACE_ID)?.amount ?? 0), 0);
}

/**
 * Controlla se le prenotazioni future di un tavolo entrano in un certo numero di posti
 */
export async function fitsBookings(manager: EntityManager, table: Table, seats: number): Promise<boolean> {
    const bookings = (await getActiveBookings(manager, await Settings.load(), { startAt: new Date(), endAt: new Date('9999-01-01') }, { tableId: table.id })).filter(({ arrivedAt }) => arrivedAt == null);

    return bookings.every((shift) => bookings.filter((booking) => overlaps(booking, shift)).reduce((acc, { people }) => acc + people, 0) <= seats);
}
