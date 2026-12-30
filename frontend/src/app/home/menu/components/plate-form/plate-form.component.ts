import { Component, ElementRef, Input, OnDestroy, OnInit, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { AlertController, ModalController, ToastController } from '@ionic/angular';
import { Allergen, ALLERGENS, Category, Plate } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';
import { GetPlateImagePipe } from 'src/custom/pipes/get-plate-image/get-plate-image.pipe';
import { resizePicture } from './resize-picture';

/**
 * Scheda per aggiungere, modificare o eliminare un piatto
 */
@Component({
    selector: 'app-plate-form',
    templateUrl: './plate-form.component.html',
    styleUrls: ['./plate-form.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class PlateFormComponent implements OnInit, OnDestroy {
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  @Input() plate?: Plate; // Assente se il piatto è nuovo
  @Input() categoryId!: number;

  readonly possibleAllergens = ALLERGENS;

  // Modifico una copia, così la chiusura senza salvare non cambia il piatto
  name: string = '';
  price: number | null = null;
  description: string = '';
  allergens: Allergen[] = [];

  picture?: Blob | null; // null se va eliminata, assente se non è cambiata
  preview?: string;
  saving: boolean = false;

  constructor(private alert: AlertController,
              private toast: ToastController,
              private user: UserService,
              public modalCtrl: ModalController,
              public language: LanguageService,
              public data: DataService) { }

  ngOnInit(): void {
    if(this.plate == undefined)
      return;

    const { name, price, description, allergens, categoryId } = this.plate;
    Object.assign(this, { name, price, description, allergens: [ ...allergens ], categoryId });
  }

  ngOnDestroy(): void {
    this.setPreview(undefined);
  }

  get categories(): Category[] {
    return this.data.categories;
  }

  get valid(): boolean {
    return this.name.trim().length > 0 && this.price != undefined && this.price >= 0;
  }

  toggle(allergen: Allergen) {
    this.allergens = this.allergens.includes(allergen) ? this.allergens.filter((current) => current !== allergen) : [ ...this.allergens, allergen ];
  }

  async selectPicture() {
    const { nativeElement: input } = this.fileInput;
    const file = input.files?.[0];

    if(file == undefined)
      return;

    try {
      this.picture = await resizePicture(file);
      this.setPreview(URL.createObjectURL(this.picture));
    } catch (exception) {
      await this.showError(new RestException(400, 'The image cannot be used, choose another one'));
    } finally {
      // Permetto di scegliere di nuovo lo stesso file
      input.value = '';
    }
  }

  removePicture() {
    this.picture = null;
    this.setPreview(undefined);
  }

  private setPreview(url?: string) {
    if(this.preview != undefined)
      URL.revokeObjectURL(this.preview);

    this.preview = url;
  }

  async save() {
    if(!this.valid || this.saving)
      return;

    this.saving = true;

    try {
      const body = { name: this.name.trim(), price: Math.round(this.price! * 100) / 100, categoryId: this.categoryId, description: this.description, allergens: this.allergens };

      if(this.plate == undefined) {
        // Se l'immagine non viene caricata il piatto esiste già, quindi riprovando lo modifico
        this.plate = await this.user.api('POST', 'plate', { body }) as Plate;
        this.data.onPlateAdd(this.plate);
      } else
        this.data.onPlateEdit(await this.user.api('PATCH', 'plate/' + this.plate.id, { body }));

      if(this.picture !== undefined) {
        const form = new FormData();
        form.set('picture', this.picture ?? '');

        await this.user.api('PATCH', 'plate/' + this.plate.id, { body: form });

        // L'indirizzo resta in uso nel menu, quindi non va liberato alla chiusura
        GetPlateImagePipe.set(this.plate.id, this.preview ?? null);
        this.preview = undefined;
      }

      await this.modalCtrl.dismiss();
    } catch (exception) {
      await this.showError(exception);
    } finally {
      this.saving = false;
    }
  }

  async remove(plate: Plate) {
    const alert = await this.alert.create({
      message: this.language.get('Are you sure to delete the plate') + ' "' + plate.name + '"?',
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
      await this.user.api('DELETE', 'plate/' + plate.id);

      this.data.onPlateDelete(plate.id);
      await this.modalCtrl.dismiss();
    } catch (exception) {
      await this.showError(exception);
    }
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
