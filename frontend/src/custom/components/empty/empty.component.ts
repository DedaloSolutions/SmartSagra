import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

/**
 * Messaggio al posto di un elenco vuoto o di un errore, con un'eventuale azione al suo interno
 */
@Component({
    selector: 'dedalo-empty',
    templateUrl: './empty.component.html',
    styleUrls: ['./empty.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class EmptyComponent {
  @Input({ required: true }) icon!: string;
  @Input({ required: true }) text!: string;

}
