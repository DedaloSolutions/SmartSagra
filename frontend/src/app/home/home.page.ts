import { Component, OnInit } from '@angular/core';
import { DataService, LanguageService, UserService } from 'src/providers';

@Component({
  selector: 'app-home',
  templateUrl: './home.page.html',
  styleUrls: ['./home.page.scss'],
})
export class HomePage implements OnInit {

  constructor(public language: LanguageService,
              public user: UserService,
              public data: DataService) { }

  ngOnInit() {
  }

}
