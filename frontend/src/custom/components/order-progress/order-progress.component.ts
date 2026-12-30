import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { PlateAmount, PlateStatus } from 'src/models';
import { DataService, LanguageService } from 'src/providers';

interface Step {
  status: PlateStatus,
  icon: string,
  amount: number, // Porzioni che si trovano in questa fase
  done: boolean // Indica se tutte le porzioni l'hanno superata
}

/**
 * Avanzamento di un ordine, dal ricevimento alla consegna
 */
@Component({
    selector: 'dedalo-order-progress',
    templateUrl: './order-progress.component.html',
    styleUrls: ['./order-progress.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class OrderProgressComponent {
  @Input({ required: true }) plates!: PlateAmount[];

  constructor(public language: LanguageService,
              public data: DataService) { }

  get steps(): Step[] {
    // Una porzione da sostituire è ancora in preparazione
    const plates = this.plates.map((plate) => ({ ...plate, info: plate.info.map((info) => (info.status === 'unavailable') ? { ...info, status: 'sent' as PlateStatus } : info) }));
    const statuses = this.data.getStatuses(plates);
    const icons: Array<[ PlateStatus, string ]> = [
      [ 'new', 'receipt-outline' ],
      [ 'sent', 'flame-outline' ],
      [ 'ready', 'notifications-outline' ],
      [ 'delivered', 'checkmark-outline' ]
    ];

    // Fase in cui si trova la porzione più indietro
    const first = icons.findIndex(([ status ]) => status === statuses[0]?.status);

    return icons.map(([ status, icon ], i) => ({
      status,
      icon,
      amount: statuses.find((item) => item.status === status)?.amount ?? 0,
      done: i < first
    }));
  }

}
