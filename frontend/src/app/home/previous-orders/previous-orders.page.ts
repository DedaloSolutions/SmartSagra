import { Component, OnInit } from '@angular/core';
import { Order } from 'src/models';
import { UserService } from 'src/providers';

@Component({
  selector: 'app-previous-orders',
  templateUrl: './previous-orders.page.html',
  styleUrls: ['./previous-orders.page.scss'],
})
export class PreviousOrdersPage {
  orders: Order[] = [];

  constructor(public user: UserService) { }

  ionViewWillEnter() {
    this.orders = this.user.orders.filter(({ id }) => id > 0);
  }

}
