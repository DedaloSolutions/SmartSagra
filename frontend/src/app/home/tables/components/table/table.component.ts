import { Component, ElementRef, Input, OnChanges, Renderer2, SimpleChanges, ViewChild, ChangeDetectionStrategy } from '@angular/core';
import { Group, Order } from 'src/models';
import { DataService, UserService } from 'src/providers';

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

  constructor(public element: ElementRef,
              private renderer: Renderer2,
              private user: UserService,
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
    if(this.groups == undefined)
      return Number.NaN;

    // Ottengo tutti gli ordini
    const orders = this.groups.reduce(
      (arr, group) => {
        return [ ...arr, ...group.orders ];
      },
    [] as Order[]);

    // Conto quanti coperti sono presenti
    const nPeople = orders.reduce(
      (sum, order) => {
        return sum + (order.plates.find(({ id }) => id === this.data.placeId)?.amount || 0);
      },
    0);

    // Restituisco il numero di persone
    return nPeople;
  }

  getSeats(): boolean[] {
    const occupatedSeats = this.occupatedSeats;
    return Array.from({ length: this.seats.length }).map((_, i) => i < occupatedSeats);
  }
}
