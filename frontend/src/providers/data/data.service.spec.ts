import { Booking, Group, Order, Plate, PlateAmount, Table } from 'src/models';
import { UserService } from '../user/user.service';
import { DataService } from './data.service';

const NOW = new Date('2026-07-01T17:00:00Z').getTime();

const getTime = (minutes: number): string => new Date(NOW + minutes * 60000).toISOString();

const getPlate = (id: number, name: string, price: number) => ({ id, name, price, categoryId: 1, description: '', allergens: [], soldOut: false }) as Plate;

const getItem = (id: number, statuses: string[], data: object = {}) => ({ id, amount: statuses.length, info: statuses.map((status) => ({ status, notes: '' })), ...data }) as PlateAmount;

const getBooking = (id: number, data: object = {}) => ({ id, people: 2, startAt: getTime(30), endAt: getTime(90), table: { id: 1, name: 'Tavolo 1' }, ...data }) as unknown as Booking;

const getTable = (id: number, groups: Group[] = []) => ({ id, name: 'Tavolo ' + id, seats: [ null, null, null, null ], groups }) as unknown as Table;

/**
 * Sostituisce il server: gli eventi vengono inviati dal test
 */
class FakeServer {
  readonly listeners: { [event: string]: Array<(value?: any) => any> } = {};
  readonly user: UserService;
  failures: number = 0; // Richieste che devono fallire

  constructor(role: string, public responses: { [path: string]: unknown }) {
    this.user = {
      data: { user: { role } },
      api: async (_method: string, path: string) => {
        if(this.failures > 0) {
          this.failures--;
          throw new Error('Rete non disponibile');
        }

        return structuredClone(this.responses[path]);
      },
      socket: {
        connected: true,
        on: (event: string, listener: () => any) => (this.listeners[event] ??= []).push(listener),
        off: (event: string, listener: () => any) => this.listeners[event] = (this.listeners[event] ?? []).filter((current) => current !== listener)
      }
    } as unknown as UserService;
  }

  async emit(event: string, value?: unknown): Promise<void> {
    await Promise.all((this.listeners[event] ?? []).map((listener) => listener(value)));
  }
}

describe('DataService', () => {
  let data: DataService;

  beforeEach(() => {
    data = new DataService();
    data.now = NOW;
    data.settings = { ...data.settings, shiftDuration: 60, holdMinutes: 20 };
    data.plates = [ getPlate(1, 'Coperto', 1.5), getPlate(2, 'Lasagne', 9), getPlate(3, 'Acqua', 0.1) ];
  });

  describe('ordine del menu', () => {
    const getIds = () => data.plates.map(({ id }) => id);

    it('dispone i piatti di una categoria senza spostare gli altri', () => {
      data.plates = [ getPlate(1, 'Coperto', 1), getPlate(2, 'Ragù', 6), { ...getPlate(3, 'Bunet', 2), categoryId: 2 }, getPlate(4, 'Funghi', 6) ];
      data.onPlateOrder([ 4, 2, 1 ]);

      expect(getIds()).toEqual([ 4, 2, 3, 1 ]);
    });

    it('porta in fondo un piatto solo se cambia categoria', () => {
      data.onPlateEdit(getPlate(2, 'Lasagne al forno', 9.5));
      expect(getIds()).toEqual([ 1, 2, 3 ]);

      data.onPlateEdit({ ...getPlate(2, 'Lasagne al forno', 9.5), categoryId: 2 });
      expect(getIds()).toEqual([ 1, 3, 2 ]);
    });
  });

  describe('importi', () => {
    it('calcola il totale senza errori di arrotondamento', () => {
      expect(data.getTotal([ getItem(3, [ 'new', 'new', 'new' ]) ])).toBe(0.3);
      expect(data.getTotal([ getItem(2, [ 'new', 'new' ]), getItem(1, [ 'new' ]) ])).toBe(19.5);
      expect(data.getTotal([])).toBe(0);
    });

    it('usa nome e prezzo salvati nell\'ordine, anche se il piatto è cambiato o eliminato', () => {
      expect(data.getTotal([ getItem(2, [ 'new' ], { name: 'Lasagne', price: 7 }), getItem(99, [ 'new' ], { name: 'Torta', price: 4 }) ])).toBe(11);
      expect(data.getOrderedPlate(getItem(99, [ 'new' ], { name: 'Torta', price: 4 })).name).toBe('Torta');
    });

    it('calcola quanto resta da pagare di più ordini', () => {
      const plates = [ getItem(2, [ 'new' ]) ];

      expect(data.getDue({ plates })).toBe(9);
      expect(data.getDue({ plates, paid: 8.9 })).toBe(0.1);
      expect(data.getDue({ plates, paid: 9 })).toBe(0);

      // Un importo in eccesso su un ordine non paga gli altri
      expect(data.getDue({ plates, paid: 12 }, { plates })).toBe(9);
    });
  });

  describe('piatti finiti dopo l\'ordine', () => {
    const offered = { ...getItem(2, [ 'sent' ]), info: [ { status: 'sent', notes: '', offered: 0.1 } ] } as PlateAmount;

    it('la parte offerta dalla sagra non si paga', () => {
      expect(data.getOffered([ offered, offered ])).toBe(0.2);
      expect(data.getTotal([ offered, getItem(3, [ 'new', 'new' ]) ])).toBe(9.1);
      expect(data.getDue({ plates: [ offered ], paid: 8.9 })).toBe(0);
    });

    it('calcola quanto va ritirato in cassa', () => {
      expect(data.getCredit({ plates: [ offered ], paid: 11.1 })).toBe(2.2);
      expect(data.getCredit({ plates: [], paid: 9 })).toBe(9);

      // Quanto manca a un ordine non riduce il rimborso di un altro
      expect(data.getCredit({ plates: [ offered ], paid: 11.1 }, { plates: [ offered ] })).toBe(2.2);
    });

    it('segnala i tavoli in cui un piatto va sostituito', () => {
      const getGroup = (status: string) => ({ orders: [ { plates: [ getItem(2, [ 'sent', status ]) ] } ] }) as unknown as Group;

      expect(data.needsWaiter(getTable(1, [ getGroup('ready') ]))).toBe(false);
      expect(data.needsWaiter(getTable(1, [ getGroup('ready'), getGroup('unavailable') ]))).toBe(true);
    });
  });

  it('conta le porzioni per stato, senza i coperti', () => {
    expect(data.getStatuses([ getItem(1, [ 'delivered' ]), getItem(2, [ 'ready', 'new', 'ready' ]), getItem(3, [ 'sent' ]) ])).toEqual([
      { status: 'new', amount: 1 }, { status: 'sent', amount: 1 }, { status: 'ready', amount: 2 }
    ]);
  });

  it('conta le persone prenotate, oppure i coperti', () => {
    const orders = [ { plates: [ getItem(1, [ 'new', 'new' ]) ] }, { plates: [ getItem(2, [ 'new' ]) ] }, { plates: [ getItem(1, [ 'new' ]) ] } ];

    expect(data.getPeople({ orders } as Group)).toBe(3);
    expect(data.getPeople({ orders, people: 6 } as Group)).toBe(6);
  });

  describe('prenotazioni e tavoli', () => {
    it('una prenotazione scade dopo il ritardo massimo', () => {
      expect(data.getBookingStatus(getBooking(1, { startAt: getTime(-19) }))).toBe('booked');
      expect(data.getBookingStatus(getBooking(1, { startAt: getTime(-20) }))).toBe('expired');
      expect(data.getBookingStatus(getBooking(1, { startAt: getTime(-60), arrivedAt: getTime(-55) }))).toBe('arrived');
      expect(data.getBookingStatus(getBooking(1, { cancelledAt: getTime(-1) }))).toBe('cancelled');
    });

    it('un tavolo è prenotato solo se il turno è vicino', () => {
      data.bookings = [ getBooking(1, { startAt: getTime(60) }) ];
      expect(data.getTableStatus(getTable(1))).toBe('free');

      data.now += 60000;
      expect(data.getTableStatus(getTable(1))).toBe('booked');
      expect(data.getTableStatus(getTable(2))).toBe('free');
      expect(data.getTableStatus(getTable(1, [ { id: 1 } as Group ]))).toBe('occupied');
    });

    it('tiene liberi i posti del turno più affollato', () => {
      data.bookings = [
        getBooking(1, { people: 2, startAt: getTime(-10) }), getBooking(2, { people: 3, startAt: getTime(-10) }), getBooking(3, { people: 4, startAt: getTime(50) }),
        getBooking(4, { people: 8, cancelledAt: getTime(-1) }), getBooking(5, { people: 8, table: { id: 2 } })
      ];

      expect(data.getReservedSeats(getTable(1))).toBe(5);
      expect(data.getReservedSeats(getTable(3))).toBe(0);
    });
  });

  describe('aggiornamenti in tempo reale', () => {
    const order = { id: 7, groupId: 1, plates: [] } as unknown as Order;
    let server: FakeServer;

    beforeEach(async () => {
      server = new FakeServer('Waiter', {
        settings: data.settings,
        'plate/list': data.plates,
        'table/list': [ getTable(1, [ { id: 1, tableId: 1, name: 'Rossi', orders: [ order ] } as unknown as Group ]), getTable(2) ]
      });
      await data.init(server.user);
    });

    it('aggiorna gli ordini del gruppo giusto', async () => {
      await server.emit('order:edit', { ...order, paid: 5 });
      await server.emit('order:edit', { ...order, id: 8, paid: 5 });
      expect(data.tables[0].groups[0].orders).toEqual([ { ...order, paid: 5 } ]);

      await server.emit('order:add', { ...order, id: 9 });
      expect(data.tables[0].groups[0].orders.map(({ id }) => id)).toEqual([ 7, 9 ]);
    });

    it('eliminando un gruppo libera i suoi posti', async () => {
      data.tables[0].seats = [ 1, 1, null, 2 ];
      await server.emit('group:delete', 1);

      expect(data.tables[0].groups).toEqual([]);
      expect(data.tables[0].seats).toEqual([ null, null, null, 2 ]);
    });

    it('dopo una riconnessione ricarica i dati, conservando i tavoli già aperti', async () => {
      const table = data.tables[0];
      data.currentOrder.plates.push(getItem(2, [ 'new' ]), getItem(3, [ 'new' ]));
      server.responses['plate/list'] = [ getPlate(2, 'Lasagne', 10) ];
      server.responses['table/list'] = [ { ...getTable(1), name: 'Sotto la quercia' } ];

      await server.emit('connect');

      expect(data.tables.length).toBe(1);
      expect(data.tables[0]).toBe(table);
      expect(table.name).toBe('Sotto la quercia');

      // I piatti eliminati nel frattempo vengono tolti dal carrello
      expect(data.currentOrder.plates.map(({ id }) => id)).toEqual([ 2 ]);
      expect(data.getTotal(data.currentOrder.plates)).toBe(10);
    });

    it('se il ricaricamento fallisce, riprova', async () => {
      (data as any).retryDelay = 1;
      server.responses['plate/list'] = [ getPlate(2, 'Lasagne', 10) ];
      server.failures = 5;

      await server.emit('connect');
      expect(data.plates.map(({ price }) => price)).toEqual([ 10 ]);
    });

    it('avvisa solo quando un piatto diventa esaurito', async () => {
      const names: string[] = [];
      data.soldOut.subscribe(({ name }) => names.push(name));

      await server.emit('plate:edit', { ...getPlate(2, 'Lasagne', 9), soldOut: true });
      await server.emit('plate:edit', { ...getPlate(2, 'Lasagne verdi', 9), soldOut: true });
      await server.emit('plate:edit', getPlate(2, 'Lasagne verdi', 9));

      expect(names).toEqual([ 'Lasagne' ]);
    });

    it('all\'uscita non lascia dati né ascoltatori all\'utente successivo', async () => {
      data.currentOrder.plates.push(getItem(2, [ 'new' ]));
      await data.destroy(server.user);

      expect([ data.currentOrder.plates, data.plates, data.tables, data.bookings, data.categories ]).toEqual([ [], [], [], [], [] ]);
      expect(Object.entries(server.listeners).filter(([ , listeners ]) => listeners.length > 0).map(([ event ]) => event)).toEqual([]);
    });
  });
});
