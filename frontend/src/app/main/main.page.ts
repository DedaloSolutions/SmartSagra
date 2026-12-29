import { Component, ChangeDetectionStrategy } from '@angular/core';
import { LanguageService } from 'src/providers';

@Component({
    selector: 'app-main',
    templateUrl: './main.page.html',
    styleUrls: ['./main.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class MainPage {

  constructor(public language: LanguageService) { }

}
