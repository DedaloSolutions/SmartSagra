import { Component, OnInit } from '@angular/core';
import { UserService } from 'src/providers';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
})
export class HomePage implements OnInit {

  constructor(public user: UserService) { }

  ngOnInit() {
  }

}
