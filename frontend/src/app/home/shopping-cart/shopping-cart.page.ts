import { Component, OnInit } from '@angular/core';
import { Plate } from 'src/models';

@Component({
  selector: 'app-shopping-cart',
  templateUrl: './shopping-cart.page.html',
  styleUrls: ['./shopping-cart.page.scss'],
})
export class ShoppingCartPage implements OnInit {
  plates: Plate[] = [
    { id: 1, image: 'assets/images/bread.jpg', name: 'Coperto', price: 1.5 }
  ];

  amounts: number[] = this.plates.map(() => 0);
  
  constructor() { }

  ngOnInit() {
  }

  get total() {
    return this.plates.reduce(
      (acc, plate, index) => {
        acc += plate.price * this.amounts[index];
        return acc;
      },
    0)
  }

}
