import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Order, Plate, PlateAmount } from 'src/models';
import { DataService, LanguageService, UserService } from 'src/providers';

@Component({
    selector: 'app-main',
    templateUrl: './main.page.html',
    styleUrls: ['./main.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class MainPage {
  
  constructor(public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  
  amount = new Proxy<any>({}, {
    get: (_, propertyKey) => {
      const plate = this.data.currentOrder.plates.find(({ id }) => id === Number.parseInt(propertyKey.toString()));
      return plate?.amount || 0;
    },
    set: (_, propertyKey, value) => {
      return true;
    }
  })

  private getPlate(plateId: number): PlateAmount {
    // Cerco il piatto nell'ordine
    let plate = this.data.currentOrder.plates.find(({ id }) => id === plateId);

    // Se non è presente
    if(plate == undefined) {
      // Lo inizializzo
      plate = {
        id: plateId,
        amount: 0,
        info: []
      }

      // Lo inserisco nell'ordine
      this.data.currentOrder.plates.push(plate);
    }

    // Lo restituisco
    return plate;
  }

  decrement(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId);

    // Lo decremento
    plate.amount = Math.max(0, plate.amount - 1);
    plate.info.pop();

    // Se l'ammontare è zero
    if(plate.amount === 0) {
      // Rimuovo il piatto dall'ordine
      const index = this.data.currentOrder.plates.findIndex(({ id }) => plateId === id);
      this.data.currentOrder.plates.splice(index, 1);
    }
  }

  increment(plateId: number) {
    // Ottengo il piatto
    const plate = this.getPlate(plateId);

    // Lo incremento
    plate.amount = Math.min(99, plate.amount + 1);
    plate.info.push({ status: 'new', notes: '' });
  }

}
