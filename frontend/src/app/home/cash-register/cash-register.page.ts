import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { Category, Order, Plate, PlateAmount } from 'src/models';
import { DataService, LanguageService, RestException, SoldOutService, UserService } from 'src/providers';
import { OrderSuccessfulComponent } from './components/order-successful/order-successful.component';
import { CollectPaymentComponent } from 'src/custom/components/collect-payment/collect-payment.component';

@Component({
    selector: 'app-cash-register',
    templateUrl: './cash-register.page.html',
    styleUrls: ['./cash-register.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class CashRegisterPage implements OnInit, OnDestroy {
  order: Omit<Order, 'id' | 'createdAt'> = { plates: [] }
  showOrder: boolean = false;
  selectedCategory?: number;

  constructor(private modalCtrl: ModalController,
              private toast: ToastController,
              private soldOut: SoldOutService,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  ngOnInit(): void {
    // Aggiungo i listener per gli eventi websocket
    this.user.socket?.on('plate:delete', this.onPlateDelete);
    this.user.socket?.on('connect', this.removeDeleted);
  }

  ngOnDestroy(): void {
    // Rimuovo i listener per gli eventi websocket
    this.user.socket?.off('plate:delete', this.onPlateDelete);
    this.user.socket?.off('connect', this.removeDeleted);
  }

  /**
   * Toglie dall'ordine i piatti eliminati mentre mancava la connessione
   */
  private removeDeleted = async (): Promise<void> => {
    await this.data.reloading;

    for(const { id } of [ ...this.order.plates ])
      if(!this.data.plates.some((plate) => plate.id === id))
        this.onPlateDelete(id);
  }

  private onPlateDelete = (plateId: number) => {
    // Rimuovo il piatto dall'ordine in corso, perché non è più ordinabile. L'array resta lo stesso, perché può essere in uso nell'avviso dei piatti esauriti
    const index = this.order.plates.findIndex(({ id }) => id === plateId);

    if(index !== -1)
      this.order.plates.splice(index, 1);
  }

  /**
   * Categorie con almeno un piatto
   */
  get filledCategories(): Category[] {
    return this.data.categories.filter(({ id }) => this.data.plates.some(({ categoryId }) => categoryId === id));
  }

  /**
   * Categorie mostrate, secondo il filtro scelto
   */
  get visibleCategories(): Category[] {
    // La categoria scelta potrebbe essere stata eliminata
    if(!this.data.categories.some(({ id }) => id === this.selectedCategory))
      return this.data.categories;

    return this.data.categories.filter(({ id }) => id === this.selectedCategory);
  }

  /**
   * Porzioni presenti nell'ordine
   */
  get count(): number {
    return this.order.plates.reduce((acc, { amount }) => acc + amount, 0);
  }

  getAmount(plateId: number): number {
    return this.getPlate(plateId, false)?.amount ?? 0;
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

    // Lo decremento
    plate.amount = Math.max(0, plate.amount - 1);
    plate.info.pop();

    // Se l'ammontare è zero
    if(plate.amount === 0) {
      // Rimuovo il piatto dall'ordine
      const index = this.order!.plates.findIndex(({ id }) => plateId === id);
      this.order!.plates.splice(index, 1);
      this.order = this.order;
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

  get total() {
    if(this.order == undefined)
      return 0;

    return this.data.getTotal(this.order.plates);
  }

  async submit() {
    // Un piatto può essere finito dopo averlo aggiunto all'ordine
    if(await this.soldOut.check(this.order.plates))
      return;

    const { total: amount } = this;
    let received: number | undefined = undefined;

    // Se c'è qualcosa da pagare, chiedo i contanti ricevuti
    if(amount > 0) {
      const modal = await this.modalCtrl.create({
        component: CollectPaymentComponent,
        componentProps: { due: amount },
        cssClass: 'sheet'
      });

      await modal.present();

      const { role, data } = await modal.onDidDismiss<number>();

      if(role !== 'confirm')
        return;

      received = data;
    }

    try {
      // Creo e incasso l'ordine nella stessa richiesta
      const { id }: Order = await this.user.api('POST', 'order', { body: { plates: this.order.plates, ...(received == undefined ? {} : { payment: { amount, received } }) } });
      
      // Rimuovo l'ordine corrente
      this.order.plates = [];
      this.showOrder = false;

      // Mostro il modal di conferma
      const modal = await this.modalCtrl.create({
        component: OrderSuccessfulComponent,
        componentProps: { id, change: (received == undefined) ? undefined : received - amount },
        backdropDismiss: false,
        cssClass: 'sheet'
      });

      await modal.present();
    } catch (exception) {
      if(!await this.soldOut.handle(exception, this.order.plates))
        await this.showError(exception);
    }
  }


  async toggleSoldOut(plate: Plate) {
    try {
      // Effettuo la richiesta e aggiorno il piatto con la risposta
      const { soldOut }: Plate = await this.user.api('PATCH', 'plate/' + plate.id + '/sold-out', { body: { soldOut: !plate.soldOut } });
      plate.soldOut = soldOut;
    } catch (exception) {
      await this.showError(exception);
    }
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
