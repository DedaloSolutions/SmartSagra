import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { CollectPaymentComponent } from 'src/custom/components/collect-payment/collect-payment.component';
import { Order, Payment } from 'src/models';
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
    const loadId = ++this.loadId;

    try {
      const [ payments, { cash } ]: [ Payment[], { cash: number } ] = await Promise.all([ this.getPage(0), this.user.api('GET', 'payment/today') ]);

      if(loadId !== this.loadId)
        return;

      this.page = 0;
      this.payments = payments;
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
    return this.user.api('GET', 'payment/list/' + page, { query: (this.q.trim().length === 0) ? {} : { q: this.q.trim() } });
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

  async cancel(payment: Payment) {
    const alert = await this.alert.create({
      header: this.language.get('Cancel the payment?'),
      message: this.language.get((payment.method === 'cash') ? 'Give the cash back to the customer. The order will have to be paid again.' : 'The refund is simulated. The order will have to be paid again.'),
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
