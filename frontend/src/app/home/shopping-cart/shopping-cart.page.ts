import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Order, Plate, PlateAmount } from 'src/models';
import { DataService, LanguageService, ReceiptService, RestException, SoldOutService, UserService } from 'src/providers';
import { OnlinePaymentComponent } from 'src/custom/components/online-payment/online-payment.component';
import { OrderSuccessfulComponent } from './components/order-successful/order-successful.component';

@Component({
    selector: 'app-shopping-cart',
    templateUrl: './shopping-cart.page.html',
    styleUrls: ['./shopping-cart.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ShoppingCartPage implements OnInit, OnDestroy {
  private orderId?: string;

  order?: Omit<Order, 'createdAt'>;
  error?: string;
  saving: boolean = false;
  
  constructor(private alert: AlertController,
              private route: ActivatedRoute,
              private router: Router,
              private toast: ToastController,
              private modalCtrl: ModalController,
              private soldOut: SoldOutService,
              public receipt: ReceiptService,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  ngOnInit() {
    // Ottengo l'id dell'ordine da mostrare: se non è presente, mostro il carrello
    this.route.queryParams.subscribe(({ orderId }) => {
      // Passando da un ordine all'altro non devono restare visibili i dati precedenti
      if(this.orderId !== orderId)
        this.order = undefined;

      this.orderId = orderId;
      this.load();
    });

    // Aggiorno l'ordine quando cambia lo stato dei piatti e dopo una riconnessione
    this.user.socket?.on('order:edit', this.onOrderEdit);
    this.user.socket?.on('connect', this.load);
  }

  ngOnDestroy() {
    this.user.socket?.off('order:edit', this.onOrderEdit);
    this.user.socket?.off('connect', this.load);
  }

  ionViewWillEnter() {
    // La pagina può essere già stata aperta con dati precedenti
    if(this.order != undefined)
      this.load();
  }

  private onOrderEdit = (order: Order) => {
    if(this.order?.id === order.id)
      this.order = order;
  }

  private load = async (): Promise<void> => {
    this.error = undefined;

    // Se non è presente un id, mostro l'ordine in corso
    if(this.orderId == undefined) {
      this.order = { id: 0, plates: this.data.currentOrder.plates };
      return;
    }

    try {
      this.order = await this.user.api('GET', 'order/' + this.orderId);
    } catch (exception) {
      // Se l'ordine era già visibile, lo lascio sullo schermo
      if(this.order == undefined)
        this.error = this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later');
    }
  }


  /**
   * Indica se è mostrato il carrello, oppure un ordine già inviato
   */
  get isCart(): boolean {
    return this.orderId == undefined;
  }

  getPlate(plateId: number, createIfMissing: true): PlateAmount
  getPlate(plateId: number, createIfMissing: false): PlateAmount | undefined
  getPlate(plateId: number, createIfMissing: boolean): PlateAmount | undefined {
    // Se non è presente l'ordine
    if(this.order == undefined)
      throw new Error('Order not found');

    // Cerco il piatto nell'ordine
    let plate = this.order.plates.find(({ id }) => id === plateId);

    // Se non è presente
    if(plate == undefined && createIfMissing) {
      // Lo inizializzo
      plate = {
        id: plateId,
        amount: 0,
        info: []
      }

      // Lo inserisco nell'ordine
      this.order.plates.push(plate);
    }

    // Lo restituisco
    return plate;
  }

  async decrement(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId, true);

    // Se l'ammontare diventerebbe 0
    if(plate.amount === 1) {
      // Mostro un'alert di conferma
      const proceed = await new Promise<boolean>(
        async (resolve) => {
          const alert = await this.alert.create({
            header: this.language.get('Are you sure?'),
            message: this.language.get('The plate will be removed from the cart.'),
            mode: 'ios',
            buttons: [
              {
                role: 'cancel',
                text: this.language.get('Cancel')
              },
              {
                role: 'destructive',
                text: this.language.get('Delete')
              }
            ]
          });

          alert.onDidDismiss().then(
            ({ role }) => {
              resolve(role === 'destructive');
            }
          )

          await alert.present();
        }
      )

      if(!proceed)
        return;
    }

    // Lo decremento
    plate.amount = Math.max(0, plate.amount - 1);
    plate.info.pop();

    // Se l'ammontare è zero
    if(plate.amount === 0) {
      // Rimuovo il piatto dall'ordine
      const index = this.order!.plates.findIndex(({ id }) => plateId === id);
      this.order!.plates.splice(index, 1);
    }
  }

  increment(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId, true);

    // Lo incremento
    if(plate.amount >= 99)
      return;

    plate.amount++;
    plate.info.push({ status: 'new', notes: '' });
  }

  /**
   * Piatti contenuti nell'ordine
   */
  get plates(): Plate[] {
    return (this.order?.plates || []).map((plate) => this.data.getOrderedPlate(plate));
  }

  trackById(_: number, { id }: { id: number }) {
    return id;
  }

  get total() {
    if(this.order == undefined)
      return 0;

    return this.data.getTotal(this.order.plates);
  }

  /**
   * Importo che resta da pagare di un ordine già inviato
   */
  get due(): number {
    return (this.order == undefined || this.order.id === 0) ? 0 : this.data.getDue(this.order);
  }

  /**
   * Importo che il cliente deve ritirare in cassa
   */
  get credit(): number {
    return (this.order == undefined || this.order.id === 0) ? 0 : this.data.getCredit(this.order);
  }

  /**
   * Indica se la cucina ha finito un piatto dell'ordine, e il cameriere deve ancora sostituirlo
   */
  get isWaitingReplacement(): boolean {
    return this.order?.plates.some(({ info }) => info.some(({ status }) => status === 'unavailable')) ?? false;
  }

  /**
   * Torna al menu per aggiungere altri piatti all'ordine mostrato
   */
  async addPlates() {
    this.data.addToOrder = this.order?.id;
    await this.router.navigateByUrl('/home');
  }

  async submit() {
    // Mi assicuro ci sia un'ordine per l'intellisense
    if(this.order == undefined)
      throw new Error('Order not found');

    // Evito di inviare due volte lo stesso ordine
    if(this.saving)
      return;

    // Un piatto può essere finito dopo averlo messo nel carrello
    if(await this.soldOut.check(this.order.plates))
      return;

    this.saving = true;

    let order: Order;

    try {
      const { addToOrder } = this.data;

      // Effettuo la richiesta, per un ordine nuovo oppure per uno già inviato
      order = await this.user.api('POST', (addToOrder == undefined) ? 'order' : 'order/' + addToOrder + '/plates', { body: { plates: this.order.plates } });
    } catch (exception) {
      if(await this.soldOut.handle(exception, this.order.plates))
        return;

      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();

      // Esco dalla funzione
      return;
    } finally {
      this.saving = false;
    }

    // Rimuovo l'ordine corrente
    this.data.currentOrder.plates = [];
    this.data.addToOrder = undefined;

    // Mostro il modal di conferma
    const modal = await this.modalCtrl.create({
      component: OrderSuccessfulComponent,
      componentProps: { id: order.id, due: this.data.getDue(order) },
      backdropDismiss: false,
      cssClass: 'sheet'
    });

    await modal.present();

    // Se il cliente ha scelto di pagare subito
    if((await modal.onDidDismiss()).role === 'pay') {
      await this.router.navigateByUrl('/home/shopping-cart?orderId=' + order.id);
      await this.pay(order);
    }
  }

  async pay({ id, plates, paid }: Omit<Order, 'createdAt'>) {
    const modal = await this.modalCtrl.create({
      component: OnlinePaymentComponent,
      componentProps: { orderId: id, amount: this.data.getDue({ plates, paid }) },
      cssClass: 'sheet'
    });

    await modal.present();

    const { role } = await modal.onDidDismiss();

    // Ricarico l'ordine anche se il pagamento non è riuscito, perché l'importo può essere cambiato
    await this.load();

    if(role !== 'confirm')
      return;

    const toast = await this.toast.create({
      message: this.language.get('Payment completed'),
      duration: 3000,
      color: 'success'
    });

    await toast.present();
  }

}
