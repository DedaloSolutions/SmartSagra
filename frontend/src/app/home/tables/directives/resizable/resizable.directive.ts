import { Directive, ElementRef, Renderer2, HostListener, OnInit, Input, SimpleChanges, OnChanges, Output, EventEmitter } from '@angular/core';
import { TableComponent } from '../../components/table/table.component';

@Directive({
    selector: '[resizable]',
    standalone: false
})
export class ResizableDirective implements OnInit, OnChanges {
  @Output() startResize = new EventEmitter<void>();
  // eslint-disable-next-line @angular-eslint/no-output-native
  @Output() resize = new EventEmitter<{ width: number, height: number }>();
  @Output() endResize = new EventEmitter<void>();

  @Input({ alias: 'resizable' }) enabled: boolean = false;
  private resizer!: HTMLElement;
  private isResizing: boolean = false;


  constructor(private element: ElementRef,
              private renderer: Renderer2) { }

  ngOnInit(): void {
    // Creo un punto da cui far partire il ridimensionamento
    this.resizer = this.renderer.createElement('span');
    this.renderer.setStyle(this.resizer, 'display', (this.enabled ? 'block' : 'none'));
    this.renderer.setStyle(this.resizer, 'width', '10px');
    this.renderer.setStyle(this.resizer, 'height', '10px');
    this.renderer.setStyle(this.resizer, 'background-color', 'var(--ion-color-medium)');
    this.renderer.setStyle(this.resizer, 'position', 'absolute');
    this.renderer.setStyle(this.resizer, 'right', '0');
    this.renderer.setStyle(this.resizer, 'bottom', '0');
    this.renderer.setStyle(this.resizer, 'cursor', 'se-resize');
    
    // Inserisco il punto nell'elemento
    this.renderer.setStyle(this.element.nativeElement, 'position', 'relative');
    this.renderer.appendChild(this.element.nativeElement, this.resizer);
    
    // Aggiungo il listener per iniziare il trascinamento
    this.renderer.listen(this.resizer, 'mousedown', (event) => this.onResizeStart(event));
  }

  ngOnChanges(changes: SimpleChanges): void {
    const { enabled } = changes;

    // Se non è stato cambiato resizable, ignoro il resto dello funzione
    if(enabled == undefined)
      return;

    // Mostro o nascondo il punto per il ridimensionamento
    if(this.resizer != undefined)
      this.renderer.setStyle(this.resizer, 'display', (this.enabled ? 'block' : 'none'));
  }


  onResizeStart(event: MouseEvent) {
    // Fermo la propagazione del click
    event.stopPropagation();
    
    // Aggiorno il flag
    this.isResizing = true;

    // Sollevo l'evento
    this.startResize.emit();
  }

  @HostListener('document:mousemove', ['$event'])
  onResizing(event: MouseEvent) {
    // Se non sto trascinando o la direttiva non è abilitata, esco dalla funzione
    if(!this.isResizing || !this.enabled)
      return;

    // Calcola la nuova grandezza rispetto al trascinamento
    const rect = this.element.nativeElement.getBoundingClientRect();
    const width = event.clientX - rect.left;
    const height = event.clientY - rect.top;

    // Imposto la nuova dimensione all'elemento
    this.renderer.setStyle(this.element.nativeElement, 'width', `${width}px`);
    this.renderer.setStyle(this.element.nativeElement, 'height', `${height}px`);

    // Sollevo l'evento
    this.resize.emit({ width, height });
  }

  @HostListener('document:mouseup')
  onResizeEnd() {
    // Verifico di essere in modalità ridimensionamento
    if(!this.isResizing)
      return;

    // Aggiorno il flag
    this.isResizing = false;

    // Sollevo l'evento
    this.endResize.emit();
  }
}