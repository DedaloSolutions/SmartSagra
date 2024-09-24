import { Component, ElementRef, Input, ViewChild } from '@angular/core';

@Component({
  selector: 'dedalo-table',
  templateUrl: './table.component.html',
  styleUrls: ['./table.component.scss']
})
export class TableComponent {
  @Input({ required: true }) name!: string;
  @Input({ required: true }) seats!: number;
  @Input({ required: true }) rotated!: boolean;

  @ViewChild('label') label?: ElementRef;

  private _height: number = 200;
  margin: number = 12;

  get height(): number {
    return this._height;
  }

  set height(value: number) {
    this._height = value - ((this.label?.nativeElement.offsetHeight || 0) + 24);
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

  get size() {
    const seatHeight = this.height / Math.ceil(this.seats / 2) - this.margin;

    return {
      table: {
        width: (this.height / 6) * 2, // aspect-ratio: 2/6;
        height: this.height
      },
      seat: {
        width: (seatHeight / 4) * 3, // aspect-ratio: 3/4
        height: seatHeight
      }
    }
  }

}
