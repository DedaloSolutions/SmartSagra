import { Component, OnInit } from '@angular/core';
import { Plate } from 'src/models';

@Component({
  selector: 'app-main',
  templateUrl: './main.page.html',
  styleUrls: ['./main.page.scss'],
})
export class MainPage implements OnInit {
  plates: Plate[] = [
    { id: 1, image: 'assets/images/bread.jpg', name: 'Coperto', price: 1.5 }
  ];

  amounts: number[] = this.plates.map(() => 0);

  constructor() { }

  ngOnInit() {
  }

}
