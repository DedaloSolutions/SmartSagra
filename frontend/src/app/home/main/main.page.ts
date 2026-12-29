import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { Category, Plate, PlateAmount } from 'src/models';
import { DataService, LanguageService, UserService } from 'src/providers';

@Component({
    selector: 'app-main',
    templateUrl: './main.page.html',
    styleUrls: ['./main.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class MainPage {
  q: string = '';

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

  /**
   * Piatti da mostrare, divisi per categoria e filtrati dalla ricerca
   */
  get menu(): Array<{ category: Category, plates: Plate[] }> {
    const q = this.normalize(this.q);

    return this.data.categories
      .map((category) => ({
        category,
        plates: this.data.plates.filter(({ categoryId, name, description }) =>
          categoryId === category.id && [ category.name, name, description ].some((str) => this.normalize(str).includes(q))
        )
      }))
      .filter(({ plates }) => plates.length > 0);
  }

  /**
   * Rende un testo confrontabile, ignorando maiuscole e accenti
   */
  private normalize(str: string): string {
    return str.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  getAllergens({ allergens }: Plate): string {
    return allergens.map((allergen) => this.language.get(allergen)).join(', ');
  }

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
    if(plate.amount >= 99)
      return;

    plate.amount++;
    plate.info.push({ status: 'new', notes: '' });
  }

}
