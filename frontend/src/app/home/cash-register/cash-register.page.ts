import { Component, OnDestroy, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Category, Order, Plate, PlateAmount } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';
import { OrderSuccessfulComponent } from './components/order-successful/order-successful.component';
import { CollectPaymentComponent } from 'src/custom/components/collect-payment/collect-payment.component';
import { PlateDetailsComponent } from './components/plate-details/plate-details.component';
import { GetPlateImagePipe } from 'src/custom/pipes/get-plate-image/get-plate-image.pipe';

@Component({
    selector: 'app-cash-register',
    templateUrl: './cash-register.page.html',
    styleUrls: ['./cash-register.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class CashRegisterPage implements OnInit, OnDestroy {
  categories: Category[] = [];

  order: Omit<Order, 'id' | 'createdAt'> = { plates: [] }
  showOrder: boolean = false;

  edit: boolean = false;

  constructor(private alert: AlertController,
              private modalCtrl: ModalController,
              private toast: ToastController,
              public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  async ngOnInit(): Promise<void> {
    // Carico le categorie
    this.categories = await this.user.api('GET', 'category/list');

    // Aggiungo i listener per gli eventi websocket
    this.user.socket?.on('category:add', this.onCategoryAdd);
    this.user.socket?.on('category:edit', this.onCategoryEdit);
    this.user.socket?.on('category:delete', this.onCategoryDelete);
    this.user.socket?.on('plate:delete', this.onPlateDelete);
  }

  ngOnDestroy(): void {
    // Rimuovo i listener per gli eventi websocket
    this.user.socket?.off('category:add', this.onCategoryAdd);
    this.user.socket?.off('category:edit', this.onCategoryEdit);
    this.user.socket?.off('category:delete', this.onCategoryDelete);
    this.user.socket?.off('plate:delete', this.onPlateDelete);
  }
  

  private onPlateDelete = (plateId: number) => {
    // Rimuovo il piatto dall'ordine in corso, perché non è più ordinabile
    this.order.plates = this.order.plates.filter(({ id }) => id !== plateId);
  }

  private onCategoryAdd = (category: Category) => {
    // Aggiungo la categoria all'array
    this.categories.push(category);
  }

  private onCategoryEdit = (category: Category) => {
    // Cerco la categoria nell'array
    const index = this.categories.findIndex(({ id }) => id === category.id);

    if(index === -1)
      return;

    // Aggiorno la categoria
    this.categories[index] = category;
  }

  private onCategoryDelete = (categoryId: number) => {
    // Cerco la categoria nell'array
    const index = this.categories.findIndex(({ id }) => id === categoryId);

    if(index === -1)
      return;

    // Rimuovo la categoria
    this.categories.splice(index, 1);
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
    const { total: amount } = this;
    let received: number | undefined = undefined;

    // Se c'è qualcosa da pagare, chiedo i contanti ricevuti
    if(amount > 0) {
      const modal = await this.modalCtrl.create({
        component: CollectPaymentComponent,
        componentProps: { due: amount },
        cssClass: 'round'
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

      // Mostro il modal di conferma
      const modal = await this.modalCtrl.create({
        component: OrderSuccessfulComponent,
        componentProps: { id, change: (received == undefined) ? undefined : received - amount },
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


  async addCategory() {
    try {
      // Effettuo la richiesta
      const category: Category = await this.user.api('POST', 'category', { body: { name: 'Nuova categoria', price: 1 } });

      // Inserisco la categoria nell'array
      this.categories.push(category);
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

  async removeCategory(category: Category) {
    try {
      // Controllo se la categoria ha qualche piatto
      if(this.data.plates.some(({ categoryId }) => categoryId === category.id)) {
        // Mostro un'alert
        const alert = await this.alert.create({
          message: this.language.get('You cannot delete a category if it has plates in it'),
          mode: 'ios',
          buttons: [ { text: this.language.get('Ok') } ]
        });

        await alert.present();

        // Esco dalla funzione
        return;
      }

      
      // Creo un'alert di conferma
      const confirmed = await new Promise(
        async (resolve) => {
          const alert = await this.alert.create({
            message: this.language.get('Are you sure to delete the category') + ' "' + category.name + '"?',
            mode: 'ios',
            buttons: [
              {
                text: this.language.get('Cancel'),
                role: 'cancel'
              },
              {
                text: this.language.get('Delete'),
                role: 'destructive'
              }
            ]
          });

          alert.onDidDismiss().then(
            ({ role }) => {
              resolve(role === 'destructive');
            }
          );

          await alert.present();
        }
      )

      if(!confirmed)
        return;


      // Effettuo la richiesta
      await this.user.api('DELETE', 'category/' + category.id);

      // Cerco l'indice della categoria
      const index = this.categories.findIndex(({ id }) => category.id === id);

      if(index !== -1)
        this.categories.splice(index, 1);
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


  async addPlate(category: Category) {
    try {
      // Effettuo la richiesta
      const plate: Plate = await this.user.api('POST', 'plate', { body: { name: 'Nuovo piatto', price: 1, categoryId: category.id } });

      // Inserisco il piatto nell'array
      this.data.plates.push(plate);

      // Riassegno l'array per aggiornare la pipe
      this.data.plates = [ ...this.data.plates ];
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

  async updatePlate<T extends keyof Plate>(plate: Plate, propertyKey: T, element: HTMLElement) {
    try {
      // Estrapolo il valore
      const value = (propertyKey === 'price') ? Number.parseFloat((element as HTMLInputElement).value) : element.innerText;

      
      // Se il valore non è cambiato
      if(value === plate[propertyKey])
        return;

      if((typeof value === 'string' && value.trim().length === 0) || (typeof value === 'number' && Number.isNaN(value)))
        throw new RestException(400, 'Insert a value');

      // Effettuo la richiesta
      await this.user.api('PATCH', 'plate/' + plate.id, { body: { [propertyKey]: value } });

      // Aggiorno il valore nell'oggetto
      plate[propertyKey] = value as Plate[T];
    } catch (exception) {
      // Imposto nuovamente il valore precedente
      (element as any)[propertyKey === 'price' ? 'value' : 'innerText'] = plate[propertyKey];

      // Creo un toast di errore
      const toast = await this.toast.create({
        message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
        duration: 1500,
        color: 'danger'
      });

      await toast.present();
    }
  }

  async editDetails(plate: Plate) {
    const modal = await this.modalCtrl.create({
      component: PlateDetailsComponent,
      componentProps: { plate },
      cssClass: 'round'
    });

    await modal.present();
  }

  async toggleSoldOut(plate: Plate) {
    try {
      // Effettuo la richiesta e aggiorno il piatto con la risposta
      const { soldOut }: Plate = await this.user.api('PATCH', 'plate/' + plate.id + '/sold-out', { body: { soldOut: !plate.soldOut } });
      plate.soldOut = soldOut;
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

  async removePlate(plate: Plate) {
    try {
      // Creo un'alert di conferma
      const confirmed = await new Promise(
        async (resolve) => {
          const alert = await this.alert.create({
            message: this.language.get('Are you sure to delete the plate') + ' "' + plate.name + '"?',
            mode: 'ios',
            buttons: [
              {
                text: this.language.get('Cancel'),
                role: 'cancel'
              },
              {
                text: this.language.get('Delete'),
                role: 'destructive'
              }
            ]
          });

          alert.onDidDismiss().then(
            ({ role }) => {
              resolve(role === 'destructive');
            }
          );

          await alert.present();
        }
      )

      if(!confirmed)
        return;

      // Effettuo la richiesta
      await this.user.api('DELETE', 'plate/' + plate.id);

      // Cerco l'indice del piatto
      const index = this.data.plates.findIndex(({ id }) => plate.id === id);

      if(index !== -1)
        this.data.plates.splice(index, 1);

      // Riassegno l'array per fare aggiornare le pipe
      this.data.plates = [ ...this.data.plates ];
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


  onDragStart(event: DragEvent, plate: Plate) {
    // Imposto l'id del piatto e della categoria sull'evento del drag
    event.dataTransfer?.setData('text/plain', JSON.stringify({ plateId: plate.id, categoryId: plate.categoryId }));
    event.dataTransfer!.effectAllowed = 'move';
  }

  allowDrop(event: DragEvent) {
    // Prevengo il comportamento di default
    event.preventDefault();
  }

  async onDrop(event: DragEvent, targetCategory: Category) {
    // Prevengo il comportamento di default
    event.preventDefault();

    // Estrapolo i dati dall'evento
    const eventData = event.dataTransfer?.getData('text');

    // Se non sono presenti
    if(eventData == undefined)
      // Esco dalla funzione
      return;

    // Altrimenti estrapolo l'id del piatto e della categoria di partenza
    const { plateId, categoryId }: { plateId: number, categoryId: number } = JSON.parse(eventData);

    // Se la categoria di partenza è la stessa della categoria di destinazione
    if(categoryId === targetCategory.id)
      // Esco dalla funzione
      return;

    // Ottengo il piatto
    const plate = this.data.plates.find(({ id }) => id === plateId);

    // Se non l'ho trovato
    if(plate == undefined)
      // Esco dalla funzione
      return;

    try {
      // Effettuo la richiesta
      await this.user.api('PATCH', 'plate/' + plateId, { body: { categoryId: targetCategory.id } });

      // Imposto la nuova categoria
      plate.categoryId = targetCategory.id;

      // Riassegno l'array per aggiornare le pipe
      this.data.plates = [ ...this.data.plates ];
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
