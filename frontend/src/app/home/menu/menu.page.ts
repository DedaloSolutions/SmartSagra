import { Component, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Category, Plate } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';
import { PlateFormComponent } from './components/plate-form/plate-form.component';

@Component({
    selector: 'app-menu',
    templateUrl: './menu.page.html',
    styleUrls: ['./menu.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class MenuPage {
  private moving: boolean = false;

  constructor(private alert: AlertController,
              private modalCtrl: ModalController,
              private toast: ToastController,
              private user: UserService,
              public language: LanguageService,
              public data: DataService) { }


  getAllergens({ allergens }: Plate): string {
    return allergens.map((allergen) => this.language.get(allergen)).join(', ');
  }

  /**
   * Apre la scheda di un piatto, o di uno nuovo nella categoria indicata
   */
  async open(categoryId: number, plate?: Plate) {
    const modal = await this.modalCtrl.create({
      component: PlateFormComponent,
      componentProps: { categoryId, plate },
      cssClass: 'sheet'
    });

    await modal.present();
  }

  /**
   * Sposta un piatto prima o dopo quello vicino, nella stessa categoria
   */
  movePlate(plates: Plate[], index: number, offset: 1 | -1) {
    const ids = this.swap(plates, index, offset);

    return this.move(async () => {
      await this.user.api('PATCH', 'plate/order', { body: { categoryId: plates[index].categoryId, ids } });
      this.data.onPlateOrder(ids);
    });
  }

  moveCategory(index: number, offset: 1 | -1) {
    const ids = this.swap(this.data.categories, index, offset);

    return this.move(async () => {
      await this.user.api('PATCH', 'category/order', { body: { ids } });
      this.data.onCategoryOrder(ids);
    });
  }

  private swap(items: Array<{ id: number }>, index: number, offset: 1 | -1): number[] {
    const ids = items.map(({ id }) => id);
    [ ids[index], ids[index + offset] ] = [ ids[index + offset], ids[index] ];

    return ids;
  }

  /**
   * Esegue uno spostamento alla volta, perché ognuno parte dall'ordine lasciato dal precedente
   */
  private async move(send: () => Promise<void>) {
    if(this.moving)
      return;

    this.moving = true;

    try {
      await send();
    } catch (exception) {
      await this.showError(exception);
    } finally {
      this.moving = false;
    }
  }


  async addCategory() {
    const name = await this.askName('New category');

    if(name == undefined)
      return;

    try {
      this.data.onCategoryAdd(await this.user.api('POST', 'category', { body: { name } }));
    } catch (exception) {
      await this.showError(exception);
    }
  }

  async renameCategory(category: Category) {
    const name = await this.askName('Name of the category', category.name);

    if(name == undefined || name === category.name)
      return;

    try {
      this.data.onCategoryEdit(await this.user.api('PATCH', 'category/' + category.id, { body: { name } }));
    } catch (exception) {
      await this.showError(exception);
    }
  }

  async removeCategory(category: Category) {
    // Una categoria con dei piatti non può essere eliminata
    if(this.data.plates.some(({ categoryId }) => categoryId === category.id)) {
      const alert = await this.alert.create({
        message: this.language.get('You cannot delete a category if it has plates in it'),
        mode: 'ios',
        buttons: [ { text: this.language.get('Ok') } ]
      });

      await alert.present();
      return;
    }

    const alert = await this.alert.create({
      message: this.language.get('Are you sure to delete the category') + ' "' + category.name + '"?',
      mode: 'ios',
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'destructive', text: this.language.get('Delete') }
      ]
    });

    await alert.present();

    if((await alert.onDidDismiss()).role !== 'destructive')
      return;

    try {
      await this.user.api('DELETE', 'category/' + category.id);
      this.data.onCategoryDelete(category.id);
    } catch (exception) {
      await this.showError(exception);
    }
  }

  /**
   * Chiede il nome di una categoria. Se viene annullato o lasciato vuoto non restituisce nulla
   */
  private async askName(header: string, value: string = ''): Promise<string | undefined> {
    const alert = await this.alert.create({
      header: this.language.get(header),
      mode: 'ios',
      inputs: [ { type: 'text', name: 'value', value, attributes: { maxlength: 255, 'aria-label': this.language.get('Name of the category') } } ],
      buttons: [
        { role: 'cancel', text: this.language.get('Cancel') },
        { role: 'confirm', text: this.language.get('Confirm') }
      ]
    });

    await alert.present();

    const { role, data } = await alert.onDidDismiss<{ values: { value: string } }>();

    return (role === 'confirm') ? (data?.values.value.trim() || undefined) : undefined;
  }

  private async showError(exception: unknown) {
    const toast = await this.toast.create({
      message: this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later'),
      duration: 2500,
      color: 'danger'
    });

    await toast.present();
  }

}
