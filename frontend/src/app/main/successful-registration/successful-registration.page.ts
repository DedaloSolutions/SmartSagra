import { Component, OnInit } from '@angular/core';
import { LanguageService } from 'src/providers';

@Component({
  selector: 'app-successful-registration',
  templateUrl: './successful-registration.page.html',
  styleUrls: ['./successful-registration.page.scss'],
})
export class SuccessfulRegistrationPage {

  constructor(public language: LanguageService) { }

}
