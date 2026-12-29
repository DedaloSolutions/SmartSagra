import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { LanguageService } from 'src/providers';

/**
 * Chiede i contanti ricevuti e calcola il resto. Si chiude con il ruolo 'confirm' e l'importo ricevuto
 */
@Component({
    selector: 'dedalo-collect-payment',
    templateUrl: './collect-payment.component.html',
    styleUrls: ['./collect-payment.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class CollectPaymentComponent {
  @Input() due!: number;
  @Input() orderId?: number;

  received: number | null = null;

  constructor(public modalCtrl: ModalController,
              public language: LanguageService) { }

  /**
   * Importi proposti: quello esatto e le banconote più vicine
   */
  get suggestions(): number[] {
    return [ this.due, ...[ 5, 10, 20, 50, 100, 200 ].filter((value) => value > this.due).slice(0, 3) ];
  }

  /**
   * Resto da consegnare, oppure null se l'importo ricevuto non basta
   */
  get change(): number | null {
    const change = Math.round(((this.received ?? 0) - this.due) * 100) / 100;

    return (this.received == null || change < 0) ? null : change;
  }

  onKeyDown(event: KeyboardEvent) {
    if(event.key === 'Enter')
      this.confirm();
  }

  confirm() {
    if(this.change === null)
      return;

    this.modalCtrl.dismiss(this.received, 'confirm');
  }

}
