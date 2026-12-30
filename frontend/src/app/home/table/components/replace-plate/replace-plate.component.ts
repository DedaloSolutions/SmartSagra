import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { Order, Plate } from 'src/models';
import { DataService, LanguageService, RestException, UserService } from 'src/providers';

export interface ReplacedItem {
  orderId: number,
  plateId: number,
  index: number
}

/**
 * Fa scegliere al cameriere con cosa sostituire una o più porzioni uguali di un piatto finito.
 * Si chiude con gli importi rimborsati online e quelli da ritirare in cassa
 */
@Component({
    selector: 'app-replace-plate',
    templateUrl: './replace-plate.component.html',
    styleUrls: ['./replace-plate.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class ReplacePlateComponent {
  @Input() name!: string;
  @Input() notes: string = '';
  @Input() items!: ReplacedItem[];

  q: string = '';
  selected?: Plate;
  newNotes: string = '';

  saving: boolean = false;
  error?: string;

  private refunded: number = 0;
  private credits: { [orderId: number]: number } = {};

  constructor(private user: UserService,
              private data: DataService,
              public modalCtrl: ModalController,
              public language: LanguageService) { }

  /**
   * Piatti disponibili, a partire da quelli dello stesso tipo
   */
  get plates(): Plate[] {
    const q = this.q.trim().toLowerCase();
    const categoryId = this.data.plates.find(({ id }) => id === this.items[0]?.plateId)?.categoryId;

    return this.data.plates
      .filter(({ id, name, soldOut }) => id !== this.data.placeId && !soldOut && name.toLowerCase().includes(q))
      .sort((a, b) => Number(b.categoryId === categoryId) - Number(a.categoryId === categoryId) || a.categoryId - b.categoryId || a.name.localeCompare(b.name));
  }

  async submit(replacement?: Plate) {
    if(this.saving)
      return;

    this.saving = true;
    this.error = undefined;

    try {
      // Parto dall'ultima porzione, perché togliendone una cambia la posizione delle successive
      const items = [ ...this.items ].sort((a, b) => b.index - a.index);

      for(const item of items) {
        const { order, refunded, credit }: { order: Order, refunded: number, credit: number } = await this.user.api('POST', 'order/' + item.orderId + '/replace', {
          body: { plateId: item.plateId, index: item.index, replacementId: replacement?.id ?? null, notes: (replacement == undefined) ? '' : this.newNotes.trim() }
        });

        this.data.onOrderEdit(order);
        this.refunded += refunded;
        this.credits[item.orderId] = credit;

        // Se una delle successive non riesce, riprovo solo quelle rimaste
        this.items = this.items.filter((current) => current !== item);
      }

      await this.close();
    } catch (exception) {
      this.error = this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later');
    } finally {
      this.saving = false;
    }
  }

  async close() {
    await this.modalCtrl.dismiss({ refunded: this.refunded, credits: this.credits });
  }

}
