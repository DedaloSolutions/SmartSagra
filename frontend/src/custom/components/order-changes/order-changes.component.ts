import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { OrderChange } from 'src/models';
import { LanguageService } from 'src/providers';

/**
 * Elenco dei piatti finiti in cucina dopo l'ordine, con quello che li ha sostituiti
 */
@Component({
    selector: 'dedalo-order-changes',
    template: `
      @for (change of changes; track $index) {
        <div>{{ change.name }} {{ change.replacement == null ? language.get('ran out, removed') : language.get('ran out, replaced with') + ' ' + change.replacement }}</div>
      }
    `,
    styles: ':host { display: block; overflow-wrap: anywhere; }',
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class OrderChangesComponent {
  @Input({ required: true }) changes!: OrderChange[];

  constructor(public language: LanguageService) { }

}
