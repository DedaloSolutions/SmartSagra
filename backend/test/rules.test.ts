import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findTable, getFreeSeats, getShiftTimes } from '../src/common/bookings';
import { formatPrice, parseLanguage } from '../src/common/language';
import { getTotal } from '../src/common/payments';
import { canChangeStatus, changeStatus, mergeInfo } from '../src/common/plateStatus';
import { Booking, PlateAmount, Settings, Table } from '../src/models';

test('turni della giornata', () => {
    assert.deepEqual(getShiftTimes({ openAt: '19:00', closeAt: '22:30', shiftDuration: 90 }), [ 1140, 1230 ]);

    // Oltre la mezzanotte
    assert.deepEqual(getShiftTimes({ openAt: '22:00', closeAt: '01:00', shiftDuration: 60 }), [ 1320, 1380, 1440 ]);
    assert.deepEqual(getShiftTimes({ openAt: '19:00', closeAt: '19:30', shiftDuration: 60 }), []);
});

test('posti liberi e scelta del tavolo', () => {
    const shift = { startAt: new Date('2026-07-01T17:00:00Z'), endAt: new Date('2026-07-01T18:00:00Z') };
    const next = { startAt: shift.endAt, endAt: new Date('2026-07-01T19:00:00Z') };
    const tables = [ { id: 1, seats: Array(8) }, { id: 2, seats: Array(4) } ] as Table[];
    const bookings = [ { tableId: 2, people: 3, ...shift } ] as Booking[];
    const settings = { bookableQuota: 100 } as Settings;

    assert.equal(getFreeSeats(tables[1], bookings, shift), 1);

    // Un turno che inizia quando l'altro finisce non si sovrappone
    assert.equal(getFreeSeats(tables[1], bookings, next), 4);

    assert.equal(findTable(settings, tables, bookings, shift, 1)?.id, 2);
    assert.equal(findTable(settings, tables, bookings, shift, 2)?.id, 1);
    assert.equal(findTable(settings, tables, bookings, shift, 9), undefined);
    assert.equal(findTable({ bookableQuota: 30 } as Settings, tables, bookings, shift, 1), undefined);
});

test('totale senza errori di arrotondamento', () => {
    const plates = [ { amount: 3, price: 0.1 }, { amount: 1, price: 0.2 }, { amount: 3, price: 1.15 } ] as PlateAmount[];

    assert.equal(getTotal(plates), 3.95);
    assert.equal(getTotal([]), 0);
});

test('passaggi di stato di un piatto', () => {
    assert.ok(canChangeStatus('Waiter', 'new', 'sent'));
    assert.ok(canChangeStatus('Cook', 'ready', 'sent'));
    assert.ok(!canChangeStatus('Cook', 'new', 'sent'));
    assert.ok(!canChangeStatus('Waiter', 'sent', 'delivered'));
    assert.ok(!canChangeStatus('User', 'new', 'sent'));
    assert.ok(canChangeStatus('Cook', 'sent', 'unavailable'));
    assert.ok(!canChangeStatus('Cook', 'ready', 'unavailable'));
    assert.ok(!canChangeStatus('Waiter', 'unavailable', 'delivered'));
    assert.ok(!canChangeStatus('Administrator', 'delivered', 'new'));

    // Annullando un piatto pronto resta l'attesa originale
    const sentAt = '2026-07-01T17:00:00.000Z';
    assert.deepEqual(changeStatus({ status: 'ready', notes: '', sentAt, readyAt: sentAt }, 'sent'), { status: 'sent', notes: '', sentAt, readyAt: undefined });

    // Da una richiesta si accettano solo le note
    assert.deepEqual(mergeInfo([ { status: 'delivered', notes: 'a' }, { status: 'ready', notes: 'b' } ], [ { status: 'sent', notes: '' } ]), [ { status: 'sent', notes: 'a' }, { status: 'new', notes: 'b' } ]);
});

test('lingua e prezzi delle email', () => {
    assert.equal(parseLanguage('en-GB,en;q=0.9'), 'en');
    assert.equal(parseLanguage('IT'), 'it');
    assert.equal(parseLanguage('fr'), undefined);
    assert.equal(parseLanguage(undefined), undefined);

    assert.equal(formatPrice(1234.5, 'it'), '1234,50 €');
    assert.equal(formatPrice(8.5, 'en'), '€8.50');
});
