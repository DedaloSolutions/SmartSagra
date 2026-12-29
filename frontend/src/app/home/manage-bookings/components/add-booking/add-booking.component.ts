import { Component, Input, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { Booking, Shift } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

/**
 * Scheda per inserire la prenotazione di chi telefona. Si chiude con la prenotazione creata
 */
@Component({
    selector: 'app-add-booking',
    templateUrl: './add-booking.component.html',
    styleUrls: ['./add-booking.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class AddBookingComponent implements OnInit, OnDestroy {
  @Input() day?: string;

  name: string = '';
  phone: string = '';
  people: number = 2;
  startAt?: string;
  errors: { name?: string, phone?: string } = {};

  // Turni futuri, divisi per giorno
  days: Array<{ day: string, shifts: Shift[] }> = [];
  maxPeople: number = 0;
  loaded: boolean = false;
  saving: boolean = false;

  // Identifica l'ultimo caricamento, per ignorare le risposte arrivate in ritardo
  private loadId: number = 0;

  constructor(private toast: ToastController,
              public modalCtrl: ModalController,
              public language: LanguageService,
              private user: UserService) { }

  ngOnInit(): void {
    // Durante la telefonata i posti possono essere presi da altri
    this.user.socket?.on('booking:refresh', this.load);
    this.user.socket?.on('settings:edit', this.load);
    this.user.socket?.on('connect', this.load);

    this.load();
  }

  ngOnDestroy(): void {
    this.user.socket?.off('booking:refresh', this.load);
    this.user.socket?.off('settings:edit', this.load);
    this.user.socket?.off('connect', this.load);
  }


  get shifts(): Shift[] {
    return this.days.find(({ day }) => day === this.day)?.shifts ?? [];
  }

  load = async (): Promise<void> => {
    const loadId = ++this.loadId;

    try {
      const { maxPeople, shifts }: { maxPeople: number, shifts: Shift[] } = await this.user.api('GET', 'booking/shifts', { query: { people: this.people.toString() } });

      if(loadId !== this.loadId)
        return;

      this.maxPeople = maxPeople;
      this.days = Array.from(new Set(shifts.map(({ day }) => day))).map((day) => ({ day, shifts: shifts.filter((shift) => shift.day === day) }));
      this.loaded = true;

      // Conservo la scelta solo se è ancora possibile
      if(!this.days.some(({ day }) => day === this.day))
        this.day = this.days[0]?.day;

      if(!this.shifts.some(({ startAt, available }) => startAt === this.startAt && available))
        this.startAt = undefined;
    } catch (exception) {
      await this.showError(exception);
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

  async submit() {
    if(this.startAt == undefined || this.saving)
      return;

    this.saving = true;
    this.errors = {};

    try {
      const booking: Booking = await this.user.api('POST', 'booking', { body: { name: this.name, phone: this.phone, people: this.people, startAt: this.startAt } });

      await this.modalCtrl.dismiss(booking);
    } catch (exception) {
      // Gli errori di un campo sono mostrati sotto al campo stesso
      if(exception instanceof RestException && (exception.field === 'name' || exception.field === 'phone'))
        this.errors = { [exception.field]: exception.message };
      else {
        await this.showError(exception);
        await this.load();
      }
    } finally {
      this.saving = false;
    }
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
