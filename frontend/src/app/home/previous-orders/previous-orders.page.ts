import { Component, OnInit } from '@angular/core';
import { Order } from 'src/models';

@Component({
  selector: 'app-previous-orders',
  templateUrl: './previous-orders.page.html',
  styleUrls: ['./previous-orders.page.scss'],
})
export class PreviousOrdersPage implements OnInit {
  orders: Order[] = [
    {
      id: 1,
      createdAt: new Date().toISOString(),
      plates: [
        { id: 1, image: 'assets/images/bread.jpg', name: 'Coperto', price: 1.5, amount: 99 }
      ]
    }
  ]

  constructor() { }

  ngOnInit() {
  }

}
