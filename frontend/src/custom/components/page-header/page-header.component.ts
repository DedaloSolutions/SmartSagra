import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { LanguageService } from 'src/providers';

@Component({
    selector: 'dedalo-page-header',
    templateUrl: './page-header.component.html',
    styleUrls: ['./page-header.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class PageHeaderComponent {
  @Input({ required: true }) title!: string;
  @Input() subtitle?: string;

  // Pagina a cui tornare: se assente, il tasto indietro non viene mostrato
  @Input() back?: string;

  constructor(public language: LanguageService) { }

}
