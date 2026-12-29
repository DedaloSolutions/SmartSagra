import { Component, ChangeDetectionStrategy } from '@angular/core';
import { DataService, LanguageService, UserService } from 'src/providers';

@Component({
    selector: 'app-home',
    templateUrl: './home.page.html',
    styleUrls: ['./home.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class HomePage {

  constructor(public language: LanguageService,
              public user: UserService,
              public data: DataService) { }


}
