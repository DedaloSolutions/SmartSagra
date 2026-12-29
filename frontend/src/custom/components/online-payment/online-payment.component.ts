import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { Order } from 'src/models';
import { LanguageService, RestException, UserService } from 'src/providers';

/**
 * Simula un pagamento online, senza chiedere dati reali. Si chiude con il ruolo 'confirm' se è riuscito
 */
@Component({
    selector: 'dedalo-online-payment',
    templateUrl: './online-payment.component.html',
    styleUrls: ['./online-payment.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class OnlinePaymentComponent {
  @Input() orderId!: number;
  @Input() amount!: number;

  loading: boolean = false;
  error?: string;

  constructor(private user: UserService,
              public modalCtrl: ModalController,
              public language: LanguageService) { }

  async pay(outcome: 'success' | 'failure') {
    // Evito un doppio pagamento
    if(this.loading)
      return;

    this.loading = true;
    this.error = undefined;

    try {
      const order: Order = await this.user.api('POST', 'order/' + this.orderId + '/payments', { body: { amount: this.amount, outcome } });

      await this.modalCtrl.dismiss(order, 'confirm');
    } catch (exception) {
      this.error = this.language.get((exception instanceof RestException) ? exception.message : 'Unknown error, retry again later');
    } finally {
      this.loading = false;
    }
  }

}
