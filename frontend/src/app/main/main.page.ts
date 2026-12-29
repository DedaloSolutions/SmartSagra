import { Component, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'app-main',
    templateUrl: './main.page.html',
    styleUrls: ['./main.page.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class MainPage {

  constructor() { }


}
