import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, OnInit, Output, Renderer2, ChangeDetectionStrategy } from '@angular/core';

@Component({
    selector: 'dedalo-context-menu',
    templateUrl: './context-menu.component.html',
    styleUrls: ['./context-menu.component.scss'],
    changeDetection: ChangeDetectionStrategy.Eager,
    standalone: false
})
export class ContextMenuComponent implements OnInit, AfterViewInit {
  private visible = false;
  private size = { width: 0, height: 0 };
  private offset = { x: 0, y: 48 }
  
  private onDismissCallbacks: Array<() => void> = [];

  constructor(private element: ElementRef, private renderer: Renderer2) {}

  ngOnInit(): void {
    // Nascondo il menu contestuale inizialmente
    this.renderer.setStyle(this.element.nativeElement, 'display', 'none');

    // Aggiungo il listener all'elemento parent
    this.renderer.listen(this.element.nativeElement.parentElement, 'contextmenu',
      (event) => {
        this.open(event);
      }
    );
  }

  ngAfterViewInit(): void {
    setTimeout(
      () => {
        // Ottengo le dimensioni del parent
        const temp = this.element.nativeElement.parentElement.getBoundingClientRect();

        // Imposto il parent
        this.offset = { x: temp.x, y: temp.y };
      }
   )
  }


  open(event: MouseEvent) {
    // Prevengo il comportamento di default del click destro
    event.preventDefault();

    // Rendo visibile il menu per ottenere le sue dimensioni
    this.renderer.setStyle(this.element.nativeElement, 'display', 'block');

    // Ottengo le dimensioni del menu dopo averlo reso visibile
    const { width, height } = this.element.nativeElement.getBoundingClientRect();
    this.size = { width, height };

    // Calcolo la posizione desiderata del menu in base al click
    let posX = event.clientX - this.offset.x;
    let posY = event.clientY - this.offset.y;


    // Ottengo le dimensioni dell'elemento genitore (o del viewport)
    const parentRect = this.element.nativeElement.parentElement?.getBoundingClientRect();

    if(parentRect != undefined) {
      // Regolo la posizione orizzontale se il menu uscirebbe dal bordo destro
      if(posX + this.size.width > parentRect.width)
        posX = parentRect.width - this.size.width;
      
      // Regolo la posizione verticale se il menu uscirebbe dal bordo inferiore
      if(posY + this.size.height > parentRect.height)
        posY = parentRect.height - this.size.height;
    }


    // Assicuro che il menu non venga posizionato al di fuori del bordo superiore o sinistro
    posX = Math.max(0, posX);
    posY = Math.max(0, posY);

    // Imposto la posizione del menu e lo rendo visibile
    this.renderer.setStyle(this.element.nativeElement, 'top', posY + 'px');
    this.renderer.setStyle(this.element.nativeElement, 'left', posX + 'px');
    this.visible = true;
  }

  onDidDismiss(): Promise<void> {
    // Creo una promise
    const promise = new Promise<void>(
      (resolve) => {
        // Aggiungo il callback all'array
        this.onDismissCallbacks.push(resolve);
      }
    );

    // Restituisco la promise
    return promise;
  }

  close() {
    // Nascondo il menu contestuale
    this.visible = false;
    this.renderer.setStyle(this.element.nativeElement, 'display', 'none');

    // Richiamo tutti i callback
    for(const resolve of this.onDismissCallbacks)
      resolve();

    this.onDismissCallbacks = [];
  }


  @HostListener('document:mousedown', ['$event'])
  onDocumentMouseDown(event: MouseEvent) {
    // Se il menu non è visibile, esco dalla funzione
    if(!this.visible)
      return;

    // Se il click è fuori dal menu, lo chiudo
    if(event.target !== this.element.nativeElement && !this.element.nativeElement.contains(event.target)) {
      this.close();
    }
  }

  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    event.stopPropagation();
  }
}