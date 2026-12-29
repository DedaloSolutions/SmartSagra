import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Order, Plate, PlateAmount } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';
import { OrderSuccessfulComponent } from './components/order-successful/order-successful.component';

@Component({
    selector: 'app-shopping-cart',
    templateUrl: './shopping-cart.page.html',
    styleUrls: ['./shopping-cart.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ShoppingCartPage implements OnInit {
  order?: Omit<Order, 'createdAt'>;
  notFound: boolean = false;
  
  constructor(private alert: AlertController,
              private route: ActivatedRoute,
              private toast: ToastController,
              private modalCtrl: ModalController,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  ngOnInit() {
    // Subscribe to query parameters and get them
    this.route.queryParams.subscribe(
      async (params) => {
        // Controllo se è presente un id ordine
        const { orderId: orderIdStr } = params;

        // Se non è presente
        if(orderIdStr == undefined)
          // Inizializzo con l'ordine di corso
          this.order = { id: 0, ...this.data.currentOrder };
        else {
          try {
            this.order = await this.user.api('GET', 'order/' + orderIdStr);
          } catch (exception) {
            // TODO: Mostro un messaggio di errore, se diverso dal Not Found
          }

          // Se non l'ho trovato, imposto il flag
          if(this.order == undefined)
            this.notFound = true;
        }
      }
    );
  }


  amount = new Proxy<any>({}, {
    get: (_, propertyKey) => {
      const plate = this.order?.plates.find(({ id }) => id === Number.parseInt(propertyKey.toString()));
      return plate?.amount || 0;
    },
    set: (_, propertyKey, value) => {
      return true;
    }
  })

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
            header: 'Sei sicuro?',
            message: 'Impostando la quantità a zero, eliminerai definitivamente il piatto dal tuo carrello.',
            mode: 'ios',
            buttons: [
              {
                role: 'cancel',
                text: 'Annulla'
              },
              {
                role: 'destructive',
                text: 'Elimina'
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
      this.order = this.order;
    }
  }

  increment(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId, true);

    // Lo incremento
    plate.amount = Math.min(99, plate.amount + 1);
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

    return this.order.plates.reduce(
      (acc, plate) => {
        const { price } = this.data.getOrderedPlate(plate);

        acc += price * plate.amount;
        return acc;
      },
    0);
  }

  
  async submit() {
    // Mi assicuro ci sia un'ordine per l'intellisense
    if(this.order == undefined)
      throw new Error('Order not found');

    try {
      // Effettuo la richiesta
      await this.user.api('POST', 'order', { body: { plates: this.order.plates } });
    } catch (exception) {
      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();

      // Esco dalla funzione
      return;
    }

    // Rimuovo l'ordine corrente
    this.data.currentOrder.plates = [];

    // Mostro il modal di conferma
    const modal = await this.modalCtrl.create({
      component: OrderSuccessfulComponent,
      backdropDismiss: false,
      cssClass: 'round'
    });

    await modal.present();
  }

}
