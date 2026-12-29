import { Directive, EventEmitter, HostListener, Output } from '@angular/core';

@Directive({
    selector: '[swipe]',
    standalone: false
})
export class SwipeDirective {
  @Output() next = new EventEmitter<void>();
  @Output() previous = new EventEmitter<void>();

  swipeCoord = [0, 0];
  swipeTime = new Date().getTime();

  constructor() { }


  @HostListener('touchstart', ['$event'])
  onSwipeStart(event: TouchEvent) {
      this.onSwipe(event, 'start');
  }

  @HostListener('touchend', ['$event'])
  onSwipeEnd(event: TouchEvent) {
      this.onSwipe(event, 'end');
  }

  onSwipe(event: TouchEvent, when: string) {
    const coord: [number, number] = [event.changedTouches[0].clientX, event.changedTouches[0].clientY];
    const time = new Date().getTime();

    if(when === 'start') {
      this.swipeCoord = coord;
      this.swipeTime = time;
    } else if(when === 'end') {
      const direction = [coord[0] - this.swipeCoord[0], coord[1] - this.swipeCoord[1]];
      const duration = time - this.swipeTime;

      if (duration < 1000 // Durata minima
          && Math.abs(direction[0]) > 30 // Long enough
          && Math.abs(direction[0]) > Math.abs(direction[1] * 3)) { // Horizontal enough

        if(direction[0] < 0) {
          this.next.emit();
        } else {
          this.previous.emit();
        }
      }
    }
  }

}
