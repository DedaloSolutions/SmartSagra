import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { CollectPaymentComponent } from 'src/custom/components/collect-payment/collect-payment.component';
import { Order, Payment, Refund } from 'src/models';
import { DataService, LanguageService, ReceiptService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-payments',
    templateUrl: './payments.page.html',
    styleUrls: ['./payments.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class PaymentsPage implements OnInit, OnDestroy {
  payments: Payment[] = [];
  refunds: Refund[] = []; // Importi che i clienti devono ancora ritirare
  cash: number = 0;
  q: string = '';
  loaded: boolean = false;

  // Numero dell'ordine da incassare
  orderId: number | null = null;

  // Indica se ci sono altri pagamenti da caricare
  more: boolean = false;
  private page: number = 0;

  // Identifica l'ultimo caricamento, per ignorare le risposte arrivate in ritardo
  private loadId: number = 0;

  constructor(private alert: AlertController,
              private modalCtrl: ModalController,
              private toast: ToastController,
              private data: DataService,
              public receipt: ReceiptService,
              public language: LanguageService,
              public user: UserService) { }

  ngOnInit(): void {
    // Aggiorno l'elenco quando cambia e dopo una riconnessione
    this.user.socket?.on('payment:refresh', this.load);
    this.user.socket?.on('refund:refresh', this.load);
    this.user.socket?.on('connect', this.load);
  }

  ngOnDestroy(): void {
    this.user.socket?.off('payment:refresh', this.load);
    this.user.socket?.off('refund:refresh', this.load);
    this.user.socket?.off('connect', this.load);
  }

  ionViewWillEnter() {
    this.load();
  }


  load = async (): Promise<void> => {
    const loadId = ++this.loadId;

    try {
      const [ payments, refunds, { cash } ]: [ Payment[], Refund[], { cash: number } ] = await Promise.all([
        this.getPage(0),
        this.user.api('GET', 'payment/refunds', { query: this.query }),
        this.user.api('GET', 'payment/today')
      ]);

      if(loadId !== this.loadId)
        return;

      this.page = 0;
      this.payments = payments;
      this.refunds = refunds;
      this.more = (payments.length === 50);
      this.cash = cash;
    } catch (exception) {
      await this.showError(exception);
    } finally {
      this.loaded = true;
    }
  }

  async loadMore() {
    const loadId = ++this.loadId;

    try {
      const payments = await this.getPage(this.page + 1);

      if(loadId !== this.loadId)
        return;

      // Un nuovo pagamento può aver spostato le pagine: ignoro quelli già presenti
      this.page++;
      this.payments = [ ...this.payments, ...payments.filter(({ id }) => !this.payments.some((payment) => payment.id === id)) ];
      this.more = (payments.length === 50);
    } catch (exception) {
      await this.showError(exception);
    }
  }

  private getPage(page: number): Promise<Payment[]> {
    return this.user.api('GET', 'payment/list/' + page, { query: this.query });
  }

  private get query(): { q?: string } {
    return (this.q.trim().length === 0) ? {} : { q: this.q.trim() };
  }

  get refundsTotal(): number {
    return this.refunds.reduce((acc, { amount }) => acc + Math.round(amount * 100), 0) / 100;
  }


  getLabel({ method, amount }: Payment): string {
    if(amount < 0)
      return (method === 'cash') ? 'Refund' : 'Online refund (simulated)';

    return (method === 'cash') ? 'Cash' : 'Online payment (simulated)';
  }

  /**
   * Nome del cliente, del tavolo e del gruppo, quando sono presenti
   */
  getOwner({ customer, table, group }: Refund): string {
    return [ customer, table, group ].filter((name) => name != undefined).join(' · ');
  }

  onKeyDown(event: KeyboardEvent) {
    if(event.key === 'Enter')
      this.collect();
  }

  /**
   * Incassa un ordine già inviato, ad esempio fatto dall'app
   */
  async collect() {
    if(this.orderId == null)
      return;

    try {
      const order: Order = await this.user.api('GET', 'order/' + this.orderId);
      const due = this.data.getDue(order);
      const credit = this.data.getCredit(order);

      // Chi si presenta con il numero dell'ordine può dover ritirare un rimborso
      if(credit > 0) {
        this.orderId = null;
        await this.refund({ orderId: order.id, amount: credit, changes: order.changes ?? [] });
        return;
      }

      if(due === 0)
        throw new RestException(409, 'The order is already paid');

      const modal = await this.modalCtrl.create({
        component: CollectPaymentComponent,
        componentProps: { due, orderId: order.id },
        cssClass: 'sheet'
      });

      await modal.present();

      const { role, data: received } = await modal.onDidDismiss<number>();

      if(role !== 'confirm')
        return;

      await this.user.api('POST', 'order/' + order.id + '/payments', { body: { amount: due, received } });
      this.orderId = null;

      const toast = await this.toast.create({
        message: this.language.get('Payment completed'),
        duration: 5000,
        color: 'success',
        buttons: [ { text: this.language.get(this.receipt.label), handler: () => { this.receipt.open(order.id); } } ]
      });

      await toast.present();
      await this.load();
    } catch (exception) {
      await this.showError(exception);
    }
  }

  /**
   * Consegna al cliente un rimborso in contanti
   */
  async refund({ orderId, amount, changes }: Refund) {
    const alert = await this.alert.create({
      header: `${this.language.get('Give back')} ${this.language.formatPrice(amount)}?`,
      subHeader: `${this.language.get('Order number')} ${orderId}`,
      message: changes.map(({ name, replacement }) => `${name} ${(replacement == null) ? this.language.get('ran out, removed') : this.language.get('ran out, replaced with') + ' ' + replacement}`).join('. '),
      mode: 'ios',
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'confirm', text: this.language.get('Money given') }
      ]
    });

    await alert.present();

    if((await alert.onDidDismiss()).role !== 'confirm')
      return;

    try {
      await this.user.api('POST', 'order/' + orderId + '/refund', { body: { amount } });

      const toast = await this.toast.create({ message: this.language.get('Refund completed'), duration: 2500, color: 'success' });
      await toast.present();
    } catch (exception) {
      await this.showError(exception);
    }

    await this.load();
  }

  async cancel(payment: Payment) {
    const isRefund = (payment.amount < 0);

    const alert = await this.alert.create({
      header: this.language.get(isRefund ? 'Cancel the refund?' : 'Cancel the payment?'),
      message: this.language.get(isRefund ? 'Take the cash back from the customer. The amount will have to be collected again.' : (payment.method === 'cash') ? 'Give the cash back to the customer. The order will have to be paid again.' : 'The refund is simulated. The order will have to be paid again.'),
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
      await this.user.api('POST', 'payment/' + payment.id + '/cancel');
    } catch (exception) {
      await this.showError(exception);
    }

    await this.load();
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
