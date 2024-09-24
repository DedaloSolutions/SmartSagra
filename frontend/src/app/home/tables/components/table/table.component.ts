import { Component, ElementRef, Input, OnChanges, Renderer2, SimpleChanges, ViewChild } from '@angular/core';

@Component({
  selector: 'dedalo-table',
  templateUrl: './table.component.html',
  styleUrls: ['./table.component.scss']
})
export class TableComponent implements OnChanges {
  @Input({ required: true }) name!: string;
  @Input({ required: true }) seats!: number;
  @Input({ required: true }) rotated!: boolean;


  constructor(private element: ElementRef,
              private renderer: Renderer2) { }

  ngOnChanges(changes: SimpleChanges): void {
    const { seats, rotated } = changes;

    // Se seats è stato modificato, aggiorno la proprietà CSS
    if(seats != undefined)
      this.element.nativeElement.style.setProperty('--seats', (this.seats) + (this.seats % 2 === 0 ? 0 : 1));

    // Se rotated è stato modificato, aggiorno la classe CSS
    if(rotated != undefined) {
      if(this.rotated)
        this.renderer.addClass(this.element.nativeElement, 'rotated');
      else
        this.renderer.removeClass(this.element.nativeElement, 'rotated');
    }
  }


  getSeats(mode: 'even' | 'odd') {
    const seats: number[] = [];

    for(let i=0; i<this.seats; i++) {
      if((mode === 'even' && i%2 === 0) || (mode === 'odd' && i%2 !== 0))
        continue;

      seats.push(i);
    }

    return seats;
  }
}
