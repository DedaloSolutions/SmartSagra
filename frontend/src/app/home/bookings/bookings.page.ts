import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { Booking, Shift } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-bookings',
    templateUrl: './bookings.page.html',
    styleUrls: ['./bookings.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class BookingsPage implements OnInit, OnDestroy {
  bookings: Booking[] = [];
  people: number = 2;

  // Turni futuri, divisi per giorno
  days: Array<{ day: string, shifts: Shift[] }> = [];
  day?: string;
  startAt?: string;

  maxPeople: number = 0;
  loaded: boolean = false;
  saving: boolean = false;

  // Identifica l'ultimo caricamento, per ignorare le risposte arrivate in ritardo
  private loadId: number = 0;

  constructor(private alert: AlertController,
              private toast: ToastController,
              public data: DataService,
              public language: LanguageService,
              private user: UserService) { }

  ngOnInit(): void {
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


  get shifts(): Shift[] {
    return this.days.find(({ day }) => day === this.day)?.shifts ?? [];
  }

  load = async (): Promise<void> => {
    const loadId = ++this.loadId;

    // La sagra può smettere di accettare prenotazioni mentre la pagina è aperta
    if(!this.data.settings.bookingsEnabled) {
      this.bookings = [];
      this.days = [];
      this.loaded = true;
      return;
    }

    try {
      const [ bookings, { maxPeople, shifts } ]: [ Booking[], { maxPeople: number, shifts: Shift[] } ] = await Promise.all([
        this.user.api('GET', 'booking/mine'),
        this.user.api('GET', 'booking/shifts', { query: { people: this.people.toString() } })
      ]);

      if(loadId !== this.loadId)
        return;

      this.bookings = bookings;
      this.maxPeople = maxPeople;
      this.days = Array.from(new Set(shifts.map(({ day }) => day))).map((day) => ({ day, shifts: shifts.filter((shift) => shift.day === day) }));
      this.loaded = true;

      // Conservo la scelta solo se è ancora possibile
      if(!this.days.some(({ day }) => day === this.day))
        this.day = this.days[0]?.day;

      if(!this.shifts.some(({ startAt, available }) => startAt === this.startAt && available))
        this.startAt = undefined;
    } catch (exception) {
      await this.showMessage((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later', 'danger');
    }
  }

  setPeople(people: number) {
    this.people = people;
    this.load();
  }

  selectDay(day: string) {
    this.day = day;
    this.startAt = undefined;
  }

  async book() {
    if(this.startAt == undefined || this.saving)
      return;

    this.saving = true;

    try {
      await this.user.api('POST', 'booking', { body: { startAt: this.startAt, people: this.people } });
      this.startAt = undefined;

      await this.showMessage('Booking confirmed', 'success');
    } catch (exception) {
      await this.showMessage((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later', 'danger');
    } finally {
      this.saving = false;
    }

    await this.load();
  }

  canCancel(booking: Booking): boolean {
    return ['booked', 'expired'].includes(this.data.getBookingStatus(booking)) && new Date(booking.endAt).getTime() > this.data.now;
  }

  async cancel({ id }: Booking) {
    const alert = await this.alert.create({
      header: this.language.get('Cancel the booking?'),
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
      await this.showMessage((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later', 'danger');
    }

    await this.load();
  }

  private async showMessage(message: string, color: string) {
    const toast = await this.toast.create({ message: this.language.get(message), duration: 2500, color });

    await toast.present();
  }
}
