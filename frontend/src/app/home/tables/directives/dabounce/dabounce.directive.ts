import { Directive, EventEmitter, HostListener, Input, OnDestroy, Output } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';

@Directive({
    selector: '[dabounce]',
    standalone: false
})
export class DabounceDirective implements OnDestroy {
  @Input({ alias: 'dabounce' }) ms: number = 700;
  @Output() debounced = new EventEmitter<string>();

  private inputSubject = new Subject<string>();

  constructor() {
    this.inputSubject
      .pipe(debounceTime(this.ms))
      .subscribe(
        (value) => {
          this.debounced.emit(value);
        }
      );
  }

  @HostListener('input', ['$event'])
  onInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.inputSubject.next(value);
  }

  ngOnDestroy(): void {
    this.inputSubject.unsubscribe();
  }
}