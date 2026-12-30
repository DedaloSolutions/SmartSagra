import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular';
import { KitchenPlate, KitchenTicket } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';

interface Summary {
  category: string,
  plates: Array<{ name: string, amount: number }>
}

@Component({
    selector: 'app-kitchen',
    templateUrl: './kitchen.page.html',
    styleUrls: ['./kitchen.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class KitchenPage implements OnInit, OnDestroy {
  // Minuti dopo i quali l'attesa viene evidenziata
  private readonly warningAfter: number = 10;
  private readonly dangerAfter: number = 20;

  tickets: KitchenTicket[] = [];
  summary: Summary[] = [];
  loaded: boolean = false;

  private now: number = Date.now();
  private timer?: ReturnType<typeof setInterval>;

  private loading: boolean = false;
  private reload: boolean = false;

  constructor(private alert: AlertController,
              private toast: ToastController,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  ngOnInit(): void {
    this.load();

    // Ricarico le comande quando cambiano e dopo una riconnessione
    this.user.socket?.on('kitchen:refresh', this.load);
    this.user.socket?.on('connect', this.load);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);

    // Aggiorno i tempi di attesa
    this.timer = setInterval(() => this.now = Date.now(), 10000);
  }

  ngOnDestroy(): void {
    this.user.socket?.off('kitchen:refresh', this.load);
    this.user.socket?.off('connect', this.load);
    document.removeEventListener('fullscreenchange', this.onFullscreenChange);
    clearInterval(this.timer);

    this.data.fullscreen = false;

    if(document.fullscreenElement)
      document.exitFullscreen();
  }


  private load = async (): Promise<void> => {
    // Se è già in corso un caricamento, ne eseguo un altro al termine
    if(this.loading) {
      this.reload = true;
      return;
    }

    this.loading = true;

    try {
      const tickets: KitchenTicket[] = await this.user.api('GET', 'order/kitchen');

      // Mostro prima le comande che aspettano da più tempo, poi quelle già pronte
      this.tickets = tickets.sort((a, b) =>
        Number(this.isReady(a)) - Number(this.isReady(b)) || this.getSentAt(a) - this.getSentAt(b)
      );
      this.summary = this.getSummary();
      this.now = Date.now();
    } catch (exception) {
      await this.showError(exception);
    } finally {
      this.loading = false;
      this.loaded = true;
    }

    if(this.reload) {
      this.reload = false;
      await this.load();
    }
  }

  private getSummary(): Summary[] {
    const summary: Summary[] = [];

    for(const { category: name, name: plateName, status } of this.tickets.reduce((acc, { plates }) => [ ...acc, ...plates ], [] as KitchenPlate[])) {
      if(status !== 'sent')
        continue;

      let category = summary.find(({ category }) => category === name);

      if(category == undefined)
        summary.push(category = { category: name, plates: [] });

      const plate = category.plates.find(({ name }) => name === plateName);

      if(plate == undefined)
        category.plates.push({ name: plateName, amount: 1 });
      else
        plate.amount++;
    }

    return summary.sort((a, b) => a.category.localeCompare(b.category));
  }

  private getSentAt({ plates }: KitchenTicket): number {
    const pending = plates.filter(({ status }) => status === 'sent');

    return Math.min(...(pending.length > 0 ? pending : plates).map(({ sentAt }) => (sentAt == undefined) ? this.now : new Date(sentAt).getTime()));
  }


  isReady({ plates }: KitchenTicket): boolean {
    return plates.every(({ status }) => status === 'ready');
  }

  getMinutes(ticket: KitchenTicket): number {
    return Math.max(0, Math.floor((this.now - this.getSentAt(ticket)) / 60000));
  }

  getUrgency(ticket: KitchenTicket): string {
    const minutes = this.getMinutes(ticket);

    if(this.isReady(ticket))
      return 'ready';

    return (minutes >= this.dangerAfter) ? 'danger' : ((minutes >= this.warningAfter) ? 'warning' : '');
  }

  trackTicket(_: number, { orderId }: KitchenTicket) {
    return orderId;
  }

  trackPlate(_: number, { plateId, index }: KitchenPlate) {
    return plateId + '-' + index;
  }


  async toggle(ticket: KitchenTicket, plate: KitchenPlate) {
    await this.setStatus(ticket, [ plate ], (plate.status === 'sent') ? 'ready' : 'sent');
  }

  async setAllReady(ticket: KitchenTicket) {
    await this.setStatus(ticket, ticket.plates.filter(({ status }) => status === 'sent'), 'ready');
  }

  /**
   * Segnala che una porzione non si può più preparare: il cameriere chiede al cliente con cosa sostituirla
   */
  async setFinished(ticket: KitchenTicket, plate: KitchenPlate) {
    const { soldOut } = this.data.plates.find(({ id }) => id === plate.plateId) ?? { soldOut: true };

    const alert = await this.alert.create({
      header: `${plate.name}: ${this.language.get('ran out?')}`,
      message: this.language.get('The waiter will ask the customer what to replace it with.'),
      mode: 'ios',
      inputs: soldOut ? [] : [ { type: 'checkbox', label: this.language.get('Sold out for everyone'), value: 'soldOut', checked: true } ],
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'confirm', text: this.language.get('Confirm') }
      ]
    });

    await alert.present();

    const { role, data } = await alert.onDidDismiss<{ values?: string[] }>();

    if(role !== 'confirm')
      return;

    // Prima blocco i nuovi ordini, così nessuno sceglie lo stesso piatto nel frattempo
    if(!soldOut && data?.values?.includes('soldOut'))
      await this.setSoldOut(plate.plateId);

    await this.setStatus(ticket, [ plate ], 'unavailable');
  }

  private async setSoldOut(plateId: number) {
    try {
      await this.user.api('PATCH', 'plate/' + plateId + '/sold-out', { body: { soldOut: true } });

      const plate = this.data.plates.find(({ id }) => id === plateId);

      if(plate != undefined)
        plate.soldOut = true;
    } catch (exception) {
      await this.showError(exception);
    }
  }

  private async setStatus({ orderId }: KitchenTicket, plates: KitchenPlate[], status: 'sent' | 'ready' | 'unavailable') {
    try {
      await this.user.api('PATCH', 'order/' + orderId + '/status', { body: { status, items: plates.map(({ plateId, index }) => ({ plateId, index })) } });
    } catch (exception) {
      await this.showError(exception);
    }

    await this.load();
  }


  /**
   * Mostra l'elenco dei piatti per scegliere quelli esauriti
   */
  async editSoldOut() {
    const plates = this.data.plates.filter(({ id }) => id !== this.data.placeId);

    const alert = await this.alert.create({
      header: this.language.get('Sold out plates'),
      mode: 'ios',
      inputs: plates.map(({ id, name, soldOut }) => ({ type: 'checkbox', label: name, value: id, checked: soldOut })),
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'confirm', text: this.language.get('Save') }
      ]
    });

    await alert.present();

    const { role, data } = await alert.onDidDismiss<{ values: number[] }>();

    if(role !== 'confirm' || data == undefined)
      return;

    try {
      // Aggiorno solo i piatti la cui scelta è cambiata
      for(const plate of plates) {
        const soldOut = data.values.includes(plate.id);

        if(soldOut === plate.soldOut)
          continue;

        await this.user.api('PATCH', 'plate/' + plate.id + '/sold-out', { body: { soldOut } });
        plate.soldOut = soldOut;
      }
    } catch (exception) {
      await this.showError(exception);
    }
  }

  async toggleFullscreen() {
    this.data.fullscreen = !this.data.fullscreen;

    try {
      if(this.data.fullscreen)
        await document.documentElement.requestFullscreen();
      else if(document.fullscreenElement)
        await document.exitFullscreen();
    } catch (exception) {
      // Se il dispositivo non lo supporta, nascondo comunque il menu
    }
  }

  private onFullscreenChange = () => {
    // L'utente può uscire anche con il tasto Esc
    if(!document.fullscreenElement)
      this.data.fullscreen = false;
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
