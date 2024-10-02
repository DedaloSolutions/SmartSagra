import { Component } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { Order, PlateAmount } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';
import { OrderSuccessfulComponent } from './components/order-successful/order-successful.component';

@Component({
  selector: 'app-cash-register',
  templateUrl: './cash-register.page.html',
  styleUrls: ['./cash-register.page.scss'],
})
export class CashRegisterPage {
  order: Omit<Order, 'id' | 'createdAt'> = { plates: [] }

  constructor(private modalCtrl: ModalController,
              private toast: ToastController,
              public language: LanguageService,
              public user: UserService) { }

  
  amount = new Proxy<any>({}, {
    get: (_, propertyKey) => {
      const plate = this.order.plates.find(({ id }) => id === Number.parseInt(propertyKey.toString()));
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

  get total() {
    if(this.order == undefined)
      return 0;

    return this.order.plates.reduce(
      (acc, plate) => {
        const price = this.user.plates.find(({ id }) => plate.id === id)!.price;

        acc += price * plate.amount;
        return acc;
      },
    0);
  }


  async submit() {
    try {
      // Effettuo la richiesta
      const { id } = await this.user.api('POST', 'order', { body: { plates: this.order.plates } });
      
      // Rimuovo l'ordine corrente
      this.order.plates = [];

      // Mostro il modal di conferma
      const modal = await this.modalCtrl.create({
        component: OrderSuccessfulComponent,
        componentProps: { id },
        backdropDismiss: false,
        cssClass: 'round'
      });

      await modal.present();
    } catch (exception) {
      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }
}
