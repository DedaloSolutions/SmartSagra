import { Directive, ElementRef, Renderer2, HostListener, OnInit, Input, SimpleChanges, OnChanges } from '@angular/core';
import { TableComponent } from '../../components/table/table.component';

@Directive({
  selector: '[resizable]'
})
export class ResizableDirective implements OnInit, OnChanges {
  @Input({ alias: 'resizable' }) enabled: boolean = false;
  private resizer!: HTMLElement;
  private isResizing: boolean = false;


  constructor(private element: ElementRef,
              private renderer: Renderer2,
              private instance: TableComponent) { }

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
    this.renderer.setStyle(this.resizer, 'display', (this.enabled ? 'block' : 'none'));
  }


  onResizeStart(event: MouseEvent) {
    // Fermo la propagazione del click
    event.stopPropagation();
    
    // Aggiorno il flag
    this.isResizing = true;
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


    // Workaround per dedalo-table
    if(this.instance)
      this.instance.height = height;
    else 
      this.renderer.setStyle(this.element.nativeElement, 'height', `${height}px`);
    

    // Imposto la nuova dimensione all'elemento
    this.renderer.setStyle(this.element.nativeElement, 'width', `${width}px`);
  }

  @HostListener('document:mouseup', ['$event'])
  onResizeEnd() {
    // Aggiorno il flag
    this.isResizing = false;
  }
}