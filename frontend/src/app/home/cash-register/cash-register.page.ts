import { Component } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { Category, Order, Plate, PlateAmount } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';
import { OrderSuccessfulComponent } from './components/order-successful/order-successful.component';
import { GetPlateImagePipe } from 'src/custom/pipes/get-plate-image/get-plate-image.pipe';

@Component({
  selector: 'app-cash-register',
  templateUrl: './cash-register.page.html',
  styleUrls: ['./cash-register.page.scss'],
})
export class CashRegisterPage {
  categories: Category[] = [];

  order: Omit<Order, 'id' | 'createdAt'> = { plates: [] }
  showOrder: boolean = false;

  edit: boolean = false;

  constructor(private modalCtrl: ModalController,
              private toast: ToastController,
              public language: LanguageService,
              public user: UserService) { }

  async ngOnInit(): Promise<void> {
    // Carico le categorie
    this.categories = await this.user.api('GET', 'category/list');
  }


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


  toggleEdit() {
    this.edit = !this.edit;
  }

  async updateCategory<T extends keyof Category>(category: Category, propertyKey: T, element: HTMLElement) {
    try {
      // Estrapolo il valore
      const value = element.innerText;

      // Se il valore non è cambiato
      if(value === category[propertyKey])
        return;

      // Effettuo la richiesta
      await this.user.api('PATCH', 'category/' + category.id, { body: { [propertyKey]: value } });

      // Aggiorno il valore nell'oggetto
      category[propertyKey] = value as Category[T];
    } catch (exception) {
      // Imposto nuovamente il valore precedente
      element.innerText = category[propertyKey] as any;

      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  async updatePlate<T extends keyof Plate>(plate: Plate, propertyKey: T, element: HTMLElement) {
    try {
      // Estrapolo il valore
      const value = (propertyKey === 'price') ? Number.parseFloat((element as HTMLInputElement).value) : element.innerText;

      
      // Se il valore non è cambiato
      if(value === plate[propertyKey])
        return;

      // Effettuo la richiesta
      await this.user.api('PATCH', 'plate/' + plate.id, { body: { [propertyKey]: value } });

      // Aggiorno il valore nell'oggetto
      plate[propertyKey] = value as Plate[T];
    } catch (exception) {
      // Imposto nuovamente il valore precedente
      element.innerText = plate[propertyKey] as any;

      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  async updatePlatePicture(plate: Plate, url: string | null) {
    try {
      // Costruisco il form data
      const body = new FormData();
      
      if(url == null)
        body.set('picture', '');
      else
        body.set('picture', await (await fetch(url)).blob());

      // Effettuo la richiesta
      await this.user.api('PATCH', 'plate/' + plate.id, { body });

      // Aggiorno l'url
      GetPlateImagePipe.cache[plate.id]?.next(url);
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
