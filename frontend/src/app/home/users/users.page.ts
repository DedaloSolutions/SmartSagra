import { Component, OnInit } from '@angular/core';
import { LanguageService, UserService } from 'src/providers';

@Component({
  selector: 'app-users',
  templateUrl: './users.page.html',
  styleUrls: ['./users.page.scss'],
})
export class UsersPage {

  constructor(public language: LanguageService,
              private user: UserService) { }


}
