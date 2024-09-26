import { Component, OnInit } from '@angular/core';
import { ModalController } from '@ionic/angular';

@Component({
  selector: 'app-order-successful',
  templateUrl: './order-successful.component.html',
  styleUrls: ['./order-successful.component.scss'],
})
export class OrderSuccessfulComponent  implements OnInit {

  constructor(public modalCtrl: ModalController) { }

  ngOnInit() {}

}
