import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Booking, Order } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';
import { AddBookingComponent } from './components/add-booking/add-booking.component';

@Component({
    selector: 'app-manage-bookings',
    templateUrl: './manage-bookings.page.html',
    styleUrls: ['./manage-bookings.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ManageBookingsPage implements OnInit, OnDestroy {
  bookings: Booking[] = [];
  day: string = '';
  loaded: boolean = false;

  // Identifica l'ultimo caricamento, per ignorare le risposte arrivate in ritardo
  private loadId: number = 0;

  constructor(private alert: AlertController,
              private modalCtrl: ModalController,
              private toast: ToastController,
              public data: DataService,
              public language: LanguageService,
              private user: UserService) { }

  ngOnInit(): void {
    this.day = this.getDefaultDay();

    // Aggiorno le prenotazioni quando cambiano e dopo una riconnessione
    this.user.socket?.on('booking:refresh', this.load);
    this.user.socket?.on('settings:edit', this.load);
    this.user.socket?.on('connect', this.load);
  }

  ngOnDestroy(): void {
    this.user.socket?.off('booking:refresh', this.load);
    this.user.socket?.off('settings:edit', this.load);
    this.user.socket?.off('connect', this.load);
  }

  ionViewWillEnter() {
    this.load();
  }


  /**
   * Sceglie il giorno di oggi oppure, se la sagra è chiusa, il prossimo di apertura
   */
  private getDefaultDay(): string {
    // Dopo la mezzanotte possono essere ancora in corso i turni del giorno precedente
    const current = this.data.bookings.find(({ startAt }) => new Date(startAt).getTime() <= Date.now());

    if(current != undefined)
      return current.day;

    const now = new Date();
    const today = [ now.getFullYear(), now.getMonth() + 1, now.getDate() ].map((value) => value.toString().padStart(2, '0')).join('-');

    return this.data.settings.days.find((day) => day >= today) ?? today;
  }

  load = async (): Promise<void> => {
    const loadId = ++this.loadId;

    // La sagra può smettere di accettare prenotazioni mentre la pagina è aperta
    if(!this.data.settings.bookingsEnabled) {
      this.bookings = [];
      this.loaded = true;
      return;
    }

    if(!this.day) {
      this.bookings = [];
      return;
    }

    try {
      const bookings: Booking[] = await this.user.api('GET', 'booking/list', { query: { day: this.day } });

      if(loadId === this.loadId)
        this.bookings = bookings;
    } catch (exception) {
      await this.showError(exception);
    } finally {
      this.loaded = true;
    }
  }

  /**
   * Conta le persone che devono ancora arrivare
   */
  get expected(): number {
    return this.bookings.filter((booking) => this.data.getBookingStatus(booking) === 'booked').reduce((acc, { people }) => acc + people, 0);
  }

  /**
   * Controlla se una prenotazione può ancora essere modificata: chi è in ritardo può arrivare fino alla fine del turno
   */
  isOpen(booking: Booking): boolean {
    return ['booked', 'expired'].includes(this.data.getBookingStatus(booking)) && new Date(booking.endAt).getTime() > this.data.now;
  }

  canArrive(booking: Booking): boolean {
    return this.isOpen(booking) && new Date(booking.startAt).getTime() - this.data.now < 12 * 60 * 60 * 1000;
  }


  /**
   * Toglie dal numero spazi e simboli, non ammessi nei link
   */
  getPhoneLink(phone: string): string {
    return phone.replace(/[^\d+]/g, '');
  }

  /**
   * Inserisce la prenotazione di chi telefona
   */
  async add() {
    const modal = await this.modalCtrl.create({
      component: AddBookingComponent,
      componentProps: { day: this.day },
      cssClass: 'sheet'
    });

    await modal.present();

    const { data: booking } = await modal.onDidDismiss<Booking>();

    if(booking == undefined)
      return;

    // Mostro il giorno della nuova prenotazione
    this.day = booking.day;
    await this.load();

    const toast = await this.toast.create({
      message: `${this.language.get('Booking confirmed')} · ${booking.table?.name ?? ''}`,
      duration: 2500,
      color: 'success'
    });

    await toast.present();
  }

  async arrive({ id, name, people, table }: Booking) {
    try {
      // Propongo gli ordini già fatti dal cliente, da collegare al tavolo
      const orders: Order[] = await this.user.api('GET', 'booking/' + id + '/orders');

      const alert = await this.alert.create({
        header: this.language.get('Confirm the arrival'),
        subHeader: `${name} · ${this.language.get('People')}: ${people} · ${table?.name ?? ''}`,
        message: this.language.get((orders.length > 0) ? 'Choose the orders to serve at this table:' : 'The customer has no orders to serve.'),
        mode: 'ios',
        inputs: orders.map((order) => ({
          type: 'checkbox',
          label: `${this.language.get('Order number')} ${order.id}`,
          value: order.id,
          checked: true
        })),
        buttons: [
          { role: 'cancel', text: this.language.get('Cancel') },
          { role: 'confirm', text: this.language.get('Confirm') }
        ]
      });

      await alert.present();

      const { role, data } = await alert.onDidDismiss<{ values?: number[] }>();

      if(role !== 'confirm')
        return;

      await this.user.api('POST', 'booking/' + id + '/arrive', { body: { ordersId: (orders.length > 0) ? data?.values ?? [] : [] } });
    } catch (exception) {
      await this.showError(exception);
    }

    await this.load();
  }

  async changeTable({ id, table: current }: Booking) {
    const alert = await this.alert.create({
      header: this.language.get('Select a table'),
      mode: 'ios',
      inputs: this.data.tables.map((table) => ({
        type: 'radio',
        label: `${table.name} · ${this.language.get('Seats')}: ${table.seats.length}`,
        value: table.id,
        checked: table.id === current?.id
      })),
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'confirm', text: this.language.get('Confirm') }
      ]
    });

    await alert.present();

    const { role, data } = await alert.onDidDismiss<{ values?: number }>();

    if(role !== 'confirm' || data?.values == undefined || data.values === current?.id)
      return;

    try {
      await this.user.api('PATCH', 'booking/' + id, { body: { tableId: data.values } });
    } catch (exception) {
      await this.showError(exception);
    }

    await this.load();
  }

  async cancel({ id, name }: Booking) {
    const alert = await this.alert.create({
      header: this.language.get('Cancel the booking?'),
      subHeader: name,
      mode: 'ios',
      buttons: [
        { role: 'cancel', text: this.language.get('No') },
        { role: 'destructive', text: this.language.get('Yes') }
      ]
    });

    await alert.present();

    if((await alert.onDidDismiss()).role !== 'destructive')
      return;

    try {
      await this.user.api('POST', 'booking/' + id + '/cancel');
    } catch (exception) {
      await this.showError(exception);
    }

    await this.load();
  }

  private async showError(exception: unknown) {
    const toast = await this.toast.create({
      message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
      duration: 2500,
      color: 'danger'
    });

    await toast.present();
  }
}
