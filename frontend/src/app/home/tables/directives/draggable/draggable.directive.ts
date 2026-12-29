import { Directive, ElementRef, EventEmitter, HostListener, Input, Output, Renderer2, AfterViewInit } from '@angular/core';

@Directive({
    selector: '[draggable]',
    standalone: false
})
export class DraggableDirective implements AfterViewInit {
  @Output() startDrag = new EventEmitter<void>();
  @Output() move = new EventEmitter<{ x: number, y: number }>();
  @Output() endDrag = new EventEmitter<void>();

  private enabled: boolean = false;
  private isDragging: boolean = false;
  private start: { x: number, y: number } = { x: 0, y: 0 };
  private offset: { x: number, y: number } = { x: 0, y: 0 };

  constructor(private element: ElementRef,
              private renderer: Renderer2) { }

  

  @Input({ required: true })
  get draggable() {
    return this.enabled;
  }

  set draggable(value: boolean) {
    // Aggiorno la variabile
    this.enabled = value;

    // Aggiorno il cursore
    if(this.draggable)
      this.renderer.setStyle(this.element.nativeElement, 'cursor', 'move');
    else
      this.renderer.setStyle(this.element.nativeElement, 'cursor', 'default');
  }

  
  ngAfterViewInit(): void {
    this.renderer.setStyle(this.element.nativeElement, 'position', 'absolute');
  }


  private startDragging(x: number, y: number): void {
    // Imposto il flag per lo spostamento
    this.isDragging = true;

    // Ottengo la differenza tra le coordinate di partenza e la posizione dell'elemento
    const style = window.getComputedStyle(this.element.nativeElement);
    const left = Number.parseInt(style.left);
    const top = Number.parseInt(style.top);

    // Imposto le coordinate di partenza dello spostamento
    this.start = { x, y };
    this.offset = { x: left, y: top };

    // Sollevo l'evento
    this.startDrag.emit();
  }

  private moveElement(currentX: number, currentY: number): void {
    // Se non sto trascinando, non muovo l'elemento
    if(!this.isDragging)
      return;

    // Ottengo la grandezza dell'elemento e del suo contenitore
    const parentRect = this.element.nativeElement.parentElement.getBoundingClientRect();
    const elementRect = this.element.nativeElement.getBoundingClientRect();

    // Calcolo la nuova posizione dell'elemento
    let left = currentX - (this.start.x - this.offset.x);
    let top = currentY - (this.start.y - this.offset.y);

    // Mi assicuro che la coordinata x sia positivo e non faccia fuoriuscire l'elemento dal suo contenitore
    if(left < 0) {
      left = 0;
    } else if (left + elementRect.width > parentRect.width) {
      left = parentRect.width - elementRect.width;
    }

    // Mi assicuro che la coordinata y sia positivo e non faccia fuoriuscire l'elemento dal suo contenitore
    if(top < 0) {
      top = 0;
    } else if (top + elementRect.height > parentRect.height) {
      top = parentRect.height - elementRect.height;
    }

    // Imposto le coordinate all'elemento
    this.renderer.setStyle(this.element.nativeElement, 'left', left + 'px');
    this.renderer.setStyle(this.element.nativeElement, 'top', top + 'px');

    // Sollevo l'evento
    this.move.emit({ x: left, y: top });
  }

  private stopDragging(x: number, y: number) {
    // Verifico di essere in modalità spostamento
    if(!this.isDragging)
      return;

    // Imposto la flag sullo spostamento a false
    this.isDragging = false;


    // Calcolo i valori assoluti di quanto le coordinate si siano spostate
    const deltaX = Math.abs(this.start.x - x);
    const deltaY = Math.abs(this.start.y - y);

    // Verifico se almeno una delle due coordinate esce dalla soglia
    const threshold: number = 10;

    if(deltaX > threshold || deltaY > threshold) 
      // Sollevo l'evento
      this.endDrag.emit();
  }


  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent): void {
    if(!this.draggable)
      return;

    event.preventDefault();
    this.startDragging(event.clientX, event.clientY);
  }

  @HostListener('touchstart', ['$event'])
  onTouchStart(event: TouchEvent): void {
    if(!this.draggable)
      return;

    const touch = event.touches[0];
    this.startDragging(touch.clientX, touch.clientY);
  }

  
  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent): void {
    this.moveElement(event.clientX, event.clientY);
  }

  @HostListener('document:touchmove', ['$event'])
  onTouchMove(event: TouchEvent): void {
    const touch = event.touches[0];
    this.moveElement(touch.clientX, touch.clientY);
  }


  @HostListener('document:mouseup', ['$event'])
  onMouseUp(event: MouseEvent): void {
    this.stopDragging(event.clientX, event.clientY);
  }

  @HostListener('document:touchend', ['$event'])
  onTouchEnd(event: TouchEvent): void {
    const touch = event.touches[0];
    this.stopDragging(touch.clientX, touch.clientY);
  }
}
