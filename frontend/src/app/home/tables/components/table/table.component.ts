import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { Group } from 'src/models';
import { DataService, LanguageService } from 'src/providers';

@Component({
    selector: 'dedalo-table',
    templateUrl: './table.component.html',
    styleUrls: ['./table.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class TableComponent {
  @Input({ required: true }) id!: number;
  @Input({ required: true }) name!: string;
  @Input({ required: true }) rotated!: boolean;
  @Input({ required: true }) seats!: Array<number | null>;
  @Input({ required: true }) groups!: Group[];
  @Input({ required: true }) reserved!: number; // Posti da tenere liberi per le prenotazioni
  @Input({ required: true }) status!: 'free' | 'booked' | 'occupied';

  constructor(private language: LanguageService,
              private data: DataService) { }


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
