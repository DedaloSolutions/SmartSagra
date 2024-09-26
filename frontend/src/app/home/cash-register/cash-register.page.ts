import { Component, OnInit } from '@angular/core';
import { Order } from 'src/models';
import { UserService } from 'src/providers';

@Component({
  selector: 'app-cash-register',
  templateUrl: './cash-register.page.html',
  styleUrls: ['./cash-register.page.scss'],
})
export class CashRegisterPage {
  order: Order = {
    id: Number.NaN,
    createdAt: new Date().toISOString(),
    plates: []
  }

  constructor(public user: UserService) { }

  
  amount = new Proxy<any>({}, {
    get: (_, propertyKey) => {
      const plate = this.order.plates.find(({ id }) => id === Number.parseInt(propertyKey.toString()));
      return plate?.amount || 0;
    },
    set: (_, propertyKey, value) => {
      return true;
    }
  })

  getPlate(plateId: number, createIfMissing: true): { id: number, amount: number }
  getPlate(plateId: number, createIfMissing: false): { id: number, amount: number } | undefined
  getPlate(plateId: number, createIfMissing: boolean): { id: number, amount: number } | undefined {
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
        amount: 0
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
}
