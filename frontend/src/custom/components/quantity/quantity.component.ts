import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { LanguageService } from 'src/providers';

@Component({
    selector: 'dedalo-quantity',
    templateUrl: './quantity.component.html',
    styleUrls: ['./quantity.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class QuantityComponent {
  @Input({ required: true }) value!: number;
  @Input({ required: true }) name!: string; // Nome del piatto, letto dagli screen reader
  @Input() disabled: boolean = false; // Impedisce solo di aumentare

  @Output() increment = new EventEmitter<void>();
  @Output() decrement = new EventEmitter<void>();

  constructor(public language: LanguageService) { }

}
