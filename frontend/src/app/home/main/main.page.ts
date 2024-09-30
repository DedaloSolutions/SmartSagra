import { Component, OnInit } from '@angular/core';
import { Order, Plate } from 'src/models';
import { UserService } from 'src/providers';

@Component({
  selector: 'app-main',
  templateUrl: './main.page.html',
  styleUrls: ['./main.page.scss'],
})
export class MainPage {
  order: Order = {
    id: 0,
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

  private getPlate(plateId: number): { id: number, amount: number } {
    // Cerco il piatto nell'ordine
    let plate = this.order.plates.find(({ id }) => id === plateId);

    // Se non è presente
    if(plate == undefined) {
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

  decrement(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId);

    // Lo decremento
    plate.amount = Math.max(0, plate.amount - 1);

    // Se l'ammontare è zero
    if(plate.amount === 0) {
      // Rimuovo il piatto dall'ordine
      const index = this.order.plates.findIndex(({ id }) => plateId === id);
      this.order.plates.splice(index, 1);
    }
  }

  increment(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId);

    // Lo incremento
    plate.amount = Math.min(99, plate.amount + 1);
  }

}
