import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { LanguageService, ReceiptService } from 'src/providers';

@Component({
    selector: 'app-order-successful',
    templateUrl: './order-successful.component.html',
    styleUrls: ['./order-successful.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class OrderSuccessfulComponent {
  @Input() id: number = 0;
  @Input() change?: number;

  constructor(public modalCtrl: ModalController,
              public receipt: ReceiptService,
              public language: LanguageService) { }

}
