import { Component, ElementRef, HostListener, Input, OnInit, Renderer2, SimpleChanges, ViewChild, ViewEncapsulation, ChangeDetectionStrategy, OnChanges, AfterViewInit } from '@angular/core';

@Component({
    selector: 'dedalo-bottom-slider',
    templateUrl: './bottom-slider.component.html',
    styleUrls: ['./bottom-slider.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class BottomSliderComponent implements OnChanges, AfterViewInit {
  @ViewChild('slider') slider?: ElementRef;
  @ViewChild('header') sliderHeader?: ElementRef;
  
  maxTop = 0; // La posizione massima (con l'elemento compresso)
  tempTop = 0; // La posizione dell'elemento all'inizio del drag
  _currentTop = 0;
  minTop = 0; // La posizione minima (con l'elemento espanso)
  
  startY = 0; // Coordinata all'inizio del drag
  currentY = 0; // Coordinata al movimento del mouse durante il drag
  dragging = false; // Indica se il drag è in corso o meno

  @Input()
  disabled: boolean = false;


  constructor(private element: ElementRef,
              private renderer: Renderer2) { }

  ngOnChanges(changes: SimpleChanges) {
    const { disabled } = changes;

    if(disabled == undefined || disabled.firstChange)
      return;

    if(this.disabled)
      this.currentTop = window.innerHeight;
    else
      this.currentTop = this.maxTop;
  }


  get currentTop(): number {
    return this._currentTop;
  }

  set currentTop(value: number) {
    this.renderer.setStyle(this.slider?.nativeElement, 'top', `${value}px`);
    this._currentTop = value;
  }



  ngAfterViewInit() {
    // Imposto lo slider al di fuori
    this.currentTop = window.innerHeight;

    const interval = setInterval(
      () => {
        // Ottengo la posizione dell'elemento minima e massima
        this.maxTop = this.element!.nativeElement.clientHeight - this.sliderHeader!.nativeElement.clientHeight;
        this.minTop = this.element!.nativeElement.clientHeight - this.slider!.nativeElement.clientHeight;

        // Se non c'è nessun top oppure lo slider non è caricato significa che la pagina non è carica
        if(this.maxTop === 0 || this.slider?.nativeElement == undefined)
          return;

        // Imposto il top per l'elemento
        this.currentTop = (this.disabled) ? window.innerHeight : this.maxTop;

        // Cancello l'intervallo
        clearInterval(interval);
      }
    )
    
  }

  togglePanel() {
    // Se sto trascinando, esco dalla funzione
    if(this.dragging)
      return;

    // Ottengo la posizione attuale del div
    const computedStyle = window.getComputedStyle(this.slider!.nativeElement);
    const top = Number.parseInt(computedStyle.getPropertyValue('top').split('px')[0]);

    if(top === this.minTop)
      this.currentTop = this.maxTop;
    else
      this.currentTop = this.minTop;
  }

  startDrag(event: MouseEvent) {
    // Impedisco il comportamento di default del drag
    event.preventDefault();
    event.stopPropagation();

    // Se è disabilitato, esco dalla funzione
    if(this.disabled)
      return;

    // Ottengo la posizione attuale del div
    const computedStyle = window.getComputedStyle(this.slider!.nativeElement);
    this.tempTop = Number.parseInt(computedStyle.getPropertyValue('top').split('px')[0]); // TODO

    // Imposto la coordinata Y di partenza
    this.startY = event.clientY;

    // Imposto dragging per continuare a spostare il div
    this.dragging = true;
  }

  @HostListener('mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    // Se non sto trascinando il div
    if(!this.dragging)
      // Esco dalla funzione
      return;

    // Calcolo la differenza tra la coordinata iniziale e la coordinata corrente
    this.currentY = event.clientY;
    
    // Imposto la coordinata calcolata all'elemento
    this.currentTop = Math.min(
      this.maxTop, // Il valore massimo è la posizione iniziale non appena la pagina è stata caricata
      Math.max(
        0, // Mi assicuro che il risultato sia positivo
        this.minTop, // Il valore minimo è la coordinata Y che mostra tutto l'elemento
        this.element!.nativeElement.clientHeight + (event.clientY - (this.startY + (this.element!.nativeElement.clientHeight - this.tempTop))) // La coordinata attuale
      )
    );
  }

  @HostListener('mouseup', [])
  onMouseUp(action?: 'open' | 'close') {
    // Se non sto trascinando il div
    if(!this.dragging && action == undefined) 
      // Esco dalla funzione
      return;

    // Imposto dragging per contrassegnare la fine del trascinamento
    this.dragging = false;

    // Imposto la transition per l'animazione
    const ms = 500;
    this.renderer.setStyle(this.slider!.nativeElement, 'transition', `all ${ms}ms ease-in-out`);

    // Creo una variabile di supporto per verificare l'azione da verificare
    const open = (action == undefined) ? ((this.startY - this.currentY) > 0) : (action === 'open');

    // Imposto la posizione dell'elemento
    if(open) {
      this.currentTop = this.minTop;
    } else {
      this.currentTop = this.maxTop;
    }

    // A termine dell'animazione, rimuovo la transition
    setTimeout(() => this.renderer.setStyle(this.slider!.nativeElement, 'transition', 'unset'), ms);
  }
}
