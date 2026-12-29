import { Component, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { LanguageService } from 'src/providers';

@Component({
    selector: 'app-successful-registration',
    templateUrl: './successful-registration.page.html',
    styleUrls: ['./successful-registration.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class SuccessfulRegistrationPage {

  constructor(public language: LanguageService) { }

}
