import { Component, Input, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ModalController, ToastController } from '@ionic/angular';
import { Allergen, ALLERGENS, Plate } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

@Component({
    selector: 'app-plate-details',
    templateUrl: './plate-details.component.html',
    styleUrls: ['./plate-details.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class PlateDetailsComponent implements OnInit {
  @Input() plate!: Plate;

  readonly possibleAllergens = ALLERGENS;

  description: string = '';
  allergens: Allergen[] = [];

  constructor(private toast: ToastController,
              private user: UserService,
              public modalCtrl: ModalController,
              public language: LanguageService) { }

  ngOnInit(): void {
    // Modifico una copia, così la chiusura senza salvare non cambia il piatto
    this.description = this.plate.description;
    this.allergens = [ ...this.plate.allergens ];
  }

  toggle(allergen: Allergen) {
    this.allergens = this.allergens.includes(allergen) ? this.allergens.filter((current) => current !== allergen) : [ ...this.allergens, allergen ];
  }

  async save() {
    try {
      // Effettuo la richiesta
      const { description, allergens }: Plate = await this.user.api('PATCH', 'plate/' + this.plate.id, { body: { description: this.description, allergens: this.allergens } });

      // Aggiorno il piatto
      Object.assign(this.plate, { description, allergens });

      await this.modalCtrl.dismiss();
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
