import { Component, ElementRef, Input, OnChanges, Renderer2, ChangeDetectionStrategy } from '@angular/core';
import { Group } from 'src/models';
import { DataService, LanguageService } from 'src/providers';

@Component({
    selector: 'dedalo-table',
    templateUrl: './table.component.html',
    styleUrls: ['./table.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TableComponent implements OnChanges {
  @Input({ required: true }) id!: number;
  @Input({ required: true }) name!: string;
  @Input({ required: true }) rotated!: boolean;
  @Input({ required: true }) seats!: Array<number | null>;
  @Input({ required: true }) groups!: Group[];
  @Input({ required: true }) reserved!: number; // Posti da tenere liberi per le prenotazioni
  @Input({ required: true }) status!: 'free' | 'booked' | 'occupied';

  constructor(public element: ElementRef,
              private renderer: Renderer2,
              private language: LanguageService,
              private data: DataService) { }

  ngOnChanges(): void {
    // Aggiorno la proprietà CSS per i posti a sedere
    this.element.nativeElement.style.setProperty('--seats', (this.seats.length) + (this.seats.length % 2 === 0 ? 0 : 1));

    // Aggiorno la classe CSS per la rotazione
    if(this.rotated)
      this.renderer.addClass(this.element.nativeElement, 'rotated');
    else
      this.renderer.removeClass(this.element.nativeElement, 'rotated');
  }


  get occupatedSeats(): number {
    // Conto le persone di tutti i gruppi
    return this.groups.reduce((sum, group) => sum + this.data.getPeople(group), 0);
  }

  getSeats(): Array<'busy' | 'reserved' | 'free'> {
    const occupatedSeats = this.occupatedSeats;

    return this.seats.map((_, i) => (i < occupatedSeats) ? 'busy' : ((i < occupatedSeats + this.reserved) ? 'reserved' : 'free'));
  }

  getStatusLabel(): string {
    return this.language.get({ free: 'Free', booked: 'Booked', occupied: 'Occupied' }[this.status]);
  }
}
