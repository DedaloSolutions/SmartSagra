import { Injectable } from '@angular/core';
import { Booking, BookingStatus, Category, Group, Order, Plate, PlateAmount, PlateStatus, Settings, Table } from 'src/models';
import { Subject } from 'rxjs';
import { UserService } from '../user/user.service';

@Injectable({
  providedIn: 'root'
})
export class DataService {
  public readonly placeId: number = 1; // Id del piatto che rappresenta il coperto
  public currentOrder: Omit<Order, 'id' | 'createdAt'> = { plates: [] }; // Usato da User
  public addToOrder?: number; // Ordine già inviato a cui il cliente sta aggiungendo dei piatti
  public categories: Category[] = []; // Usato da User, Cashier, Administrator
  public plates: Plate[] = []; // Usato da User, Cashier, Waiter, Administrator
  public fullscreen: boolean = false; // Nasconde il menu negli schermi della cucina
  public tables: Table[] = []; // Usato da Receptionist, Waiter, Administrator

  public bookings: Booking[] = []; // Prenotazioni in corso e delle prossime ore, usate da Receptionist e Administrator
  public settings: Settings = { paymentRequired: false, bookingsEnabled: true, days: [], openAt: '', closeAt: '', shiftDuration: 0, bookableQuota: 0, holdMinutes: 0 };
  public now: number = Date.now(); // Aggiornato di continuo, perché lo stato delle prenotazioni dipende dall'ora

  public readonly soldOut = new Subject<Plate>(); // Emette i piatti appena esauriti

  public reloading: Promise<void> = Promise.resolve(); // Termina quando i dati sono aggiornati dopo una riconnessione

  private readonly retryDelay: number = 2000;
  private reload?: () => Promise<void>;
  private loadBookings?: () => Promise<void>;

  constructor() {
    setInterval(() => this.now = Date.now(), 15000);
  }

  async init(user: UserService) {
    // Verifico che l'utente sia loggato
    if(user.data == undefined)
      throw new Error('The user is not logged');


    // Ottengo i dati iniziali
    await this.load(user);

    // Dopo una riconnessione li ricarico, perché gli eventi nel frattempo sono andati persi
    this.reload = () => this.reloading = this.retryLoad(user);
    user.socket?.on('connect', this.reload);

    user.socket?.on('settings:edit', this.onSettingsEdit);

    // Aggiungo l'evento in caso di aggiunta, modifica o eliminazione di un piatto
    user.socket?.on('plate:add', this.onPlateAdd);
    user.socket?.on('plate:edit', this.onPlateEdit);
    user.socket?.on('plate:delete', this.onPlateDelete);
    user.socket?.on('plate:order', this.onPlateOrder);

    // Se l'utente è un cliente, un cassiere o un'amministratore
    if(this.usesCategories(user)) {
      user.socket?.on('category:add', this.onCategoryAdd);
      user.socket?.on('category:edit', this.onCategoryEdit);
      user.socket?.on('category:delete', this.onCategoryDelete);
      user.socket?.on('category:order', this.onCategoryOrder);
    }

    // Se l'utente è un receptionist, un cameriere o un'amministratore
    if(this.usesTables(user)) {
      user.socket?.on('table:add', this.onTableAdd);
      user.socket?.on('table:edit', this.onTableEdit);
      user.socket?.on('table:delete', this.onTableDelete);

      user.socket?.on('group:add', this.onGroupAdd);
      user.socket?.on('group:edit', this.onGroupEdit);
      user.socket?.on('group:delete', this.onGroupDelete);

      user.socket?.on('order:add', this.onOrderAdd);
      user.socket?.on('order:edit', this.onOrderEdit);
      user.socket?.on('order:delete', this.onOrderDelete);
    }

    // Se l'utente è un receptionist o un'amministratore
    if(this.usesBookings(user)) {
      this.loadBookings = async () => {
        this.bookings = await user.api('GET', 'booking/list', { reject: false }) ?? this.bookings;
      };

      user.socket?.on('booking:refresh', this.loadBookings);
    }
  }

  private usesCategories({ data }: UserService): boolean {
    return ['User', 'Cashier', 'Administrator'].includes(data!.user.role);
  }

  private usesTables({ data }: UserService): boolean {
    return ['Receptionist', 'Waiter', 'Administrator'].includes(data!.user.role);
  }

  private usesBookings({ data }: UserService): boolean {
    return ['Receptionist', 'Administrator'].includes(data!.user.role);
  }

  /**
   * Carica tutti i dati usati dal ruolo dell'utente
   */
  private async load(user: UserService): Promise<void> {
    const [ settings, plates, categories, tables, bookings ]: [ Settings, Plate[], Category[] | undefined, Table[] | undefined, Booking[] | undefined ] = await Promise.all([
      user.api('GET', 'settings'),
      user.api('GET', 'plate/list'),
      this.usesCategories(user) ? user.api('GET', 'category/list') : undefined,
      this.usesTables(user) ? user.api('GET', 'table/list') : undefined,
      // Le prenotazioni sono mostrate sulla mappa
      this.usesBookings(user) ? user.api('GET', 'booking/list', { reject: false }) : undefined
    ]);

    // Nel frattempo l'utente può essere uscito
    if(user.data == undefined)
      return;

    this.settings = settings;
    this.plates = plates;
    this.categories = categories ?? this.categories;
    this.bookings = bookings ?? this.bookings;

    // Aggiorno i tavoli già presenti senza sostituirli, perché uno potrebbe essere selezionato
    if(tables != undefined)
      this.tables = tables.map((table) => {
        const current = this.tables.find(({ id }) => id === table.id);

        return (current == undefined) ? table : Object.assign(current, table);
      });

    // Tolgo dal carrello i piatti eliminati: l'array è lo stesso mostrato nella pagina
    for(let i = this.currentOrder.plates.length - 1; i >= 0; i--)
      if(!plates.some(({ id }) => id === this.currentOrder.plates[i].id))
        this.currentOrder.plates.splice(i, 1);
  }

  /**
   * Ricarica i dati e, se la rete è ancora instabile, riprova finché la connessione resta aperta
   */
  private async retryLoad(user: UserService): Promise<void> {
    while(user.data != undefined && user.socket?.connected)
      try {
        await this.load(user);
        return;
      } catch (exception) {
        await new Promise((resolve) => setTimeout(resolve, this.retryDelay));
      }
  }

  async destroy(user: UserService) {
    // Il carrello non deve passare all'utente successivo
    this.currentOrder = { plates: [] };
    this.addToOrder = undefined;

    user.socket?.off('connect', this.reload);
    this.reload = undefined;

    // I dati dipendono dal ruolo, quindi non devono passare all'utente successivo
    this.categories = [];
    this.plates = [];
    this.tables = [];

    user.socket?.off('settings:edit', this.onSettingsEdit);

    user.socket?.off('booking:refresh', this.loadBookings);
    this.loadBookings = undefined;
    this.bookings = [];

    user.socket?.off('category:add', this.onCategoryAdd);
    user.socket?.off('category:edit', this.onCategoryEdit);
    user.socket?.off('category:delete', this.onCategoryDelete);
    user.socket?.off('category:order', this.onCategoryOrder);

    user.socket?.off('plate:add', this.onPlateAdd);
    user.socket?.off('plate:edit', this.onPlateEdit);
    user.socket?.off('plate:delete', this.onPlateDelete);
    user.socket?.off('plate:order', this.onPlateOrder);
    
    user.socket?.off('table:add', this.onTableAdd);
    user.socket?.off('table:edit', this.onTableEdit);
    user.socket?.off('table:delete', this.onTableDelete);

    user.socket?.off('group:add', this.onGroupAdd);
    user.socket?.off('group:edit', this.onGroupEdit);
    user.socket?.off('group:delete', this.onGroupDelete);

    user.socket?.off('order:add', this.onOrderAdd);
    user.socket?.off('order:edit', this.onOrderEdit);
    user.socket?.off('order:delete', this.onOrderDelete);
  }


  /**
   * Ottiene il piatto di un ordine. Per gli ordini già inviati usa nome e prezzo salvati, anche se il piatto è stato eliminato
   */
  getOrderedPlate({ id, name, price }: PlateAmount): Plate {
    const plate = this.plates.find((plate) => plate.id === id);

    return {
      id,
      name: name ?? plate?.name ?? '',
      price: price ?? plate?.price ?? 0,
      categoryId: plate?.categoryId ?? 0,
      description: plate?.description ?? '',
      allergens: plate?.allergens ?? [],
      soldOut: plate?.soldOut ?? false
    };
  }

  /**
   * Calcola il totale di un ordine, senza la parte offerta dalla sagra. È in centesimi per non perdere precisione
   */
  getTotal(plates: PlateAmount[]): number {
    return (plates.reduce((acc, plate) => acc + plate.amount * Math.round(this.getOrderedPlate(plate).price * 100), 0) - Math.round(this.getOffered(plates) * 100)) / 100;
  }

  /**
   * Calcola quanto è offerto dalla sagra, nei piatti che ne sostituiscono uno finito che costava meno
   */
  getOffered(plates: PlateAmount[]): number {
    return plates.reduce((acc, { info }) => acc + info.reduce((acc, { offered }) => acc + Math.round((offered ?? 0) * 100), 0), 0) / 100;
  }

  /**
   * Calcola quanto il cliente deve ritirare in cassa, se ha pagato più del totale
   */
  getCredit(...orders: Array<Pick<Order, 'plates' | 'paid'>>): number {
    return orders.reduce((acc, { plates, paid }) => acc + Math.max(0, Math.round(((paid ?? 0) - this.getTotal(plates)) * 100)), 0) / 100;
  }

  /**
   * Calcola quanto resta da pagare di uno o più ordini
   */
  getDue(...orders: Array<Pick<Order, 'plates' | 'paid'>>): number {
    return orders.reduce((acc, { plates, paid }) => acc + Math.max(0, Math.round((this.getTotal(plates) - (paid ?? 0)) * 100)), 0) / 100;
  }

  /**
   * Conta le porzioni di uno o più piatti ordinati per ogni stato, dal meno al più avanzato, a partire da quelle da sostituire.
   * I coperti sono esclusi, perché non passano dalla cucina
   */
  getStatuses(plates: PlateAmount[]): Array<{ status: PlateStatus, amount: number }> {
    const infos = plates.filter(({ id }) => id !== this.placeId).reduce((acc, { info }) => [ ...acc, ...info ], [] as PlateAmount['info']);

    return (['unavailable', 'new', 'sent', 'ready', 'delivered'] as PlateStatus[])
      .map((status) => ({ status, amount: infos.filter((info) => info.status === status).length }))
      .filter(({ amount }) => amount > 0);
  }

  /**
   * Ottiene l'etichetta di uno stato da mostrare al cliente
   */
  getCustomerStatus(status: PlateStatus): string {
    return { unavailable: 'To be replaced', new: 'Received', sent: 'In preparation', ready: 'Ready', delivered: 'Delivered' }[status];
  }


  /**
   * Ottiene lo stato di una prenotazione: è scaduta se il cliente non è arrivato entro il ritardo massimo
   */
  getBookingStatus({ startAt, arrivedAt, cancelledAt }: Booking): BookingStatus {
    if(cancelledAt != undefined)
      return 'cancelled';

    if(arrivedAt != undefined)
      return 'arrived';

    return (new Date(startAt).getTime() + this.settings.holdMinutes * 60000 > this.now) ? 'booked' : 'expired';
  }

  getBookingLabel(booking: Booking): string {
    return { booked: 'Confirmed', expired: 'Not arrived in time, seats released', arrived: 'Arrived', cancelled: 'Booking cancelled' }[this.getBookingStatus(booking)];
  }

  /**
   * Conta le persone di un gruppo: quelle prenotate, oppure i coperti ordinati
   */
  getPeople({ people, orders }: Group): number {
    return people ?? orders.reduce((acc, { plates }) => acc + (plates.find(({ id }) => id === this.placeId)?.amount ?? 0), 0);
  }

  /**
   * Ottiene le prenotazioni per cui un tavolo va tenuto libero: quelle che iniziano entro la durata di un turno
   */
  getTableBookings({ id }: Table): Booking[] {
    return this.bookings.filter((booking) =>
      booking.table?.id === id &&
      this.getBookingStatus(booking) === 'booked' &&
      new Date(booking.startAt).getTime() - this.now < this.settings.shiftDuration * 60000
    );
  }

  /**
   * Conta i posti da tenere liberi, considerando il turno più affollato
   */
  getReservedSeats(table: Table): number {
    const shifts = this.getTableBookings(table).reduce((acc, { startAt, people }) => ({ ...acc, [startAt]: (acc[startAt] ?? 0) + people }), {} as { [startAt: string]: number });

    return Math.max(0, ...Object.values(shifts));
  }

  /**
   * Indica se a un tavolo c'è un piatto finito in cucina, che il cameriere deve sostituire
   */
  needsWaiter({ groups }: Table): boolean {
    return groups.some(({ orders }) => orders.some(({ plates }) => plates.some(({ info }) => info.some(({ status }) => status === 'unavailable'))));
  }

  getTableStatus(table: Table): 'free' | 'booked' | 'occupied' {
    if(table.groups.length > 0)
      return 'occupied';

    return (this.getTableBookings(table).length > 0) ? 'booked' : 'free';
  }


  private onSettingsEdit = (settings: Settings) => {
    this.settings = settings;

    // Le prenotazioni possono essere state attivate o disattivate
    this.loadBookings?.();
  }


  /**
   * Dispone gli elementi indicati nell'ordine scelto, senza spostare gli altri
   */
  private sort<T extends { id: number }>(items: T[], ids: number[]): T[] {
    const sorted = items.filter(({ id }) => ids.includes(id)).sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

    return items.map((item) => ids.includes(item.id) ? sorted.shift()! : item);
  }

  onCategoryAdd = (category: Category) => {
    this.categories.push(category);
  }

  onCategoryEdit = (category: Category) => {
    this.categories = this.categories.map((current) => (current.id === category.id) ? category : current);
  }

  onCategoryDelete = (categoryId: number) => {
    this.categories = this.categories.filter(({ id }) => id !== categoryId);
  }

  onCategoryOrder = (ids: number[]) => {
    this.categories = this.sort(this.categories, ids);
  }


  onPlateAdd = (plate: Plate) => {
    // Aggiungo il piatto all'array
    this.plates.push(plate);

    // Riassegno l'array dei piatti per aggiornare eventuali pipe
    this.plates = [ ...this.plates ];
  }

  onPlateOrder = (ids: number[]) => {
    this.plates = this.sort(this.plates, ids);
  }

  onPlateEdit = (plate: Plate) => {
    // Cerco il piatto nell'array
    const index = this.plates.findIndex(({ id }) => id === plate.id);

    if(index === -1)
      return;

    // Aggiorno il piatto
    const { soldOut: wasSoldOut, categoryId } = this.plates[index];

    // In una nuova categoria va in fondo
    if(plate.categoryId === categoryId)
      this.plates[index] = plate;
    else {
      this.plates.splice(index, 1);
      this.plates.push(plate);
    }

    // Riassegno l'array dei piatti per aggiornare eventuali pipe
    this.plates = [ ...this.plates ];

    if(plate.soldOut && !wasSoldOut)
      this.soldOut.next(plate);
  }

  onPlateDelete = (plateId: number) => {
    // Rimuovo il piatto dall'ordine in corso, perché non è più ordinabile
    const orderIndex = this.currentOrder.plates.findIndex(({ id }) => id === plateId);

    if(orderIndex !== -1)
      this.currentOrder.plates.splice(orderIndex, 1);

    // Cerco il piatto nell'array
    const index = this.plates.findIndex(({ id }) => id === plateId);

    if(index === -1)
      return;

    // Rimuovo il piatto
    this.plates.splice(index, 1);

    // Riassegno l'array dei piatti per aggiornare eventuali pipe
    this.plates = [ ...this.plates ];
  }


  private onTableAdd = (table: Table) => {
    // Aggiungo il tavolo all'array
    this.tables.push(table);
  }

  private onTableEdit = (table: Table) => {
    // Ottengo l'indice del tavolo
    const index = this.tables.findIndex(({ id }) => id === table.id);

    if(index === -1)
      return;

    // Aggiorno il tavolo
    this.tables[index] = table;
  }

  private onTableDelete = (tableId: number) => {
    // Ottengo l'indice del tavolo
    const index = this.tables.findIndex(({ id }) => id === tableId);

    if(index === -1)
      return;

    // Elimino il tavolo
    this.tables.splice(index, 1);
  }


  private onGroupAdd = (group: Group) => {
    // Cerco il tavolo a cui è collegato il gruppo
    const table = this.tables.find(({ id }) => id === group.tableId);

    if(table == undefined)
      return;

    // Aggiungo il gruppo al tavolo
    table.groups.push(group);
  }

  private onGroupEdit = (group: Group) => {
    // Cerco il tavolo a cui è collegato il gruppo
    const table = this.tables.find(({ id }) => id === group.tableId);

    if(table == undefined)
      return;

    // Cerco l'indice del gruppo
    const index = table.groups.findIndex(({ id }) => id === group.id);

    if(index === -1)
      return;

    // Aggiorno il gruppo
    table.groups[index] = group;
  }

  private onGroupDelete = (groupId: number) => {
    // Cerco il tavolo a cui è collegato il gruppo
    const table = this.tables.find(({ groups }) => groups.some(({ id }) => id === groupId));

    if(table == undefined)
      return;

    // Cerco l'indice del gruppo
    const index = table.groups.findIndex(({ id }) => id === groupId);

    if(index === -1)
      return;

    // Elimino il gruppo
    table.groups.splice(index, 1);

    // Aggiorno il tavolo
    table.seats = table.seats.map((seat) => (seat === groupId) ? null : seat);
  }


  private onOrderAdd = (order: Order) => {
    // Se l'ordine non è associato a nessun gruppo, lo ignoro
    if(order.groupId == undefined)
      return;

    // Ottengo il gruppo
    const group = this.tables.reduce((acc, { groups }) => [ ...acc, ...groups ], [] as Group[]).find(({ id }) => id === order.groupId);

    if(group == undefined)
      return;

    // Inserisco l'ordine
    group.orders.push(order);
  }

  onOrderEdit = (order: Order) => {
    // Ottengo il gruppo
    const group = this.tables.reduce((acc, { groups }) => [ ...acc, ...groups ], [] as Group[]).find(({ orders }) => orders.some(({ id }) => id === order.id));

    if(group == undefined)
      return;

    // Ottengo l'indice dell'ordine
    const index = group.orders.findIndex(({ id }) => id === order.id);

    if(index === -1)
      return;

    // Aggiorno l'ordine
    group.orders[index] = order;
  }

  private onOrderDelete = (orderId: number) => {
    // Ottengo il gruppo
    const group = this.tables.reduce((acc, { groups }) => [ ...acc, ...groups ], [] as Group[]).find(({ orders }) => orders.some(({ id }) => id === orderId));

    if(group == undefined)
      return;

    // Ottengo l'indice dell'ordine
    const index = group.orders.findIndex(({ id }) => id === orderId);

    if(index === -1)
      return;

    // Elimino l'ordine
    group.orders.splice(index, 1);
  }
}
