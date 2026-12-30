import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Group, Order, Table } from 'src/models';
import { AddOrderComponent } from './components/add-order/add-order.component';
import { UserListComponent } from './components/user-list/user-list.component';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';
import { Router } from '@angular/router';

@Component({
    selector: 'app-tables',
    templateUrl: './tables.page.html',
    styleUrls: ['./tables.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TablesPage implements AfterViewInit, OnDestroy {
  readonly minZoom: number = 0.3;
  readonly maxZoom: number = 2;
  readonly labels = { free: 'Free', booked: 'Booked', occupied: 'Occupied' };

  @ViewChild('map') map?: ElementRef<HTMLElement>;

  view?: 'map' | 'list'; // Finché non è scelta, dipende dallo schermo
  edit: boolean = false;
  selectedTable?: Table;

  currentOrders?: Order[];

  // Finché non è scelto, l'ingrandimento mostra tutti i tavoli
  private userZoom?: number;
  private pinch?: { distance: number, zoom: number };

  private size: { width: number, height: number } = { width: 0, height: 0 };
  private observer?: ResizeObserver;


  constructor(private alert: AlertController,
              private toast: ToastController,
              private modalCtrl: ModalController,
              private router: Router,
              private element: ElementRef<HTMLElement>,
              private zone: NgZone,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) {}

  ngAfterViewInit(): void {
    // Lo spazio cambia con la finestra e con l'orientamento del dispositivo
    this.observer = new ResizeObserver(([ { contentRect: { width, height } } ]) => this.zone.run(() => this.size = { width, height }));
    this.observer.observe(this.element.nativeElement);
  }

  ngOnDestroy(): void {
    this.observer?.disconnect();
  }


  /**
   * Su telefono la mappa è troppo piccola, quindi parto dall'elenco
   */
  get showList(): boolean {
    return !this.edit && (this.view ?? ((this.size.width > 0 && this.size.width < 600) ? 'list' : 'map')) === 'list';
  }

  /**
   * Spazio occupato dai tavoli, con un margine
   */
  private get extent(): { width: number, height: number } {
    return {
      width: Math.max(0, ...this.data.tables.map(({ position, size }) => position.x + size.width)) + 16,
      height: Math.max(0, ...this.data.tables.map(({ position, size }) => position.y + size.height)) + 16
    };
  }

  get mapSize(): { width: number, height: number } {
    const { width, height } = this.extent;
    const margin = this.edit ? 300 : 0; // Spazio in cui spostare i tavoli

    return { width: Math.max(width + margin, this.size.width / this.zoom), height: Math.max(height + margin, (this.size.height - 220) / this.zoom) };
  }

  get zoom(): number {
    if(this.userZoom != undefined)
      return this.userZoom;

    return (this.size.width === 0) ? 1 : Math.min(1, Math.max(this.minZoom, this.size.width / this.extent.width));
  }

  setZoom(value: number, center?: { x: number, y: number }) {
    const previous = this.zoom;
    this.userZoom = Math.min(this.maxZoom, Math.max(this.minZoom, value));

    const map = this.map?.nativeElement;

    if(map == undefined)
      return;

    // Mantengo fermo il punto al centro dell'ingrandimento
    const { x, y } = center ?? { x: map.clientWidth / 2, y: map.clientHeight / 2 };
    const ratio = this.userZoom / previous;
    const left = (map.scrollLeft + x) * ratio - x;
    const top = (map.scrollTop + y) * ratio - y;

    requestAnimationFrame(() => map.scrollTo(left, top));
  }

  fit() {
    this.userZoom = undefined;
  }

  onTouch(event: TouchEvent) {
    if(event.touches.length !== 2) {
      this.pinch = undefined;
      return;
    }

    event.preventDefault();

    const [ a, b ] = [ event.touches[0], event.touches[1] ];
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

    if(this.pinch == undefined) {
      this.pinch = { distance, zoom: this.zoom };
      return;
    }

    const { left, top } = this.map!.nativeElement.getBoundingClientRect();
    this.setZoom(this.pinch.zoom * distance / this.pinch.distance, { x: (a.clientX + b.clientX) / 2 - left, y: (a.clientY + b.clientY) / 2 - top });
  }

  onWheel(event: WheelEvent) {
    // Il gesto di ingrandimento dei touchpad arriva come rotellina con Ctrl
    if(!event.ctrlKey)
      return;

    event.preventDefault();

    const { left, top } = this.map!.nativeElement.getBoundingClientRect();
    this.setZoom(this.zoom * Math.exp(-event.deltaY / 200), { x: event.clientX - left, y: event.clientY - top });
  }


  /**
   * Persone presenti negli ordini da assegnare
   */
  get people(): number {
    return (this.currentOrders ?? []).reduce((acc, { plates }) => acc + (plates.find(({ id }) => id === this.data.placeId)?.amount ?? 0), 0);
  }

  getFreeSeats(table: Table): number {
    const occupied = table.groups.reduce((acc, group) => acc + this.data.getPeople(group), 0);

    return Math.max(0, table.seats.length - occupied - this.data.getReservedSeats(table));
  }

  isAvailable(table: Table): boolean {
    return this.people <= this.getFreeSeats(table);
  }

  isClickable(table: Table): boolean {
    if(this.currentOrders != undefined)
      return this.isAvailable(table);

    return !this.edit && this.user.data?.user.role === 'Administrator';
  }

  getGroupNames({ groups }: Table): string {
    return groups.map(({ name }) => name).join(', ');
  }

  toggleEdit() {
    this.edit = !this.edit;
    this.selectedTable = undefined;
  }


  async click(table: Table) {
    // Se sono in modalità modifica, seleziono il tavolo
    if(this.edit) {
      this.selectedTable = table;
      return;
    }

    if(!this.isClickable(table))
      return;

    // Se nessun ordine è selezionato, apro il tavolo
    if(this.currentOrders == undefined) {
      await this.router.navigate(['home', 'table', table.id]);
      return;
    }

    try {
      // Ottengo un colore a caso
      const colors: string[] = ["rgba(255, 99, 132, 1)", "rgba(54, 162, 235, 1)", "rgba(255, 206, 86, 1)", "rgba(75, 192, 192, 1)", "rgba(153, 102, 255, 1)", "rgba(255, 159, 64, 1)", "rgba(46, 204, 113, 1)", "rgba(52, 152, 219, 1)", "rgba(231, 76, 60, 1)", "rgba(241, 196, 15, 1)"];
      const color = colors[Math.floor(Math.random() * colors.length)];

      // Eseguo la richiesta per creare il gruppo
      const group: Group = await this.user.api('POST', 'group', {
        body: {
          name: this.language.get('New group'),
          color,
          ordersId: this.currentOrders.map(({ id }) => id),
          tableId: table.id,
        }
      });

      // Aggiungo il gruppo al tavolo
      table.groups.push(group);

      this.closeSelection();
    } catch (exception) {
      await this.showError(exception);
    }
  }

  /**
   * Esce dalla selezione del tavolo
   */
  closeSelection() {
    // Rimuovo l'ordine corrente
    this.currentOrders = undefined;
  }

  async saveTable(table: Table) {
    try {
      // Eseguo la richiesta per aggiornare il tavolo
      await this.user.api('PATCH', 'table/' + table.id, {
        body: {
          ...table,
          id: undefined
        }
      });
    } catch (exception) {
      await this.showError(exception);

      // Ripristino il tavolo salvato
      const saved: Table | null = await this.user.api('GET', 'table/' + table.id, { reject: false });

      if(saved != undefined) {
        this.data.tables = this.data.tables.map((current) => (current.id === saved.id) ? saved : current);

        if(this.selectedTable?.id === saved.id)
          this.selectedTable = saved;
      }
    }
  }

  async add() {
    const modal = await this.modalCtrl.create({
      component: AddOrderComponent,
      cssClass: 'sheet'
    });

    modal.onDidDismiss().then(
      ({ data: orders }: { data?: Order[] }) => {
        // Se gli ordini non sono specificati
        if(orders == undefined)
          // Esco dalla funzione
          return;

        // Imposto gli ordini nella variabile globale
        this.currentOrders = orders;
      }
    )

    await modal.present();
  }


  async addTable() {
    try {
      // Eseguo la richiesta per un nuovo tavolo
      const table: Table = await this.user.api('POST', 'table', {
        body: {
          name: this.language.get('New table'),
          rotated: false,
          seats: Array(8).fill(null),

          position: { x: 10, y: 10 },
          size: { width: 200, height: 300 },

          userIds: []
        }
      });

      // Inserisco il nuovo tavolo e lo seleziono
      this.data.tables.push(table);
      this.selectedTable = table;
    } catch (exception) {
      await this.showError(exception);
    }
  }

  async manageWaiters(table: Table) {
    const modal = await this.modalCtrl.create({
      component: UserListComponent,
      componentProps: { selectedUsers: [ ...table.users ] },
      cssClass: 'sheet'
    });

    await modal.present();

    const { role, data: users } = await modal.onDidDismiss<Table['users']>();

    if(role !== 'confirm' || users == undefined)
      return;

    try {
      // Effettuo la richiesta per aggiornare il tavolo
      await this.user.api('PATCH', 'table/' + table.id, { body: { userIds: users.map(({ id }) => id) } });
      table.users = users;
    } catch (exception) {
      await this.showError(exception);
    }
  }

  async setSeats(table: Table) {
    const value = await this.ask('Number of seats', 'number', table.seats.length);

    if(value == undefined)
      return;

    const length = Number.parseInt(value);

    if(Number.isNaN(length) || length < 0)
      return;

    // Tolgo i posti in fondo, oppure ne aggiungo di liberi
    table.seats = Array.from({ length }, (_, i) => table.seats[i] ?? null);

    await this.saveTable(table);
  }

  async rotate(table: Table) {
    table.rotated = !table.rotated;

    await this.saveTable(table);
  }

  async rename(table: Table) {
    const name = await this.ask('Name of the table', 'text', table.name);

    if(name == undefined || name.trim().length === 0)
      return;

    table.name = name.trim();

    await this.saveTable(table);
  }

  async remove(table: Table) {
    const alert = await this.alert.create({
      message: this.language.get('Are you sure to delete the table') + ' "' + table.name + '"?',
      mode: 'ios',
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'destructive', text: this.language.get('Delete') }
      ]
    });

    await alert.present();

    const { role } = await alert.onDidDismiss();

    if(role !== 'destructive')
      return;

    try {
      await this.user.api('DELETE', 'table/' + table.id);

      this.data.tables = this.data.tables.filter(({ id }) => id !== table.id);
      this.selectedTable = undefined;
    } catch (exception) {
      // Se il server lo ha rifiutato, il tavolo resta sulla mappa
      await this.showError(exception);
    }
  }

  /**
   * Chiede un valore, e restituisce undefined se l'utente annulla
   */
  private async ask(header: string, type: 'text' | 'number', value: string | number): Promise<string | undefined> {
    const alert = await this.alert.create({
      header: this.language.get(header),
      mode: 'ios',
      inputs: [ { type, name: 'value', value, ...(type === 'number' ? { min: 0 } : {}) } ],
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'confirm', text: this.language.get('Confirm') }
      ]
    });

    await alert.present();

    const { role, data } = await alert.onDidDismiss<{ values: { value: string } }>();

    return (role === 'confirm') ? data?.values.value : undefined;
  }

  private async showError(exception: unknown) {
    const toast = await this.toast.create({
      message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
      duration: 1500,
      color: 'danger'
    });

    await toast.present();
  }

}
