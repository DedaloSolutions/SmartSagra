import { AfterViewInit, Component, ElementRef, EventEmitter, HostListener, Input, OnInit, Output, Renderer2 } from '@angular/core';

@Component({
  selector: 'dedalo-context-menu',
  templateUrl: './context-menu.component.html',
  styleUrls: ['./context-menu.component.scss'],
})
export class ContextMenuComponent<T> implements OnInit, AfterViewInit {
  @Input() options: Array<{ id: T, text: string, icon: string }> = [];
  @Output() selected = new EventEmitter<T>();

  private visible = false;
  private size = { width: 0, height: 0 };
  private offset = { x: 0, y: 48 }
  

  constructor(private element: ElementRef, private renderer: Renderer2) {}

  ngOnInit(): void {
    // Nascondo il menu contestuale inizialmente
    this.renderer.setStyle(this.element.nativeElement, 'display', 'none');

    // Aggiungo il listener all'elemento parent
    this.renderer.listen(this.element.nativeElement.parentElement, 'contextmenu',
      (event) => {
        this.openMenu(event);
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


  openMenu(event: MouseEvent) {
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

  closeMenu() {
    // Nascondo il menu contestuale
    this.visible = false;
    this.renderer.setStyle(this.element.nativeElement, 'display', 'none');
  }


  @HostListener('document:mousedown', ['$event'])
  onDocumentMouseDown(event: MouseEvent) {
    // Se il menu non è visibile, esco dalla funzione
    if(!this.visible)
      return;

    // Se il click è fuori dal menu, lo chiudo
    if(event.target !== this.element.nativeElement && !this.element.nativeElement.contains(event.target)) {
      this.closeMenu();
    }
  }

  @HostListener('mousedown', ['$event'])
  onMouseDown(event: MouseEvent) {
    event.stopPropagation();
  }


  select({ id }: { id: T }) {
    // Sollevo l'evento
    this.selected.emit(id);

    // Chiudo il menu
    this.closeMenu();
  }
}