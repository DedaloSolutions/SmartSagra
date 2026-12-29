import { Component, ChangeDetectionStrategy } from '@angular/core';
import { ModalController } from '@ionic/angular';
import { LanguageService } from 'src/providers';

@Component({
    selector: 'app-order-successful',
    templateUrl: './order-successful.component.html',
    styleUrls: ['./order-successful.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class OrderSuccessfulComponent  {

  constructor(public modalCtrl: ModalController,
              public language: LanguageService) { }


}
