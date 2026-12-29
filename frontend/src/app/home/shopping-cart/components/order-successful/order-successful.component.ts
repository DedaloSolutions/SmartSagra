import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { LanguageService } from 'src/providers';

@Component({
    selector: 'app-order-successful',
    templateUrl: './order-successful.component.html',
    styleUrls: ['./order-successful.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    host: { class: 'sheet-content' },
    standalone: false
})
export class OrderSuccessfulComponent  {
  @Input() id!: number;
  @Input() due: number = 0;

  constructor(public modalCtrl: ModalController,
              public language: LanguageService) { }


}
