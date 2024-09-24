import { Directive, ElementRef, EventEmitter, HostListener, Input, Output, Renderer2 } from '@angular/core';

@Directive({
  selector: '[draggable]'
})
export class DraggableDirective {
  @Output() move = new EventEmitter<{ x: number, y: number }>();
  
  private enabled: boolean = false;
  private isDragging: boolean = false;
  private start: { x: number, y: number } = { x: 0, y: 0 };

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


  // Inizializza lo spostamento dell'elemento
  private startDragging(x: number, y: number): void {
    // Imposto il flag per lo spostamento
    this.isDragging = true;

    // Ottengo la differenza tra le coordinate di partenza e la posizione dell'elemento
    const style = window.getComputedStyle(this.element.nativeElement);
    const left = Number.parseInt(style.left);
    const top = Number.parseInt(style.top);

    // Imposto le coordinate di partenza dello spostamento
    this.start = { x: x - left, y: y - top };
  }

  // Calcola e aggiorna la posizione dell'elemento
  private moveElement(currentX: number, currentY: number): void {
    // Se non sto trascinando, non muovo l'elemento
    if(!this.isDragging)
      return;

    // Ottengo la grandezza dell'elemento e del suo contenitore
    const parentRect = this.element.nativeElement.parentElement.getBoundingClientRect();
    const elementRect = this.element.nativeElement.getBoundingClientRect();

    // Calcolo la nuova posizione dell'elemento
    let left = currentX - this.start.x;
    let top = currentY - this.start.y;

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

  // Termina lo spostamento dell'elemento
  private stopDragging() {
    // Imposto la flag sullo spostamento a false
    this.isDragging = false;
  }


  // Listener per l'evento mousedown (inizio dello spostamento con mouse)
  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent): void {
    if(!this.draggable)
      return;

    event.preventDefault();
    this.startDragging(event.clientX, event.clientY);
  }

  // Listener per l'evento touchstart (inizio dello spostamento su touchscreen)
  @HostListener('touchstart', ['$event'])
  onTouchStart(event: TouchEvent): void {
    if(!this.draggable)
      return;

    const touch = event.touches[0];
    this.startDragging(touch.clientX, touch.clientY);
  }

  
  // Listener per l'evento mousemove (spostamento con mouse)
  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent): void {
    this.moveElement(event.clientX, event.clientY);
  }

  // Listener per l'evento touchmove (spostamento su touchscreen)
  @HostListener('document:touchmove', ['$event'])
  onTouchMove(event: TouchEvent): void {
    const touch = event.touches[0];
    this.moveElement(touch.clientX, touch.clientY);
  }


  // Listener per l'evento mouseup (fine dello spostamento con mouse)
  @HostListener('document:mouseup')
  onMouseUp(): void {
    this.stopDragging();
  }

  // Listener per l'evento touchend (fine dello spostamento su touchscreen)
  @HostListener('document:touchend')
  onTouchEnd(): void {
    this.stopDragging();
  }
}
