import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { formatDate } from '@angular/common';
import { ToastController } from '@ionic/angular';
import { Report } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

interface Period {
  label: string,
  from: number, // Giorni da oggi
  to: number
}

@Component({
    selector: 'app-report',
    templateUrl: './report.page.html',
    styleUrls: ['./report.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ReportPage implements OnInit, OnDestroy {
  readonly periods: Period[] = [
    { label: 'Today', from: 0, to: 0 },
    { label: 'Yesterday', from: -1, to: -1 },
    { label: 'Last 7 days', from: -6, to: 0 },
    { label: 'Last 30 days', from: -29, to: 0 }
  ];

  from: string = this.getDay(0);
  to: string = this.getDay(0);

  report?: Report;
  loading: boolean = false;

  // Indica se gli incassi mostrati sono di un solo giorno, quindi divisi per ora
  hourly: boolean = true;

  // Valori dell'asse, dal più alto allo zero
  ticks: number[] = [];

  // Colonna di cui mostrare il valore
  selected: number | null = null;

  // Identifica l'ultimo caricamento, per ignorare le risposte arrivate in ritardo
  private loadId: number = 0;

  constructor(private toast: ToastController,
              public language: LanguageService,
              public user: UserService) { }

  ngOnInit(): void {
    // Aggiorno il riepilogo a ogni pagamento e dopo una riconnessione
    this.user.socket?.on('payment:refresh', this.load);
    this.user.socket?.on('connect', this.load);
  }

  ngOnDestroy(): void {
    this.user.socket?.off('payment:refresh', this.load);
    this.user.socket?.off('connect', this.load);
  }

  ionViewWillEnter() {
    this.load();
  }


  load = async (): Promise<void> => {
    // Un campo data può essere svuotato
    if(!this.from || !this.to)
      return;

    const loadId = ++this.loadId;
    const { from, to } = this;

    this.loading = true;

    try {
      const report: Report = await this.user.api('GET', 'report', { query: { from, to } });

      if(loadId !== this.loadId)
        return;

      this.report = report;
      this.hourly = (from === to);
      this.ticks = this.getTicks(Math.max(0, ...report.trend.map(({ amount }) => amount)));
      this.selected = null;
    } catch (exception) {
      if(loadId === this.loadId)
        await this.showError(exception);
    } finally {
      if(loadId === this.loadId)
        this.loading = false;
    }
  }


  isActive({ from, to }: Period): boolean {
    return this.from === this.getDay(from) && this.to === this.getDay(to);
  }

  setPeriod({ from, to }: Period) {
    this.from = this.getDay(from);
    this.to = this.getDay(to);
    this.load();
  }

  /**
   * Se il periodo è al contrario, sposto l'altro estremo sul giorno appena scelto
   */
  onDayChange(changed: 'from' | 'to') {
    if(this.from && this.to && this.from > this.to) {
      if(changed === 'from')
        this.to = this.from;
      else
        this.from = this.to;
    }

    this.load();
  }

  private getDay(offset: number): string {
    const date = new Date();
    date.setDate(date.getDate() + offset);

    return formatDate(date, 'yyyy-MM-dd', 'en');
  }


  get average(): number {
    return (this.report == undefined || this.report.orders.count === 0) ? 0 : this.report.orders.total / this.report.orders.count;
  }

  /**
   * Nome completo di una colonna, oppure quello breve da scrivere sotto di essa
   */
  getLabel(at: string, short: boolean = false): string {
    if(this.hourly)
      return short ? at.slice(0, 2) : `${at} – ${at.slice(0, 2)}:59`;

    return formatDate(at + 'T12:00', short ? 'd/M' : 'EEEE d MMMM', this.language.getLanguage());
  }

  /**
   * Quante colonne separano due etichette, perché non si sovrappongano nemmeno su telefono
   */
  get labelStep(): number {
    return Math.ceil((this.report?.trend.length ?? 0) / 8);
  }

  getHeight(amount: number): number {
    // Con molti rimborsi un intervallo può essere in negativo
    return (this.ticks.length === 0 || this.ticks[0] === 0) ? 0 : Math.max(0, amount) / this.ticks[0] * 100;
  }

  /**
   * Divide l'asse in quattro parti dai valori tondi
   */
  private getTicks(max: number): number[] {
    if(max === 0)
      return [];

    const magnitude = 10 ** Math.floor(Math.log10(max / 4));
    const step = Math.max(1, [ 1, 2, 2.5, 5, 10 ].map((value) => value * magnitude).find((value) => value * 4 >= max)!);

    return [ 4, 3, 2, 1, 0 ].map((value) => value * step).filter((value, i, all) => i === 0 || all[i] < all[0]);
  }

  getTick(value: number): string {
    const text = value.toLocaleString(this.language.getLanguage(), { maximumFractionDigits: 1 });

    return (this.language.getLanguage() === 'it') ? text + ' €' : '€' + text;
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
