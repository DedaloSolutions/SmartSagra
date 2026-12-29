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

  @Input() scale: number = 1; // Ingrandimento del contenitore

  @Input({ alias: 'resizable' }) enabled: boolean = false;
  private resizer!: HTMLElement;
  private isResizing: boolean = false;


  constructor(private element: ElementRef,
              private renderer: Renderer2) { }

  ngOnInit(): void {
    // Creo un punto da cui far partire il ridimensionamento
    this.resizer = this.renderer.createElement('span');
    this.renderer.setStyle(this.resizer, 'display', (this.enabled ? 'block' : 'none'));
    this.renderer.setStyle(this.resizer, 'width', '28px');
    this.renderer.setStyle(this.resizer, 'height', '28px');
    this.renderer.setStyle(this.resizer, 'background', 'linear-gradient(135deg, transparent 50%, var(--app-accent) 50%)');
    this.renderer.setStyle(this.resizer, 'border-bottom-right-radius', 'var(--app-radius-small)');
    this.renderer.setStyle(this.resizer, 'touch-action', 'none');
    this.renderer.setStyle(this.resizer, 'position', 'absolute');
    this.renderer.setStyle(this.resizer, 'right', '0');
    this.renderer.setStyle(this.resizer, 'bottom', '0');
    this.renderer.setStyle(this.resizer, 'cursor', 'se-resize');
    
    // Inserisco il punto nell'elemento
    this.renderer.setStyle(this.element.nativeElement, 'position', 'relative');
    this.renderer.appendChild(this.element.nativeElement, this.resizer);
    
    // Aggiungo i listener per iniziare il trascinamento
    for(const name of [ 'mousedown', 'touchstart' ])
      this.renderer.listen(this.resizer, name, (event) => this.onResizeStart(event));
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


  onResizeStart(event: Event) {
    // Fermo la propagazione del click
    event.stopPropagation();
    
    // Aggiorno il flag
    this.isResizing = true;

    // Sollevo l'evento
    this.startResize.emit();
  }

  @HostListener('document:mousemove', ['$event'])
  onMouseMove(event: MouseEvent) {
    this.onResizing(event.clientX, event.clientY);
  }

  @HostListener('document:touchmove', ['$event'])
  onTouchMove(event: TouchEvent) {
    this.onResizing(event.touches[0].clientX, event.touches[0].clientY);
  }

  private onResizing(x: number, y: number) {
    // Se non sto trascinando o la direttiva non è abilitata, esco dalla funzione
    if(!this.isResizing || !this.enabled)
      return;

    // Calcolo la nuova grandezza rispetto al trascinamento, senza scendere sotto una dimensione leggibile
    const rect = this.element.nativeElement.getBoundingClientRect();
    const width = Math.max(100, Math.round((x - rect.left) / this.scale));
    const height = Math.max(100, Math.round((y - rect.top) / this.scale));

    // Imposto la nuova dimensione all'elemento
    this.renderer.setStyle(this.element.nativeElement, 'width', `${width}px`);
    this.renderer.setStyle(this.element.nativeElement, 'height', `${height}px`);

    // Sollevo l'evento
    this.resize.emit({ width, height });
  }

  @HostListener('document:mouseup')
  @HostListener('document:touchend')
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