import { Component, OnInit } from '@angular/core';
import { Order } from 'src/models';
import { LanguageService, UserService } from 'src/providers';

@Component({
  selector: 'app-previous-orders',
  templateUrl: './previous-orders.page.html',
  styleUrls: ['./previous-orders.page.scss'],
})
export class PreviousOrdersPage {
  orders: Order[] = [];

  constructor(public language: LanguageService,
              public user: UserService) { }

  async ionViewWillEnter() {
    this.orders = await this.user.api('GET', 'order/list');
  }

}
