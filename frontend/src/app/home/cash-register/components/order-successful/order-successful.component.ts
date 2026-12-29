import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { ModalController } from '@ionic/angular';

@Component({
    selector: 'app-order-successful',
    templateUrl: './order-successful.component.html',
    styleUrls: ['./order-successful.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class OrderSuccessfulComponent {
  id: number = 0;

  constructor(public modalCtrl: ModalController) { }

}
